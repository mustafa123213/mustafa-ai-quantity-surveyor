import { calculateQuantity, type MeasurementKind } from './quantity.ts'

export interface ExtractionCandidate {
  element: string
  location: string
  drawingReference: string
  kind: MeasurementKind
  parameters: number[]
  deductions: number
  wastePercent: number
  evidence: string
  sourcePage: number
  confidence: number
  measurementBasis: 'explicit_dimension' | 'schedule'
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requiredText(value: unknown, name: string, maximumLength: number): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maximumLength) {
    throw new RangeError(`Extraction candidate has an invalid ${name}.`)
  }
  return value.trim()
}

export function parseExtractionCandidates(value: unknown): ExtractionCandidate[] {
  if (!isObject(value) || !Array.isArray(value.candidates) || value.candidates.length > 50) {
    throw new RangeError('Extraction response has an invalid candidate list.')
  }

  return value.candidates.map((candidateValue) => {
    if (!isObject(candidateValue)) throw new RangeError('Extraction candidate is invalid.')
    const candidate = candidateValue
    const kind = candidate.kind
    if (kind !== 'area' && kind !== 'volume' && kind !== 'reinforcement') {
      throw new RangeError('Extraction candidate has an unsupported measurement kind.')
    }
    const parameters = candidate.parameters
    if (!Array.isArray(parameters) || !parameters.every(
      (item): item is number => typeof item === 'number' && Number.isFinite(item),
    )) {
      throw new RangeError('Extraction candidate dimensions must be finite numbers.')
    }
    const expectedParameterCount = kind === 'volume' ? 3 : 2
    if (parameters.length !== expectedParameterCount) {
      throw new RangeError('Extraction candidate has the wrong number of dimensions.')
    }
    const deductions = candidate.deductions
    const wastePercent = candidate.waste_percent ?? candidate.wastePercent
    const sourcePage = candidate.source_page ?? candidate.sourcePage
    const drawingReference = candidate.drawing_reference ?? candidate.drawingReference
    const measurementBasis = candidate.measurement_basis ?? candidate.measurementBasis
    if (
      typeof deductions !== 'number' ||
      !Number.isFinite(deductions) ||
      typeof wastePercent !== 'number' ||
      !Number.isFinite(wastePercent) ||
      typeof candidate.confidence !== 'number' ||
      !Number.isFinite(candidate.confidence) ||
      typeof sourcePage !== 'number' ||
      !Number.isInteger(sourcePage) ||
      sourcePage < 1 ||
      sourcePage > 1000 ||
      candidate.confidence < 0 ||
      candidate.confidence > 1
    ) {
      throw new RangeError('Extraction candidate contains invalid values.')
    }
    if (measurementBasis !== 'explicit_dimension' && measurementBasis !== 'schedule') {
      throw new RangeError('Extraction candidate does not have a verifiable measurement basis.')
    }

    calculateQuantity({
      kind,
      first: parameters[0],
      second: parameters[1],
      third: kind === 'volume' ? parameters[2] : undefined,
      deductions,
      wastePercent,
    })

    return {
      element: requiredText(candidate.element, 'element', 240),
      location: typeof candidate.location === 'string' ? candidate.location.slice(0, 240) : '',
      drawingReference: typeof drawingReference === 'string'
        ? drawingReference.slice(0, 240)
        : '',
      kind,
      parameters,
      deductions,
      wastePercent,
      evidence: requiredText(candidate.evidence, 'evidence', 2000),
      sourcePage,
      confidence: candidate.confidence,
      measurementBasis,
    }
  })
}
