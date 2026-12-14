import type { MeasurementKind, QuantityResult } from './quantity'

export interface Project {
  id: string
  name: string
  code: string
  client: string
  currency: string
  createdAt: string
}

export interface QuantityRecord {
  id: string
  projectId: string
  element: string
  location: string
  drawingReference: string
  kind: MeasurementKind
  parameters: number[]
  result: QuantityResult
  createdAt: string
  status?: 'draft' | 'in_review' | 'approved' | 'rejected'
  reviewNote?: string
  documentId?: string
  extractionJobId?: string
  extractionCandidateIndex?: number
}

export interface Workspace {
  projects: Project[]
  quantities: QuantityRecord[]
  boqItems: BoqItem[]
}

export interface BoqItem {
  id: string
  projectId: string
  quantityRecordId: string
  code: string
  description: string
  unit: string
  quantity: number
  rate: number | null
  currency: string
  rateSource: string
  rateEffectiveAt: string | null
  status: 'draft' | 'in_review' | 'approved' | 'rejected'
  createdAt: string
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isProject(value: unknown): value is Project {
  if (!isObject(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.code === 'string' &&
    typeof value.client === 'string' &&
    typeof value.currency === 'string' &&
    typeof value.createdAt === 'string'
  )
}

function isQuantityRecord(value: unknown): value is QuantityRecord {
  if (!isObject(value) || !isObject(value.result)) return false
  const result = value.result
  return (
    typeof value.id === 'string' &&
    typeof value.projectId === 'string' &&
    typeof value.element === 'string' &&
    typeof value.location === 'string' &&
    typeof value.drawingReference === 'string' &&
    (value.kind === 'area' || value.kind === 'volume' || value.kind === 'reinforcement') &&
    Array.isArray(value.parameters) &&
    value.parameters.every((item) => typeof item === 'number' && Number.isFinite(item)) &&
    typeof value.createdAt === 'string' &&
    (value.status === undefined ||
      value.status === 'draft' ||
      value.status === 'in_review' ||
      value.status === 'approved' ||
      value.status === 'rejected') &&
    (value.reviewNote === undefined || typeof value.reviewNote === 'string') &&
    (value.documentId === undefined || typeof value.documentId === 'string') &&
    (value.extractionJobId === undefined || typeof value.extractionJobId === 'string') &&
    (value.extractionCandidateIndex === undefined ||
      (typeof value.extractionCandidateIndex === 'number' &&
        Number.isInteger(value.extractionCandidateIndex) &&
        value.extractionCandidateIndex >= 0)) &&
    typeof result.gross === 'number' &&
    typeof result.deductions === 'number' &&
    typeof result.net === 'number' &&
    typeof result.waste === 'number' &&
    typeof result.final === 'number' &&
    (result.unit === 'm²' || result.unit === 'm³' || result.unit === 'kg') &&
    typeof result.formula === 'string' &&
    Array.isArray(result.steps) &&
    result.steps.every((item) => typeof item === 'string')
  )
}

function isBoqItem(value: unknown): value is BoqItem {
  if (!isObject(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.projectId === 'string' &&
    typeof value.quantityRecordId === 'string' &&
    typeof value.code === 'string' &&
    typeof value.description === 'string' &&
    typeof value.unit === 'string' &&
    typeof value.quantity === 'number' &&
    Number.isFinite(value.quantity) &&
    (value.rate === null || (typeof value.rate === 'number' && Number.isFinite(value.rate))) &&
    typeof value.currency === 'string' &&
    typeof value.rateSource === 'string' &&
    (value.rateEffectiveAt === null || typeof value.rateEffectiveAt === 'string') &&
    (value.status === 'draft' ||
      value.status === 'in_review' ||
      value.status === 'approved' ||
      value.status === 'rejected') &&
    typeof value.createdAt === 'string'
  )
}

export function parseWorkspace(value: unknown): Workspace {
  if (
    !isObject(value) ||
    !Array.isArray(value.projects) ||
    !Array.isArray(value.quantities) ||
    (value.boqItems !== undefined &&
      (!Array.isArray(value.boqItems) || !value.boqItems.every(isBoqItem))) ||
    !value.projects.every(isProject) ||
    !value.quantities.every(isQuantityRecord)
  ) {
    throw new RangeError('Saved workspace data is invalid.')
  }

  return {
    projects: value.projects,
    quantities: value.quantities.map((item) => ({
      ...item,
      status: item.status ?? 'draft',
      reviewNote: item.reviewNote ?? '',
    })),
    boqItems: value.boqItems ?? [],
  }
}
