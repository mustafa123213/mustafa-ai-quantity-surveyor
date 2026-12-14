import { calculateQuantity, type MeasurementKind } from './quantity'
import type { Project, QuantityRecord, Workspace } from './workspace'

type Language = 'ar' | 'en'

interface ExampleMeasurement {
  projectCode: string
  element: { ar: string; en: string }
  location: { ar: string; en: string }
  drawingReference: string
  kind: MeasurementKind
  parameters: number[]
  deductions: number
  wastePercent: number
}

const exampleMeasurements: ExampleMeasurement[] = [
  {
    projectCode: 'VIL-01',
    element: { ar: 'بلاطة سقف الطابق الأرضي', en: 'Ground floor roof slab' },
    location: { ar: 'الطابق الأرضي', en: 'Ground floor' },
    drawingReference: 'S-04 / Rev B',
    kind: 'volume',
    parameters: [18, 12, 0.18],
    deductions: 0.648,
    wastePercent: 3,
  },
  {
    projectCode: 'VIL-01',
    element: { ar: 'لياسة الجدران الخارجية', en: 'External wall plaster' },
    location: { ar: 'الواجهات الخارجية', en: 'External elevations' },
    drawingReference: 'A-12 / Rev A',
    kind: 'area',
    parameters: [52, 3.2],
    deductions: 22.4,
    wastePercent: 5,
  },
  {
    projectCode: 'VIL-01',
    element: { ar: 'حديد تسليح البلاطة الرئيسي (Ø16)', en: 'Main slab reinforcement (Ø16)' },
    location: { ar: 'بلاطة السقف', en: 'Roof slab' },
    drawingReference: 'S-04 / BBS-01',
    kind: 'reinforcement',
    parameters: [480, 16],
    deductions: 0,
    wastePercent: 3,
  },
  {
    projectCode: 'SCH-02',
    element: { ar: 'خرسانة الأساس الحصيري', en: 'Raft foundation concrete' },
    location: { ar: 'منسوب الأساسات', en: 'Foundation level' },
    drawingReference: 'S-02 / Rev C',
    kind: 'volume',
    parameters: [28, 18, 0.55],
    deductions: 0,
    wastePercent: 2,
  },
  {
    projectCode: 'SCH-02',
    element: { ar: 'بلاطة سقف الصفوف', en: 'Classroom roof slab' },
    location: { ar: 'الطابق الأرضي', en: 'Ground floor' },
    drawingReference: 'S-08 / Rev B',
    kind: 'volume',
    parameters: [24, 12, 0.16],
    deductions: 1.92,
    wastePercent: 3,
  },
  {
    projectCode: 'SCH-02',
    element: { ar: 'لياسة جدران الممر', en: 'Corridor wall plaster' },
    location: { ar: 'ممر الصفوف', en: 'Classroom corridor' },
    drawingReference: 'A-16 / Rev A',
    kind: 'area',
    parameters: [42, 3.6],
    deductions: 16.8,
    wastePercent: 5,
  },
]

export function createExampleWorkspace(language: Language): Workspace {
  const createdAt = new Date().toISOString()
  const projects: Project[] = [
    {
      id: crypto.randomUUID(),
      name: language === 'ar' ? 'فيلا سكنية – نموذج تدريبي' : 'Residential Villa – Training Example',
      code: 'VIL-01',
      client: language === 'ar' ? 'عميل افتراضي' : 'Fictional client',
      currency: 'IQD',
      createdAt,
    },
    {
      id: crypto.randomUUID(),
      name: language === 'ar' ? 'مدرسة ابتدائية – نموذج تدريبي' : 'Primary School – Training Example',
      code: 'SCH-02',
      client: language === 'ar' ? 'جهة تعليمية افتراضية' : 'Fictional education authority',
      currency: 'IQD',
      createdAt,
    },
  ]

  const projectIds = new Map(projects.map((project) => [project.code, project.id]))
  const quantities: QuantityRecord[] = exampleMeasurements.map((measurement) => {
    const projectId = projectIds.get(measurement.projectCode)
    if (!projectId) throw new Error(`Example project ${measurement.projectCode} is missing.`)

    return {
      id: crypto.randomUUID(),
      projectId,
      element: measurement.element[language],
      location: measurement.location[language],
      drawingReference: measurement.drawingReference,
      kind: measurement.kind,
      parameters: measurement.parameters,
      result: calculateQuantity({
        kind: measurement.kind,
        first: measurement.parameters[0],
        second: measurement.parameters[1],
        third: measurement.kind === 'volume' ? measurement.parameters[2] : undefined,
        deductions: measurement.deductions,
        wastePercent: measurement.wastePercent,
      }),
      createdAt,
      status: 'draft',
      reviewNote: '',
    }
  })

  return { projects, quantities, boqItems: [] }
}
