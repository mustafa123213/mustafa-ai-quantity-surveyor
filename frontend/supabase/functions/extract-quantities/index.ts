import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { parseExtractionCandidates } from '../../../src/domain/extraction.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const maxFileSize = 20 * 1024 * 1024
const responseSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['candidates'],
  properties: {
    candidates: {
      type: 'array',
      maxItems: 50,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'element',
          'location',
          'drawing_reference',
          'kind',
          'parameters',
          'deductions',
          'waste_percent',
          'evidence',
          'source_page',
          'confidence',
          'measurement_basis',
        ],
        properties: {
          element: { type: 'string' },
          location: { type: 'string' },
          drawing_reference: { type: 'string' },
          kind: { type: 'string', enum: ['area', 'volume', 'reinforcement'] },
          parameters: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 3 },
          deductions: { type: 'number' },
          waste_percent: { type: 'number' },
          evidence: { type: 'string' },
          source_page: { type: 'integer', minimum: 1, maximum: 1000 },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          measurement_basis: { type: 'string', enum: ['explicit_dimension', 'schedule'] },
        },
      },
    },
  },
} as const

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

function getOutputText(value: unknown): string {
  if (typeof value !== 'object' || value === null || !('output' in value) || !Array.isArray(value.output)) {
    throw new Error('The AI provider returned an unsupported response.')
  }
  for (const output of value.output) {
    if (typeof output !== 'object' || output === null || !('content' in output) || !Array.isArray(output.content)) {
      continue
    }
    for (const content of output.content) {
      if (
        typeof content === 'object' &&
        content !== null &&
        'type' in content &&
        content.type === 'output_text' &&
        'text' in content &&
        typeof content.text === 'string'
      ) {
        return content.text
      }
    }
  }
  throw new Error('The AI provider returned no structured extraction.')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse(405, { error: 'Method not allowed.' })

  const authorization = request.headers.get('Authorization')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const openAiKey = Deno.env.get('OPENAI_API_KEY')
  if (!authorization || !supabaseUrl || !anonKey || !serviceRoleKey || !openAiKey) {
    return jsonResponse(503, { error: 'The extraction service is not configured.' })
  }

  let requestBody: unknown
  try {
    requestBody = await request.json()
  } catch {
    return jsonResponse(400, { error: 'Request body must be valid JSON.' })
  }
  if (
    typeof requestBody !== 'object' ||
    requestBody === null ||
    !('document_id' in requestBody) ||
    typeof requestBody.document_id !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestBody.document_id)
  ) {
    return jsonResponse(400, { error: 'A valid document_id is required.' })
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  })
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user) return jsonResponse(401, { error: 'Sign in to request extraction.' })
  const userId = userData.user.id

  const { data: document, error: documentError } = await userClient
    .from('project_documents')
    .select('id, project_id, title, file_name, storage_path, mime_type, file_size, status')
    .eq('id', requestBody.document_id)
    .maybeSingle()
  if (documentError || !document) return jsonResponse(404, { error: 'Document not found or access denied.' })
  if (document.status !== 'current') return jsonResponse(409, { error: 'Only the current drawing revision can be processed.' })
  if (document.file_size > maxFileSize) return jsonResponse(413, { error: 'AI extraction is limited to files up to 20 MB.' })
  if (!['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(document.mime_type)) {
    return jsonResponse(415, { error: 'This document type is not supported.' })
  }

  const { data: job, error: jobError } = await userClient.rpc('request_quantity_extraction', {
    target_document_id: document.id,
  })
  if (jobError || !job) {
    const message = jobError?.message ?? 'Could not create an extraction job.'
    const status = message.includes('hourly extraction limit') ? 429 : message.includes('permissions') ? 403 : 500
    return jsonResponse(status, { error: message })
  }

  async function markFailed(message: string) {
    const { error } = await adminClient
      .from('extraction_jobs')
      .update({ status: 'failed', error_message: message })
      .eq('id', job.id)
      .eq('requested_by', userId)
    return error
  }

  try {
    const { error: processingError } = await adminClient
      .from('extraction_jobs')
      .update({ status: 'processing' })
      .eq('id', job.id)
      .eq('requested_by', userId)
    if (processingError) throw new Error('Could not start the extraction job.')

    const { data: fileUrl, error: signedUrlError } = await userClient.storage
      .from('project-documents')
      .createSignedUrl(document.storage_path, 120)
    if (signedUrlError) throw new Error('Could not access the private project document.')

    const fileResponse = await fetch(fileUrl.signedUrl)
    if (!fileResponse.ok) throw new Error('Could not download the project document.')
    const fileBytes = new Uint8Array(await fileResponse.arrayBuffer())
    if (fileBytes.byteLength > maxFileSize) throw new Error('AI extraction is limited to files up to 20 MB.')
    const dataUrl = `data:${document.mime_type};base64,${encodeBase64(fileBytes)}`
    const documentContent = document.mime_type === 'application/pdf'
      ? { type: 'input_file', filename: document.file_name, file_data: dataUrl }
      : { type: 'input_image', image_url: dataUrl }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 90_000)
    let openAiResponse: Response
    try {
      openAiResponse = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: Deno.env.get('OPENAI_MODEL') || 'gpt-4.1-mini',
          input: [{
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: [
                  'Review this construction drawing and propose quantity-takeoff candidates only where dimensions or schedules are explicitly visible.',
                  'Never infer dimensions from drawing scale, invent geometry, or claim a quantity is approved. Omit uncertain measurements.',
                  'Return lengths in metres; for reinforcement use total bar length in metres and bar diameter in millimetres.',
                  'For area use [length, height] in metres. For volume use [length, width, height] in metres.',
                  'Use zero deductions and zero waste unless the drawing explicitly gives them. Cite the page and exact visible evidence for every candidate.',
                  'Provide confidence from 0 to 1 and use measurement_basis explicit_dimension or schedule only.',
                ].join(' '),
              },
              documentContent,
            ],
          }],
          text: {
            format: {
              type: 'json_schema',
              name: 'quantity_takeoff_candidates',
              strict: true,
              schema: responseSchema,
            },
          },
        }),
      })
    } finally {
      clearTimeout(timeout)
    }

    if (!openAiResponse.ok) throw new Error(`OpenAI request failed with status ${openAiResponse.status}.`)
    const candidates = parseExtractionCandidates(JSON.parse(getOutputText(await openAiResponse.json())))
    const proposedData = {
      candidates,
      model: Deno.env.get('OPENAI_MODEL') || 'gpt-4.1-mini',
      source_document_id: document.id,
      generated_at: new Date().toISOString(),
    }
    const { error: saveError } = await adminClient
      .from('extraction_jobs')
      .update({ status: 'needs_review', proposed_data: proposedData, error_message: '' })
      .eq('id', job.id)
      .eq('requested_by', userId)
    if (saveError) throw new Error('The AI result could not be saved for review.')

    return jsonResponse(200, { job_id: job.id, ...proposedData })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Extraction failed.'
    const updateError = await markFailed(message)
    if (updateError) {
      return jsonResponse(500, { error: `${message} The job status could not be updated.` })
    }
    return jsonResponse(502, { error: message })
  }
})
