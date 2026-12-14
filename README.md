# MUSTAFA AI QUANTITY SURVEYOR

An Arabic/English engineering quantity-takeoff workspace. The current release supports local-only use or authenticated Supabase cloud storage for projects and quantity records.

## Features

- Arabic RTL and English LTR interface, responsive layouts, and dark/light themes.
- Optional fictional villa and school training projects with example concrete, plaster, and reinforcement takeoffs; no sample prices are presented as market quotes.
- Project register and auditable quantity calculations for concrete volume, wall area, and theoretical reinforcement weight.
- Explicit gross, deduction, net, waste, and final quantity steps.
- JSON backup export and restore in local-only mode.
- Optional Supabase Auth and tenant-scoped cloud persistence for projects and quantity records.
- Explicit local-backup import into an empty cloud workspace, with imported quantities reset to draft.
- Quantity review and approval, with reviewer actions enforced server-side.
- Private PDF/image uploads with revision history, signed download links, and SHA-256 checksums.
- On-demand OpenAI extraction suggestions from PDF drawings/images, saved with evidence and linked to draft quantities for human review.
- Editable BOQ unit rates with recorded sources, calculated amounts, and CSV export.
- PostgreSQL row-level security, organization roles, audit history, and a price-catalog schema.

Reinforcement weight uses the theoretical approximation `diameter² / 162` kg/m. Confirm against approved product specifications and project rules before use.

## Local development

```sh
cd frontend
npm ci
npm run dev
```

Without Supabase environment variables, the app continues to use browser-local storage. Configure cloud mode as described below to enable sign-in and cloud persistence.

## Supabase setup

1. Create a Supabase project and enable email/password authentication.
2. Set the Auth Site URL and redirect allowlist to your deployed application URL (for GitHub Pages: `https://<owner>.github.io/mustafa-ai-quantity-surveyor/`).
3. Link the project and apply the database migration:

   ```sh
   cd frontend
   npx supabase@latest login
   npx supabase@latest link --project-ref <project-ref>
   npx supabase@latest db push
   ```

4. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project's URL and publishable/anon key. Never put a service-role key in the frontend or in a `VITE_` variable.
5. To configure GitHub Pages, add the repository Actions variable `VITE_SUPABASE_URL` and Actions secret `VITE_SUPABASE_ANON_KEY`. The deploy workflow injects them at build time. Supabase publishable/anon keys are visible to browsers; database and storage RLS policies are the security boundary.

New users receive an initial workspace through the database signup trigger. Do not disable RLS or expose service-role credentials to the browser. Enable database backups and configure Supabase Auth email delivery before production use.

The JSON workspace backup includes projects, quantities, and BOQ rows, but not uploaded drawing files, audit history, or AI job records. Use Supabase database and Storage backup procedures for those assets. Importing a JSON backup into cloud mode is deliberately restricted to an empty workspace and creates draft records.

The current frontend supports basic document revisions, quantity approvals, editable per-line rates, and CSV output. Team invitation/organization switching, BIM/IFC processing, PDF drawing comparison, Excel/PDF commercial reports, procurement/inventory workflows, and external project/accounting integrations remain unimplemented. AI extraction is on demand, requires the OpenAI Edge Function secrets below, and does not process documents automatically. Do not treat calculated quantities or unverified market rates as approved without engineering review and a dated source.

## OpenAI extraction

After applying the migration and configuring Supabase:

1. Add `OPENAI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` as Supabase Edge Function secrets (never as GitHub Pages variables, `.env` values beginning with `VITE_`, or frontend code).
2. Deploy the function:

   ```sh
   cd frontend
   npx supabase@latest functions deploy extract-quantities
   ```

3. Use **AI quantity suggestions** on a current PDF or image revision. The function accepts files up to 20 MB and limits each account to five requests per hour. It extracts only explicitly visible dimensions or schedule values, stores evidence and confidence in an extraction job, and never approves a quantity. Review every proposed dimension and use **Add as draft** before submitting it through the separate quantity approval workflow. OpenAI usage is billable and subject to your provider account limits.

## Validate

```sh
cd frontend
npm test
npm run build
npm run lint
npm audit --omit=dev
```
