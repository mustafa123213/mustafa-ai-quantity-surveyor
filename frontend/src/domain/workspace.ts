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
}

export interface Workspace {
  projects: Project[]
  quantities: QuantityRecord[]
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

export function parseWorkspace(value: unknown): Workspace {
  if (
    !isObject(value) ||
    !Array.isArray(value.projects) ||
    !Array.isArray(value.quantities) ||
    !value.projects.every(isProject) ||
    !value.quantities.every(isQuantityRecord)
  ) {
    throw new RangeError('Saved workspace data is invalid.')
  }

  return { projects: value.projects, quantities: value.quantities }
}
