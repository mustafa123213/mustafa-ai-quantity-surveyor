create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'quantity_surveyor', 'reviewer', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  code text not null check (length(trim(code)) between 1 and 80),
  client text not null default '',
  currency text not null default 'IQD' check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, code)
);

create table public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  parent_document_id uuid,
  title text not null check (length(trim(title)) between 1 and 240),
  file_name text not null check (length(file_name) between 1 and 255),
  storage_path text not null unique,
  mime_type text not null,
  file_size bigint not null check (file_size between 1 and 52428800),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  revision text not null default '1',
  status text not null default 'current' check (status in ('current', 'superseded')),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, project_id),
  foreign key (parent_document_id, project_id)
    references public.project_documents(id, project_id) on delete restrict
);

create unique index project_documents_one_current_revision
  on public.project_documents(project_id, title)
  where status = 'current';

create table public.quantity_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  document_id uuid,
  element text not null check (length(trim(element)) between 1 and 240),
  location text not null default '',
  drawing_reference text not null default '',
  kind text not null check (kind in ('area', 'volume', 'reinforcement')),
  parameters jsonb not null check (jsonb_typeof(parameters) = 'array'),
  gross numeric(20, 6) not null check (gross >= 0),
  deductions numeric(20, 6) not null check (deductions >= 0),
  net numeric(20, 6) not null check (net >= 0),
  waste numeric(20, 6) not null check (waste >= 0),
  final numeric(20, 6) not null check (final >= 0),
  unit text not null check (unit in ('m²', 'm³', 'kg')),
  formula text not null,
  steps jsonb not null check (jsonb_typeof(steps) = 'array'),
  status text not null default 'draft' check (status in ('draft', 'in_review', 'approved', 'rejected')),
  review_note text not null default '',
  created_by uuid not null references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (gross >= deductions and net = gross - deductions),
  unique (id, project_id),
  foreign key (document_id, project_id)
    references public.project_documents(id, project_id) on delete set null (document_id)
);

create table public.boq_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  quantity_record_id uuid,
  code text not null default '',
  description text not null check (length(trim(description)) between 1 and 500),
  unit text not null,
  quantity numeric(20, 6) not null default 0 check (quantity >= 0),
  rate numeric(20, 6) check (rate is null or rate >= 0),
  currency text not null default 'IQD' check (currency ~ '^[A-Z]{3}$'),
  rate_source text not null default '',
  rate_effective_at date,
  status text not null default 'draft' check (status in ('draft', 'in_review', 'approved', 'rejected')),
  created_by uuid not null references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (quantity_record_id),
  foreign key (quantity_record_id, project_id)
    references public.quantity_records(id, project_id) on delete cascade
);

create table public.price_catalog_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  description text not null check (length(trim(description)) between 1 and 500),
  unit text not null,
  rate numeric(20, 6) not null check (rate >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  source text not null,
  effective_from date not null,
  effective_until date,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (effective_until is null or effective_until >= effective_from)
);

create table public.extraction_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  document_id uuid not null,
  status text not null default 'queued' check (status in ('queued', 'processing', 'needs_review', 'approved', 'rejected', 'failed')),
  provider text not null default 'manual',
  proposed_data jsonb not null default '{}'::jsonb,
  error_message text not null default '',
  requested_by uuid not null references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, project_id),
  foreign key (document_id, project_id)
    references public.project_documents(id, project_id) on delete cascade
);

alter table public.quantity_records
  add column extraction_job_id uuid,
  add column extraction_candidate_index integer
    check (extraction_candidate_index is null or extraction_candidate_index >= 0),
  add constraint quantity_records_extraction_candidate_unique
    unique (extraction_job_id, extraction_candidate_index),
  add constraint quantity_records_extraction_job_project_fk
    foreign key (extraction_job_id, project_id)
    references public.extraction_jobs(id, project_id) on delete set null (extraction_job_id);

create function public.request_quantity_extraction(target_document_id uuid)
returns public.extraction_jobs
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_project_id uuid;
  target_organization_id uuid;
  recent_request_count integer;
  result public.extraction_jobs;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication is required.';
  end if;

  select d.project_id, p.organization_id
  into target_project_id, target_organization_id
  from public.project_documents d
  join public.projects p on p.id = d.project_id
  where d.id = target_document_id
    and d.status = 'current';

  if target_project_id is null
    or not public.has_organization_role(
      target_organization_id,
      array['owner', 'admin', 'quantity_surveyor']
    ) then
    raise exception 'Current document not found or insufficient permissions.';
  end if;

  perform 1 from auth.users where id = (select auth.uid()) for update;
  select count(*) into recent_request_count
  from public.extraction_jobs
  where requested_by = (select auth.uid())
    and created_at >= now() - interval '1 hour';
  if recent_request_count >= 5 then
    raise exception 'The hourly extraction limit has been reached.';
  end if;

  insert into public.extraction_jobs (project_id, document_id, status, provider, requested_by)
  values (target_project_id, target_document_id, 'queued', 'openai', (select auth.uid()))
  returning * into result;

  return result;
end;
$$;

revoke all on function public.request_quantity_extraction(uuid) from public;
grant execute on function public.request_quantity_extraction(uuid) to authenticated;

create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index projects_organization_id_idx on public.projects(organization_id);
create index quantity_records_project_id_idx on public.quantity_records(project_id);
create index quantity_records_status_idx on public.quantity_records(project_id, status);
create index project_documents_project_id_idx on public.project_documents(project_id);
create index boq_items_project_id_idx on public.boq_items(project_id);
create index extraction_jobs_project_id_idx on public.extraction_jobs(project_id, status);
create index extraction_jobs_user_created_idx on public.extraction_jobs(requested_by, created_at desc);
create index audit_logs_organization_created_idx on public.audit_logs(organization_id, created_at desc);

create function public.is_organization_member(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = target_organization_id
      and user_id = (select auth.uid())
  );
$$;

create function public.has_organization_role(target_organization_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = target_organization_id
      and user_id = (select auth.uid())
      and role = any(allowed_roles)
  );
$$;

create function public.can_access_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.projects p
    join public.organization_members m on m.organization_id = p.organization_id
    where p.id = target_project_id
      and m.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_organization_member(uuid) from public;
revoke all on function public.has_organization_role(uuid, text[]) from public;
revoke all on function public.can_access_project(uuid) from public;
grant execute on function public.is_organization_member(uuid) to authenticated;
grant execute on function public.has_organization_role(uuid, text[]) to authenticated;
grant execute on function public.can_access_project(uuid) to authenticated;

create function public.bootstrap_new_user_workspace()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_organization_id uuid;
begin
  insert into public.organizations (name, created_by)
  values (
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'organization_name'), ''), 'My workspace'),
    new.id
  )
  returning id into new_organization_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_organization_id, new.id, 'owner');

  return new;
end;
$$;

create trigger on_auth_user_created_create_workspace
  after insert on auth.users
  for each row execute function public.bootstrap_new_user_workspace();

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_set_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create trigger quantities_set_updated_at before update on public.quantity_records
  for each row execute function public.set_updated_at();
create trigger boq_items_set_updated_at before update on public.boq_items
  for each row execute function public.set_updated_at();
create trigger extraction_jobs_set_updated_at before update on public.extraction_jobs
  for each row execute function public.set_updated_at();

create function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  old_row jsonb;
  new_row jsonb;
  target_project_id uuid;
  target_organization_id uuid;
  target_entity_id uuid;
begin
  if tg_op <> 'INSERT' then old_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_row := to_jsonb(new); end if;

  target_entity_id := coalesce((new_row ->> 'id')::uuid, (old_row ->> 'id')::uuid);
  target_project_id := coalesce((new_row ->> 'project_id')::uuid, (old_row ->> 'project_id')::uuid);
  target_organization_id := coalesce((new_row ->> 'organization_id')::uuid, (old_row ->> 'organization_id')::uuid);

  if target_organization_id is null and target_project_id is not null then
    select organization_id into target_organization_id
    from public.projects where id = target_project_id;
  end if;

  if target_organization_id is not null then
    insert into public.audit_logs (
      organization_id, actor_id, action, entity_type, entity_id, old_data, new_data
    ) values (
      target_organization_id,
      (select auth.uid()),
      lower(tg_op),
      tg_table_name,
      target_entity_id,
      old_row,
      new_row
    );
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger projects_audit after insert or update or delete on public.projects
  for each row execute function public.write_audit_log();
create trigger quantities_audit after insert or update or delete on public.quantity_records
  for each row execute function public.write_audit_log();
create trigger boq_items_audit after insert or update or delete on public.boq_items
  for each row execute function public.write_audit_log();
create trigger documents_audit after insert or update or delete on public.project_documents
  for each row execute function public.write_audit_log();
create trigger extraction_jobs_audit after insert or update or delete on public.extraction_jobs
  for each row execute function public.write_audit_log();
create trigger price_catalog_audit after insert or update or delete on public.price_catalog_items
  for each row execute function public.write_audit_log();
create trigger organization_members_audit after insert or update or delete on public.organization_members
  for each row execute function public.write_audit_log();
create trigger organizations_audit after insert or update or delete on public.organizations
  for each row execute function public.write_audit_log();

create function public.review_quantity_record(target_id uuid, decision text, note text default '')
returns public.quantity_records
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  result public.quantity_records;
begin
  if decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected.';
  end if;

  update public.quantity_records q
  set status = decision,
      review_note = left(coalesce(note, ''), 2000),
      reviewed_by = (select auth.uid())
  from public.projects p
  where q.id = target_id
    and p.id = q.project_id
    and public.has_organization_role(p.organization_id, array['owner', 'admin', 'reviewer'])
    and q.status = 'in_review'
  returning q.* into result;

  if result.id is null then
    raise exception 'Record not found, not awaiting review, or insufficient permissions.';
  end if;
  return result;
end;
$$;

revoke all on function public.review_quantity_record(uuid, text, text) from public;
grant execute on function public.review_quantity_record(uuid, text, text) to authenticated;

create function public.import_workspace_backup(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_organization_id uuid;
  project_count integer;
  quantity_count integer;
  boq_count integer;
begin
  if jsonb_typeof(payload) <> 'object'
    or jsonb_typeof(payload -> 'projects') <> 'array'
    or jsonb_typeof(payload -> 'quantities') <> 'array'
    or (payload ? 'boqItems' and jsonb_typeof(payload -> 'boqItems') <> 'array') then
    raise exception 'Backup data is invalid.';
  end if;

  select organization_id into target_organization_id
  from public.organization_members
  where user_id = (select auth.uid())
    and role in ('owner', 'admin', 'quantity_surveyor')
  order by created_at
  limit 1
  for update;

  if target_organization_id is null then
    raise exception 'Organization not found or insufficient permissions.';
  end if;

  perform 1 from public.organizations where id = target_organization_id for update;
  if exists (select 1 from public.projects where organization_id = target_organization_id) then
    raise exception 'Import is only available to an empty workspace.';
  end if;

  select count(*) into project_count from jsonb_array_elements(payload -> 'projects');
  if project_count = 0 then
    raise exception 'Backup contains no projects.';
  end if;

  insert into public.projects (id, organization_id, name, code, client, currency, created_at)
  select
    (item ->> 'id')::uuid,
    target_organization_id,
    item ->> 'name',
    item ->> 'code',
    coalesce(item ->> 'client', ''),
    coalesce(item ->> 'currency', 'IQD'),
    coalesce((item ->> 'createdAt')::timestamptz, now())
  from jsonb_array_elements(payload -> 'projects') as item;

  insert into public.quantity_records (
    id, project_id, element, location, drawing_reference, kind, parameters,
    gross, deductions, net, waste, final, unit, formula, steps, status, created_by, created_at
  )
  select
    (item ->> 'id')::uuid,
    (item ->> 'projectId')::uuid,
    item ->> 'element',
    coalesce(item ->> 'location', ''),
    coalesce(item ->> 'drawingReference', ''),
    item ->> 'kind',
    item -> 'parameters',
    (item -> 'result' ->> 'gross')::numeric,
    (item -> 'result' ->> 'deductions')::numeric,
    (item -> 'result' ->> 'net')::numeric,
    (item -> 'result' ->> 'waste')::numeric,
    (item -> 'result' ->> 'final')::numeric,
    item -> 'result' ->> 'unit',
    item -> 'result' ->> 'formula',
    item -> 'result' -> 'steps',
    'draft',
    (select auth.uid()),
    coalesce((item ->> 'createdAt')::timestamptz, now())
  from jsonb_array_elements(payload -> 'quantities') as item;

  select count(*) into quantity_count from jsonb_array_elements(payload -> 'quantities');
  boq_count := 0;
  if payload ? 'boqItems' then
    insert into public.boq_items (
      id, project_id, quantity_record_id, code, description, unit, quantity,
      rate, currency, rate_source, rate_effective_at, status, created_by, created_at
    )
    select
      (item ->> 'id')::uuid,
      (item ->> 'projectId')::uuid,
      (item ->> 'quantityRecordId')::uuid,
      coalesce(item ->> 'code', ''),
      item ->> 'description',
      item ->> 'unit',
      (item ->> 'quantity')::numeric,
      case when item -> 'rate' is null or item -> 'rate' = 'null'::jsonb
        then null else (item ->> 'rate')::numeric end,
      coalesce(item ->> 'currency', 'IQD'),
      coalesce(item ->> 'rateSource', ''),
      nullif(item ->> 'rateEffectiveAt', '')::date,
      'draft',
      (select auth.uid()),
      coalesce((item ->> 'createdAt')::timestamptz, now())
    from jsonb_array_elements(payload -> 'boqItems') as item;
    get diagnostics boq_count = row_count;
  end if;

  return jsonb_build_object(
    'projects', project_count,
    'quantities', quantity_count,
    'boqItems', boq_count
  );
end;
$$;

revoke all on function public.import_workspace_backup(jsonb) from public;
grant execute on function public.import_workspace_backup(jsonb) to authenticated;

create function public.register_project_document(
  target_project_id uuid,
  document_title text,
  new_file_name text,
  new_storage_path text,
  new_mime_type text,
  new_file_size bigint,
  content_sha256 text,
  new_revision text
)
returns public.project_documents
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_organization_id uuid;
  previous_document_id uuid;
  result public.project_documents;
begin
  select organization_id into target_organization_id
  from public.projects
  where id = target_project_id
  for update;

  if target_organization_id is null
    or not public.has_organization_role(
      target_organization_id,
      array['owner', 'admin', 'quantity_surveyor']
    )
    or (select auth.uid()) is null then
    raise exception 'Project not found or insufficient permissions.';
  end if;

  if new_storage_path not like target_project_id::text || '/%'
    or new_file_size not between 1 and 52428800
    or new_mime_type not in ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')
    or length(trim(document_title)) not between 1 and 240 then
    raise exception 'Document metadata is invalid.';
  end if;

  select id into previous_document_id
  from public.project_documents
  where project_id = target_project_id
    and title = trim(document_title)
    and status = 'current'
  for update;

  update public.project_documents
  set status = 'superseded'
  where id = previous_document_id;

  insert into public.project_documents (
    project_id, parent_document_id, title, file_name, storage_path,
    mime_type, file_size, sha256, revision, uploaded_by
  ) values (
    target_project_id, previous_document_id, trim(document_title), new_file_name,
    new_storage_path, new_mime_type, new_file_size, content_sha256,
    trim(new_revision), (select auth.uid())
  )
  returning * into result;

  return result;
end;
$$;

revoke all on function public.register_project_document(uuid, text, text, text, text, bigint, text, text) from public;
grant execute on function public.register_project_document(uuid, text, text, text, text, bigint, text, text) to authenticated;

create function public.review_boq_item(target_id uuid, decision text)
returns public.boq_items
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  result public.boq_items;
begin
  if decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected.';
  end if;

  update public.boq_items b
  set status = decision,
      reviewed_by = (select auth.uid())
  from public.projects p
  where b.id = target_id
    and p.id = b.project_id
    and public.has_organization_role(p.organization_id, array['owner', 'admin', 'reviewer'])
    and b.status = 'in_review'
  returning b.* into result;

  if result.id is null then
    raise exception 'BOQ item not found, not awaiting review, or insufficient permissions.';
  end if;
  return result;
end;
$$;

revoke all on function public.review_boq_item(uuid, text) from public;
grant execute on function public.review_boq_item(uuid, text) to authenticated;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.projects enable row level security;
alter table public.project_documents enable row level security;
alter table public.quantity_records enable row level security;
alter table public.boq_items enable row level security;
alter table public.price_catalog_items enable row level security;
alter table public.extraction_jobs enable row level security;
alter table public.audit_logs enable row level security;

create policy "Members can view their organizations" on public.organizations
  for select to authenticated using (public.is_organization_member(id));
create policy "Owners and admins can update their organizations" on public.organizations
  for update to authenticated using (public.has_organization_role(id, array['owner', 'admin']))
  with check (public.has_organization_role(id, array['owner', 'admin']));

create policy "Members can view organization members" on public.organization_members
  for select to authenticated using (public.is_organization_member(organization_id));
create policy "Admins can add organization members" on public.organization_members
  for insert to authenticated with check (
    role <> 'owner' and public.has_organization_role(organization_id, array['owner', 'admin'])
  );
create policy "Admins can change non-owner memberships" on public.organization_members
  for update to authenticated using (
    role <> 'owner' and public.has_organization_role(organization_id, array['owner', 'admin'])
  ) with check (
    role <> 'owner' and public.has_organization_role(organization_id, array['owner', 'admin'])
  );
create policy "Admins can remove non-owner memberships" on public.organization_members
  for delete to authenticated using (
    role <> 'owner' and public.has_organization_role(organization_id, array['owner', 'admin'])
  );

create policy "Organization members can view projects" on public.projects
  for select to authenticated using (public.is_organization_member(organization_id));
create policy "Editors can create projects" on public.projects
  for insert to authenticated with check (
    public.has_organization_role(organization_id, array['owner', 'admin', 'quantity_surveyor'])
  );
create policy "Editors can update projects" on public.projects
  for update to authenticated using (
    public.has_organization_role(organization_id, array['owner', 'admin', 'quantity_surveyor'])
  ) with check (
    public.has_organization_role(organization_id, array['owner', 'admin', 'quantity_surveyor'])
  );
create policy "Admins can delete projects" on public.projects
  for delete to authenticated using (public.has_organization_role(organization_id, array['owner', 'admin']));

create policy "Project members can view documents" on public.project_documents
  for select to authenticated using (public.can_access_project(project_id));
create policy "Editors can upload documents" on public.project_documents
  for insert to authenticated with check (
    public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );
create policy "Editors can update documents" on public.project_documents
  for update to authenticated using (
    public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  ) with check (
    public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );
create policy "Admins can delete documents" on public.project_documents
  for delete to authenticated using (
    public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin']
    )
  );

create policy "Project members can view quantities" on public.quantity_records
  for select to authenticated using (public.can_access_project(project_id));
create policy "Surveyors can create quantities" on public.quantity_records
  for insert to authenticated with check (
    created_by = (select auth.uid()) and status in ('draft', 'in_review')
    and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );
create policy "Surveyors can update unapproved quantities" on public.quantity_records
  for update to authenticated using (
    status <> 'approved' and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  ) with check (
    status in ('draft', 'in_review', 'rejected') and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );
create policy "Editors can delete quantities" on public.quantity_records
  for delete to authenticated using (
    status <> 'approved' and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );

create policy "Project members can view BOQ" on public.boq_items
  for select to authenticated using (public.can_access_project(project_id));
create policy "Editors can add BOQ items" on public.boq_items
  for insert to authenticated with check (
    created_by = (select auth.uid()) and status in ('draft', 'in_review')
    and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );
create policy "Editors can update draft BOQ items" on public.boq_items
  for update to authenticated using (
    status <> 'approved' and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  ) with check (
    status in ('draft', 'in_review', 'rejected') and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );

create policy "Members can view price catalog" on public.price_catalog_items
  for select to authenticated using (public.is_organization_member(organization_id));
create policy "Admins can manage price catalog" on public.price_catalog_items
  for all to authenticated using (
    public.has_organization_role(organization_id, array['owner', 'admin'])
  ) with check (
    public.has_organization_role(organization_id, array['owner', 'admin'])
  );

create policy "Project members can view extraction jobs" on public.extraction_jobs
  for select to authenticated using (public.can_access_project(project_id));
create policy "Editors can request extraction" on public.extraction_jobs
  for insert to authenticated with check (
    requested_by = (select auth.uid()) and status = 'queued'
    and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );
create policy "Reviewers can update extraction jobs" on public.extraction_jobs
  for update to authenticated using (
    public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'reviewer']
    )
  ) with check (
    status in ('needs_review', 'approved', 'rejected', 'failed')
    and public.has_organization_role(
      (select organization_id from public.projects where id = project_id),
      array['owner', 'admin', 'reviewer']
    )
  );

create policy "Members can view audit history" on public.audit_logs
  for select to authenticated using (public.is_organization_member(organization_id));

grant select, update (name) on public.organizations to authenticated;
grant select on public.organization_members to authenticated;
grant insert, select, update (name, code, client, currency), delete on public.projects to authenticated;
grant insert, select, update (title, status, revision), delete on public.project_documents to authenticated;
grant insert, select, update (element, location, drawing_reference, kind, parameters, gross, deductions, net, waste, final, unit, formula, steps, status, review_note, document_id), delete on public.quantity_records to authenticated;
grant insert, select, update (code, description, unit, quantity, rate, currency, rate_source, rate_effective_at, status), delete on public.boq_items to authenticated;
grant select, insert, update, delete on public.price_catalog_items to authenticated;
grant select, insert, update on public.extraction_jobs to authenticated;
grant select on public.audit_logs to authenticated;
grant usage, select on sequence public.audit_logs_id_seq to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-documents',
  'project-documents',
  false,
  52428800,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Project members can read project files" on storage.objects
  for select to authenticated using (
    bucket_id = 'project-documents'
    and public.can_access_project((storage.foldername(storage.objects.name))[1]::uuid)
  );
create policy "Project editors can upload project files" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'project-documents'
    and public.has_organization_role(
      (select organization_id from public.projects where id = (storage.foldername(storage.objects.name))[1]::uuid),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );
create policy "Project editors can update project files" on storage.objects
  for update to authenticated using (
    bucket_id = 'project-documents'
    and public.has_organization_role(
      (select organization_id from public.projects where id = (storage.foldername(storage.objects.name))[1]::uuid),
      array['owner', 'admin', 'quantity_surveyor']
    )
  ) with check (
    bucket_id = 'project-documents'
    and public.has_organization_role(
      (select organization_id from public.projects where id = (storage.foldername(storage.objects.name))[1]::uuid),
      array['owner', 'admin', 'quantity_surveyor']
    )
  );
create policy "Project admins can delete project files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'project-documents'
    and (
      public.has_organization_role(
        (select organization_id from public.projects where id = (storage.foldername(storage.objects.name))[1]::uuid),
        array['owner', 'admin']
      )
      or (
        owner_id = (select auth.uid())::text
        and not exists (
          select 1 from public.project_documents
          where storage_path = storage.objects.name
        )
      )
    )
  );
