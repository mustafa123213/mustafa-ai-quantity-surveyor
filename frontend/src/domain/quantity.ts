export type MeasurementKind = 'area' | 'volume' | 'reinforcement'

export interface QuantityInput {
  kind: MeasurementKind
  first: number
  second: number
  third?: number
  deductions?: number
  wastePercent?: number
}

export interface QuantityResult {
  gross: number
  deductions: number
  net: number
  waste: number
  final: number
  unit: 'm²' | 'm³' | 'kg'
  formula: string
  steps: string[]
}

function traceNumber(value: number): string {
  return Number(value.toPrecision(10)).toString()
}

export function calculateQuantity(input: QuantityInput): QuantityResult {
  const { kind, first, second } = input
  const third = input.third ?? 0
  const deductions = input.deductions ?? 0
  const wastePercent = input.wastePercent ?? 0
  const dimensions = kind === 'volume' ? [first, second, third] : [first, second]

  if (dimensions.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError('Dimensions must be finite values greater than zero.')
  }
  if (!Number.isFinite(deductions) || deductions < 0) {
    throw new RangeError('Deductions must be a finite value greater than or equal to zero.')
  }
  if (!Number.isFinite(wastePercent) || wastePercent < 0 || wastePercent > 100) {
    throw new RangeError('Waste percentage must be between 0 and 100.')
  }

  let gross: number
  let unit: QuantityResult['unit']
  let formula: string
  let steps: string[]

  if (kind === 'area') {
    gross = first * second
    unit = 'm²'
    formula = 'length × height'
    steps = [`${first} × ${second} = ${traceNumber(gross)} m²`]
  } else if (kind === 'volume') {
    gross = first * second * third
    unit = 'm³'
    formula = 'length × width × height'
    steps = [`${first} × ${second} × ${third} = ${traceNumber(gross)} m³`]
  } else {
    if (deductions !== 0) {
      throw new RangeError('Deductions are not supported for reinforcement weight.')
    }
    gross = (first * second ** 2) / 162
    unit = 'kg'
    formula = 'bar length × diameter² ÷ 162'
    steps = [`${first} m × ${second}² ÷ 162 = ${traceNumber(gross)} kg (theoretical)`]
  }

  if (deductions > gross) {
    throw new RangeError('Deductions cannot exceed the gross quantity.')
  }

  const net = gross - deductions
  const waste = net * (wastePercent / 100)
  const final = net + waste

  return {
    gross,
    deductions,
    net,
    waste,
    final,
    unit,
    formula,
    steps: [
      ...steps,
      `Net = ${traceNumber(gross)} − ${deductions} = ${traceNumber(net)} ${unit}`,
      `Waste = ${traceNumber(net)} × ${wastePercent}% = ${traceNumber(waste)} ${unit}`,
      `Final = ${traceNumber(net)} + ${traceNumber(waste)} = ${traceNumber(final)} ${unit}`,
    ],
  }
}

export function roundQuantity(value: number, precision = 3): number {
  const factor = 10 ** precision
  return Math.round((value + Number.EPSILON) * factor) / factor
}
