import { describe, expect, it } from 'vitest'
import { createExampleWorkspace } from './examples'
import { parseWorkspace } from './workspace'

describe('parseWorkspace', () => {
  it('accepts a valid local workspace', () => {
    const workspace = {
      projects: [],
      quantities: [],
    }

    expect(parseWorkspace(workspace)).toEqual({ ...workspace, boqItems: [] })
  })

  it('rejects malformed projects and quantities', () => {
    expect(() => parseWorkspace({ projects: [{}], quantities: [] })).toThrow('invalid')
    expect(() => parseWorkspace({ projects: [], quantities: [{}] })).toThrow('invalid')
  })

  it('rejects missing top-level data', () => {
    expect(() => parseWorkspace(null)).toThrow('invalid')
    expect(() => parseWorkspace({ projects: [] })).toThrow('invalid')
  })

  it('keeps older backups compatible and initializes quantity review status', () => {
    const restored = parseWorkspace({
      projects: [],
      quantities: [{
        id: 'record-1',
        projectId: 'project-1',
        element: 'Slab',
        location: 'Level 1',
        drawingReference: 'S-01',
        kind: 'volume',
        parameters: [10, 8, 0.2],
        result: {
          gross: 16,
          deductions: 0,
          net: 16,
          waste: 0,
          final: 16,
          unit: 'm³',
          formula: 'length × width × height',
          steps: ['10 × 8 × 0.2 = 16 m³'],
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      }],
    })

    expect(restored.quantities[0].status).toBe('draft')
    expect(restored.quantities[0].reviewNote).toBe('')
  })

  it('rejects unrecognized review statuses', () => {
    expect(() => parseWorkspace({
      projects: [],
      quantities: [{
        id: 'record-1',
        projectId: 'project-1',
        element: 'Slab',
        location: '',
        drawingReference: '',
        kind: 'area',
        parameters: [2, 3],
        status: 'published',
        result: {
          gross: 6,
          deductions: 0,
          net: 6,
          waste: 0,
          final: 6,
          unit: 'm²',
          formula: 'length × height',
          steps: [],
        },
        createdAt: '2026-01-01T00:00:00.000Z',
      }],
    })).toThrow('invalid')
  })

  it('accepts a priced BOQ row with a recorded source', () => {
    const restored = parseWorkspace({
      projects: [],
      quantities: [],
      boqItems: [{
        id: 'boq-1',
        projectId: 'project-1',
        quantityRecordId: 'record-1',
        code: 'CON-01',
        description: 'Concrete slab',
        unit: 'm³',
        quantity: 16,
        rate: 100,
        currency: 'IQD',
        rateSource: 'Supplier quote Q-2026-01',
        rateEffectiveAt: '2026-01-01',
        status: 'draft',
        createdAt: '2026-01-01T00:00:00.000Z',
      }],
    })

    expect(restored.boqItems[0].rate).toBe(100)
    expect(restored.boqItems[0].rateSource).toBe('Supplier quote Q-2026-01')
  })

  it('creates linked Arabic and English training examples with calculated draft quantities', () => {
    const arabicExample = parseWorkspace(createExampleWorkspace('ar'))
    const englishExample = parseWorkspace(createExampleWorkspace('en'))

    expect(arabicExample.projects).toHaveLength(2)
    expect(arabicExample.quantities).toHaveLength(6)
    expect(arabicExample.quantities.every((item) =>
      arabicExample.projects.some((project) => project.id === item.projectId),
    )).toBe(true)
    expect(arabicExample.quantities[0].result.final).toBeCloseTo(39.379)
    expect(arabicExample.quantities.every((item) => item.status === 'draft')).toBe(true)
    expect(arabicExample.boqItems).toEqual([])
    expect(englishExample.projects[0].name).toContain('Training Example')
  })
})