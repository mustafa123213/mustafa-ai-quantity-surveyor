import { describe, expect, it } from 'vitest'
import { calculateQuantity, roundQuantity } from './quantity'

describe('calculateQuantity', () => {
  it('calculates concrete volume and records the calculation trace', () => {
    const result = calculateQuantity({
      kind: 'volume',
      first: 0.4,
      second: 0.4,
      third: 3,
    })

    expect(roundQuantity(result.final)).toBe(0.48)
    expect(result.unit).toBe('m³')
    expect(result.steps[0]).toContain('0.48 m³')
  })

  it('calculates a slab volume without introducing display noise', () => {
    const result = calculateQuantity({
      kind: 'volume',
      first: 10,
      second: 8,
      third: 0.2,
    })

    expect(result.final).toBe(16)
    expect(result.steps[0]).toBe('10 × 8 × 0.2 = 16 m³')
  })

  it('applies opening deductions before waste to wall area', () => {
    const result = calculateQuantity({
      kind: 'area',
      first: 5,
      second: 3,
      deductions: 1.8,
      wastePercent: 5,
    })

    expect(roundQuantity(result.gross)).toBe(15)
    expect(roundQuantity(result.net)).toBe(13.2)
    expect(roundQuantity(result.final)).toBe(13.86)
  })

  it('calculates theoretical reinforcement weight with D squared over 162', () => {
    const result = calculateQuantity({
      kind: 'reinforcement',
      first: 12,
      second: 16,
    })

    expect(roundQuantity(result.final)).toBe(18.963)
    expect(result.unit).toBe('kg')
    expect(result.steps[0]).toContain('theoretical')
  })

  it('rejects invalid dimensions, excessive deductions, and unsupported rebar deductions', () => {
    expect(() => calculateQuantity({ kind: 'area', first: 0, second: 2 })).toThrow(RangeError)
    expect(() =>
      calculateQuantity({ kind: 'area', first: 2, second: 2, deductions: 5 }),
    ).toThrow('Deductions cannot exceed')
    expect(() =>
      calculateQuantity({ kind: 'reinforcement', first: 10, second: 12, deductions: 1 }),
    ).toThrow('not supported')
  })

  it('rejects waste outside the supported range', () => {
    expect(() =>
      calculateQuantity({ kind: 'area', first: 2, second: 3, wastePercent: 101 }),
    ).toThrow('between 0 and 100')
  })
})
