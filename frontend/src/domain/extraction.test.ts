import { describe, expect, it } from 'vitest'
import { parseExtractionCandidates } from './extraction'

const candidate = {
  element: 'Concrete slab',
  location: 'Level 1',
  drawing_reference: 'S-01',
  kind: 'volume',
  parameters: [10, 8, 0.2],
  deductions: 0,
  waste_percent: 5,
  evidence: 'Slab note states 10,000 x 8,000 x 200 mm.',
  source_page: 2,
  confidence: 0.92,
  measurement_basis: 'explicit_dimension',
}

describe('parseExtractionCandidates', () => {
  it('accepts explicit, validated dimensions for human review', () => {
    const [parsed] = parseExtractionCandidates({ candidates: [candidate] })

    expect(parsed).toMatchObject({
      element: 'Concrete slab',
      kind: 'volume',
      parameters: [10, 8, 0.2],
      sourcePage: 2,
      confidence: 0.92,
    })
  })

  it('revalidates normalized candidates stored in cloud jobs', () => {
    const first = parseExtractionCandidates({ candidates: [candidate] })

    expect(parseExtractionCandidates({ candidates: first })).toEqual(first)
  })

  it('rejects dimensions that cannot be calculated', () => {
    expect(() => parseExtractionCandidates({
      candidates: [{ ...candidate, parameters: [10, 8, 0] }],
    })).toThrow('greater than zero')
  })

  it('rejects scale-based estimates and malformed outputs', () => {
    expect(() => parseExtractionCandidates({
      candidates: [{ ...candidate, measurement_basis: 'scaled' }],
    })).toThrow('verifiable')
    expect(() => parseExtractionCandidates({ candidates: 'none' })).toThrow('candidate list')
  })

  it('rejects unsupported waste and deduction values', () => {
    expect(() => parseExtractionCandidates({
      candidates: [{ ...candidate, waste_percent: 101 }],
    })).toThrow('between 0 and 100')
    expect(() => parseExtractionCandidates({
      candidates: [{ ...candidate, deductions: 20 }],
    })).toThrow('Deductions cannot exceed')
  })
})
