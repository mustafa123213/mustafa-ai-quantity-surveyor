import type { SupabaseClient } from '@supabase/supabase-js'
import { parseExtractionCandidates, type ExtractionCandidate } from '../domain/extraction'
import type { QuantityResult } from '../domain/quantity'
import type { BoqItem, Project, QuantityRecord, Workspace } from '../domain/workspace'

export interface ProjectDocument {
  id: string
  projectId: string
  title: string
  fileName: string
  storagePath: string
  mimeType: string
  fileSize: number
  sha256: string
  revision: string
  status: 'current' | 'superseded'
  createdAt: string
}

export interface ExtractionJob {
  id: string
  documentId: string
  status: 'queued' | 'processing' | 'needs_review' | 'approved' | 'rejected' | 'failed'
  errorMessage: string
  createdAt: string
  candidates: ExtractionCandidate[]
}

type CloudContext = {
  client: SupabaseClient
  userId: string
  organizationId: string
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new RangeError('Unexpected data returned by Supabase.')
  }
  return value as Record<string, unknown>
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string') throw new RangeError(`Unexpected ${field} returned by Supabase.`)
  return value
}

function number(value: unknown, field: string): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) throw new RangeError(`Unexpected ${field} returned by Supabase.`)
  return parsed
}

function projectFromRow(value: unknown): Project {
  const row = object(value)
  return {
    id: text(row.id, 'project id'),
    name: text(row.name, 'project name'),
    code: text(row.code, 'project code'),
    client: text(row.client, 'project client'),
    currency: text(row.currency, 'project currency'),
    createdAt: text(row.created_at, 'project creation date'),
  }
}

function quantityFromRow(value: unknown): QuantityRecord {
  const row = object(value)
  const kind = text(row.kind, 'quantity kind')
  if (kind !== 'area' && kind !== 'volume' && kind !== 'reinforcement') {
    throw new RangeError('Unexpected quantity kind returned by Supabase.')
  }
  if (!Array.isArray(row.parameters) || !Array.isArray(row.steps)) {
    throw new RangeError('Unexpected quantity calculation returned by Supabase.')
  }
  const unit = text(row.unit, 'quantity unit')
  if (unit !== 'm²' && unit !== 'm³' && unit !== 'kg') {
    throw new RangeError('Unexpected quantity unit returned by Supabase.')
  }
  const result: QuantityResult = {
    gross: number(row.gross, 'gross quantity'),
    deductions: number(row.deductions, 'deductions'),
    net: number(row.net, 'net quantity'),
    waste: number(row.waste, 'waste'),
    final: number(row.final, 'final quantity'),
    unit,
    formula: text(row.formula, 'quantity formula'),
    steps: row.steps.map((step) => text(step, 'calculation step')),
  }
  const status = text(row.status ?? 'draft', 'quantity review status')
  if (status !== 'draft' && status !== 'in_review' && status !== 'approved' && status !== 'rejected') {
    throw new RangeError('Unexpected quantity review status returned by Supabase.')
  }
  return {
    id: text(row.id, 'quantity id'),
    projectId: text(row.project_id, 'quantity project id'),
    element: text(row.element, 'quantity element'),
    location: text(row.location, 'quantity location'),
    drawingReference: text(row.drawing_reference, 'drawing reference'),
    kind,
    parameters: row.parameters.map((item) => number(item, 'quantity parameter')),
    result,
    createdAt: text(row.created_at, 'quantity creation date'),
    status,
    reviewNote: text(row.review_note ?? '', 'review note'),
    documentId: row.document_id === null || row.document_id === undefined
      ? undefined
      : text(row.document_id, 'quantity document id'),
    extractionJobId: row.extraction_job_id === null || row.extraction_job_id === undefined
      ? undefined
      : text(row.extraction_job_id, 'extraction job id'),
    extractionCandidateIndex: row.extraction_candidate_index === null || row.extraction_candidate_index === undefined
      ? undefined
      : number(row.extraction_candidate_index, 'extraction candidate index'),
  }
}

function documentFromRow(value: unknown): ProjectDocument {
  const row = object(value)
  const status = text(row.status, 'document status')
  if (status !== 'current' && status !== 'superseded') {
    throw new RangeError('Unexpected document status returned by Supabase.')
  }
  return {
    id: text(row.id, 'document id'),
    projectId: text(row.project_id, 'document project id'),
    title: text(row.title, 'document title'),
    fileName: text(row.file_name, 'document filename'),
    storagePath: text(row.storage_path, 'document storage path'),
    mimeType: text(row.mime_type, 'document MIME type'),
    fileSize: number(row.file_size, 'document size'),
    sha256: text(row.sha256, 'document checksum'),
    revision: text(row.revision, 'document revision'),
    status,
    createdAt: text(row.created_at, 'document upload date'),
  }
}

function boqItemFromRow(value: unknown): BoqItem {
  const row = object(value)
  const status = text(row.status, 'BOQ review status')
  if (status !== 'draft' && status !== 'in_review' && status !== 'approved' && status !== 'rejected') {
    throw new RangeError('Unexpected BOQ review status returned by Supabase.')
  }
  return {
    id: text(row.id, 'BOQ item id'),
    projectId: text(row.project_id, 'BOQ project id'),
    quantityRecordId: text(row.quantity_record_id, 'BOQ quantity id'),
    code: text(row.code, 'BOQ code'),
    description: text(row.description, 'BOQ description'),
    unit: text(row.unit, 'BOQ unit'),
    quantity: number(row.quantity, 'BOQ quantity'),
    rate: row.rate === null ? null : number(row.rate, 'BOQ rate'),
    currency: text(row.currency, 'BOQ currency'),
    rateSource: text(row.rate_source, 'BOQ rate source'),
    rateEffectiveAt: row.rate_effective_at === null ? null : text(row.rate_effective_at, 'rate date'),
    status,
    createdAt: text(row.created_at, 'BOQ creation date'),
  }
}

function isExtractionJobStatus(value: string): value is ExtractionJob['status'] {
  return ['queued', 'processing', 'needs_review', 'approved', 'rejected', 'failed'].includes(value)
}

function extractionJobFromRow(value: unknown): ExtractionJob {
  const row = object(value)
  const status = text(row.status, 'extraction job status')
  if (!isExtractionJobStatus(status)) {
    throw new RangeError('Unexpected extraction job status returned by Supabase.')
  }
  const proposedData = object(row.proposed_data)
  const candidates = Array.isArray(proposedData.candidates)
    ? parseExtractionCandidates({ candidates: proposedData.candidates })
    : []
  return {
    id: text(row.id, 'extraction job id'),
    documentId: text(row.document_id, 'extraction document id'),
    status,
    errorMessage: text(row.error_message, 'extraction job error'),
    createdAt: text(row.created_at, 'extraction job date'),
    candidates,
  }
}

export async function getCloudWorkspace(client: SupabaseClient, userId: string) {
  const membershipResult = await client
    .from('organization_members')
    .select('organization_id, role')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (membershipResult.error) throw membershipResult.error
  if (!membershipResult.data) {
    throw new Error('Your account is not a member of an organization. Ask an organization admin for access.')
  }

  const organizationId = text(membershipResult.data.organization_id, 'organization id')
  const membershipRole = text(membershipResult.data.role, 'organization role')
  const projectsResult = await client
    .from('projects')
    .select('id, name, code, client, currency, created_at')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })
  if (projectsResult.error) throw projectsResult.error

  const projects = (projectsResult.data ?? []).map(projectFromRow)
  const projectIds = projects.map((project) => project.id)
  let quantities: QuantityRecord[] = []
  let boqItems: BoqItem[] = []
  if (projectIds.length) {
    const quantitiesResult = await client
      .from('quantity_records')
      .select('id, project_id, document_id, extraction_job_id, extraction_candidate_index, element, location, drawing_reference, kind, parameters, gross, deductions, net, waste, final, unit, formula, steps, status, review_note, created_at')
      .in('project_id', projectIds)
      .order('created_at', { ascending: false })
    if (quantitiesResult.error) throw quantitiesResult.error
    quantities = (quantitiesResult.data ?? []).map(quantityFromRow)

    const boqResult = await client
      .from('boq_items')
      .select('id, project_id, quantity_record_id, code, description, unit, quantity, rate, currency, rate_source, rate_effective_at, status, created_at')
      .in('project_id', projectIds)
      .order('created_at', { ascending: false })
    if (boqResult.error) throw boqResult.error
    boqItems = (boqResult.data ?? []).map(boqItemFromRow)
  }

  const workspace: Workspace = { projects, quantities, boqItems }
  return { organizationId, membershipRole, workspace }
}

export async function importCloudBackup(client: SupabaseClient, workspace: Workspace) {
  const result = await client.rpc('import_workspace_backup', { payload: workspace })
  if (result.error) throw result.error
}

export async function createCloudProject(
  context: CloudContext,
  project: Project,
): Promise<Project> {
  const result = await context.client
    .from('projects')
    .insert({
      id: project.id,
      organization_id: context.organizationId,
      name: project.name,
      code: project.code,
      client: project.client,
      currency: project.currency,
    })
    .select('id, name, code, client, currency, created_at')
    .single()
  if (result.error) throw result.error
  return projectFromRow(result.data)
}

export async function createCloudQuantity(
  context: CloudContext,
  item: QuantityRecord,
): Promise<QuantityRecord> {
  const result = await context.client
    .from('quantity_records')
    .insert({
      id: item.id,
      project_id: item.projectId,
      element: item.element,
      location: item.location,
      drawing_reference: item.drawingReference,
      kind: item.kind,
      parameters: item.parameters,
      gross: item.result.gross,
      deductions: item.result.deductions,
      net: item.result.net,
      waste: item.result.waste,
      final: item.result.final,
      unit: item.result.unit,
      formula: item.result.formula,
      steps: item.result.steps,
      created_by: context.userId,
      document_id: item.documentId ?? null,
      extraction_job_id: item.extractionJobId ?? null,
      extraction_candidate_index: item.extractionCandidateIndex ?? null,
    })
    .select('id, project_id, document_id, extraction_job_id, extraction_candidate_index, element, location, drawing_reference, kind, parameters, gross, deductions, net, waste, final, unit, formula, steps, status, review_note, created_at')
    .single()
  if (result.error) throw result.error
  return quantityFromRow(result.data)
}

export async function submitCloudQuantityForReview(client: SupabaseClient, recordId: string) {
  const result = await client
    .from('quantity_records')
    .update({ status: 'in_review' })
    .eq('id', recordId)
    .in('status', ['draft', 'rejected'])
    .select('id, project_id, document_id, extraction_job_id, extraction_candidate_index, element, location, drawing_reference, kind, parameters, gross, deductions, net, waste, final, unit, formula, steps, status, review_note, created_at')
    .single()
  if (result.error) throw result.error
  return quantityFromRow(result.data)
}

export async function reviewCloudQuantity(
  client: SupabaseClient,
  recordId: string,
  decision: 'approved' | 'rejected',
) {
  const result = await client.rpc('review_quantity_record', {
    target_id: recordId,
    decision,
    note: '',
  })
  if (result.error) throw result.error
  return quantityFromRow(result.data)
}

export async function saveCloudBoqRate(
  context: CloudContext,
  quantity: QuantityRecord,
  currency: string,
  rate: number,
  rateSource: string,
): Promise<BoqItem> {
  const existingResult = await context.client
    .from('boq_items')
    .select('id, status')
    .eq('quantity_record_id', quantity.id)
    .maybeSingle()
  if (existingResult.error) throw existingResult.error
  if (existingResult.data?.status === 'approved' || existingResult.data?.status === 'in_review') {
    throw new Error('This BOQ item is awaiting review or already approved and cannot be edited.')
  }

  const values = {
    project_id: quantity.projectId,
    quantity_record_id: quantity.id,
    description: quantity.element,
    unit: quantity.result.unit,
    quantity: quantity.result.final,
    rate,
    currency,
    rate_source: rateSource.trim(),
    rate_effective_at: new Date().toISOString().slice(0, 10),
    status: 'draft',
  }
  const result = existingResult.data
    ? await context.client
        .from('boq_items')
        .update(values)
        .eq('id', existingResult.data.id)
        .select('id, project_id, quantity_record_id, code, description, unit, quantity, rate, currency, rate_source, rate_effective_at, status, created_at')
        .single()
    : await context.client
        .from('boq_items')
        .insert({ ...values, id: crypto.randomUUID(), created_by: context.userId })
        .select('id, project_id, quantity_record_id, code, description, unit, quantity, rate, currency, rate_source, rate_effective_at, status, created_at')
        .single()
  if (result.error) throw result.error
  return boqItemFromRow(result.data)
}

export async function getCloudDocuments(client: SupabaseClient, projectId: string) {
  const result = await client
    .from('project_documents')
    .select('id, project_id, title, file_name, storage_path, mime_type, file_size, sha256, revision, status, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
  if (result.error) throw result.error
  return (result.data ?? []).map(documentFromRow)
}

export async function getCloudExtractionJobs(client: SupabaseClient, projectId: string) {
  const result = await client
    .from('extraction_jobs')
    .select('id, document_id, status, error_message, proposed_data, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
  if (result.error) throw result.error
  return (result.data ?? []).map(extractionJobFromRow)
}

export async function requestCloudExtraction(client: SupabaseClient, documentId: string) {
  const result = await client.functions.invoke('extract-quantities', {
    body: { document_id: documentId },
  })
  if (result.error) {
    if (result.error.context instanceof Response) {
      let errorBody: unknown
      try {
        errorBody = await result.error.context.json()
      } catch {
        throw result.error
      }
      if (
        typeof errorBody === 'object' &&
        errorBody !== null &&
        'error' in errorBody &&
        typeof errorBody.error === 'string'
      ) {
        throw new Error(errorBody.error)
      }
    }
    throw result.error
  }
  const response = object(result.data)
  return {
    id: text(response.job_id, 'extraction job id'),
    documentId,
    status: 'needs_review' as const,
    errorMessage: '',
    createdAt: text(response.generated_at, 'extraction date'),
    candidates: parseExtractionCandidates(response),
  } satisfies ExtractionJob
}

export async function uploadCloudDocument(
  client: SupabaseClient,
  projectId: string,
  file: File,
  title: string,
  revision: string,
) {
  const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    throw new RangeError('Choose a PDF, PNG, JPEG, or WebP file.')
  }
  if (file.size < 1 || file.size > 52428800) {
    throw new RangeError('Files must be no larger than 50 MB.')
  }
  if (!title.trim() || !revision.trim()) {
    throw new RangeError('Document title and revision are required.')
  }

  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-200) || 'document'
  const storagePath = `${projectId}/${crypto.randomUUID()}-${safeFileName}`
  const upload = await client.storage.from('project-documents').upload(storagePath, file, {
    contentType: file.type,
    upsert: false,
  })
  if (upload.error) throw upload.error

  const result = await client.rpc('register_project_document', {
    target_project_id: projectId,
    document_title: title.trim(),
    new_file_name: file.name.slice(0, 255),
    new_storage_path: storagePath,
    new_mime_type: file.type,
    new_file_size: file.size,
    content_sha256: sha256,
    new_revision: revision.trim(),
  })
  if (result.error) {
    const cleanup = await client.storage.from('project-documents').remove([storagePath])
    if (cleanup.error) {
      throw new Error(`Could not register the document (${result.error.message}) or remove its uploaded file (${cleanup.error.message}).`)
    }
    throw result.error
  }

  const document = documentFromRow(result.data)
  if (document.projectId !== projectId || document.storagePath !== storagePath) {
    throw new Error('Supabase returned inconsistent document metadata.')
  }
  return document
}

export async function getCloudDocumentUrl(client: SupabaseClient, storagePath: string) {
  const result = await client.storage.from('project-documents').createSignedUrl(storagePath, 60)
  if (result.error) throw result.error
  return result.data.signedUrl
}

export async function deleteCloudProject(client: SupabaseClient, projectId: string) {
  const result = await client.from('projects').delete().eq('id', projectId)
  if (result.error) throw result.error
}

export async function deleteCloudQuantity(client: SupabaseClient, recordId: string) {
  const result = await client.from('quantity_records').delete().eq('id', recordId)
  if (result.error) throw result.error
}
