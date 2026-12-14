import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { ExtractionCandidate } from './domain/extraction'
import { createExampleWorkspace } from './domain/examples'
import { calculateQuantity, roundQuantity, type MeasurementKind } from './domain/quantity'
import { parseWorkspace, type Project, type QuantityRecord, type Workspace } from './domain/workspace'
import {
  createCloudProject,
  createCloudQuantity,
  deleteCloudProject,
  deleteCloudQuantity,
  getCloudDocumentUrl,
  getCloudDocuments,
  getCloudExtractionJobs,
  getCloudWorkspace,
  importCloudBackup,
  reviewCloudQuantity,
  requestCloudExtraction,
  saveCloudBoqRate,
  submitCloudQuantityForReview,
  uploadCloudDocument,
  type ProjectDocument,
  type ExtractionJob,
} from './lib/cloudWorkspace'
import { supabaseClient, supabaseConfigError } from './lib/supabase'
import './App.css'

type Language = 'ar' | 'en'
type Section = 'overview' | 'projects' | 'takeoff' | 'boq' | 'review' | 'documents'

const storageKey = 'mustafa-qs-workspace-v1'

const copy = {
  ar: {
    overview: 'نظرة عامة',
    projects: 'المشاريع',
    takeoff: 'حصر الكميات',
    boq: 'جدول الكميات',
    workspace: 'مساحة العمل المحلية',
    dashboard: 'لوحة التحكم',
    search: 'ابحث في الحصر...',
    notifications: 'الإشعارات',
    language: 'English',
    theme: 'تبديل المظهر',
    newProject: 'مشروع جديد',
    newMeasurement: 'قياس جديد',
    activeProjects: 'المشاريع',
    calculations: 'عمليات الحصر',
    concrete: 'الخرسانة',
    measuredArea: 'المساحة المحصورة',
    noProject: 'ابدأ بإنشاء مشروع',
    noProjectHint: 'أنشئ مشروعاً جديداً أو حمّل مثالين تدريبيين ببيانات حصر افتراضية.',
    start: 'إنشاء أول مشروع',
    loadExamples: 'تحميل أمثلة واقعية',
    loadingExamples: 'جارٍ تحميل الأمثلة...',
    examplesLoaded: 'تم تحميل مشروعين تدريبيين بستة قياسات. البيانات والمراجع افتراضية، وأسعار جدول الكميات غير مدخلة.',
    exampleCleanupFailed: 'تعذر التراجع عن بعض بيانات المثال في السحابة؛ حدّث مساحة العمل وتحقق من المشاريع.',
    quantityTitle: 'سجل حصر الكميات',
    quantityHint: 'كل قياس يحتفظ بمعادلته ومدخلاته ومصدره للمراجعة.',
    element: 'العنصر',
    location: 'الموقع / الطابق',
    source: 'مرجع المخطط',
    quantity: 'الكمية النهائية',
    formula: 'المعادلة',
    date: 'تاريخ الحساب',
    emptyMeasures: 'لا توجد قياسات بعد',
    emptyMeasuresHint: 'أنشئ أول قياس هندسي ليظهر هنا وفي ملخص المشروع.',
    projectRegister: 'سجل المشاريع',
    projectName: 'اسم المشروع',
    projectCode: 'رمز المشروع',
    client: 'العميل',
    currency: 'العملة',
    created: 'تاريخ الإنشاء',
    actions: 'الإجراءات',
    boqTitle: 'جدول الكميات الأولي',
    boqHint: 'أدخل سعر الوحدة ومصدره لكل بند؛ تُحسب الإجماليات ولا تُفترض الأسعار تلقائيًا.',
    unit: 'الوحدة',
    rate: 'سعر الوحدة',
    amount: 'الإجمالي',
    addProject: 'إضافة مشروع',
    addMeasurement: 'حفظ القياس',
    cancel: 'إلغاء',
    close: 'إغلاق',
    projectRequired: 'اختر مشروعاً أولاً.',
    kind: 'نوع القياس',
    volume: 'حجم خرسانة',
    area: 'مساحة جدار',
    reinforcement: 'وزن حديد نظري',
    firstDimension: 'الطول (م)',
    secondDimension: 'العرض / الارتفاع (م)',
    thirdDimension: 'الارتفاع / السماكة (م)',
    diameter: 'قطر السيخ (مم)',
    deductions: 'الخصومات',
    waste: 'نسبة الهدر (%)',
    elementName: 'وصف العنصر',
    floor: 'الطابق / المنطقة',
    drawing: 'رقم المخطط / المراجعة',
    required: 'هذا الحقل مطلوب.',
    invalidCalculation: 'تعذر حساب الكمية. راجع الأبعاد والخصومات.',
    noNotifications: 'لا توجد إشعارات معلقة.',
    projectSelected: 'المشروع الحالي',
    localOnly: 'تُحفظ البيانات على هذا الجهاز فقط',
    backup: 'نسخ احتياطي',
    restore: 'استعادة',
    exportDone: 'تم تصدير نسخة احتياطية.',
    importDone: 'تمت استعادة النسخة الاحتياطية.',
    invalidBackup: 'ملف النسخة الاحتياطية غير صالح.',
    deleteProject: 'حذف المشروع',
    deleteMeasurement: 'حذف القياس',
    confirmProjectDelete: 'حذف هذا المشروع وجميع قياسات الحصر المرتبطة به؟',
    confirmMeasurementDelete: 'حذف هذا القياس؟',
    calculationTrace: 'خطوات الحساب',
    inputs: 'المدخلات',
    gross: 'الإجمالي قبل الخصم',
    net: 'الصافي',
    wasteValue: 'الهدر',
    theoreticalNotice: 'وزن نظري تقريبي حسب D² ÷ 162؛ راجع مواصفات المنتج المعتمد.',
    phaseNote: 'نسخة تشغيل تجريبية: الحصر والمراجعة والتسعير',
    projectCount: 'مشروع',
    records: 'سجل',
    filterEmpty: 'لا توجد نتائج مطابقة للبحث.',
    cloudWorkspace: 'مساحة عمل سحابية',
    signOut: 'تسجيل الخروج',
    cloudLoading: 'جارٍ تحميل مساحة العمل...',
    signInTitle: 'تسجيل الدخول إلى مساحة العمل',
    signInHint: 'بيانات المشاريع والكميات في هذه المساحة محفوظة سحابيًا.',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    signIn: 'تسجيل الدخول',
    signUp: 'إنشاء حساب',
    switchToSignUp: 'ليس لديك حساب؟ أنشئ حسابًا',
    switchToSignIn: 'لديك حساب؟ سجل الدخول',
    authRequired: 'أدخل بريدًا إلكترونيًا وكلمة مرور من 8 أحرف على الأقل.',
    emailConfirmation: 'تحقق من بريدك الإلكتروني لتأكيد الحساب، ثم سجل الدخول.',
    confirmCloudImport: 'سيتم استيراد النسخة كمسودة إلى مساحة سحابية فارغة فقط. هل تريد المتابعة؟',
    cloudImportRequiresEmpty: 'استيراد النسخة السحابية متاح فقط عندما لا تحتوي مساحة العمل على مشاريع.',
    importToCloud: 'استيراد إلى السحابة',
    cloudConfigError: 'إعدادات Supabase غير مكتملة. أضف متغيرات البيئة المطلوبة.',
    cloudSyncHint: 'تتم مزامنة البيانات مع مساحة العمل السحابية',
    review: 'مراجعة واعتماد',
    status: 'الحالة',
    draft: 'مسودة',
    inReview: 'بانتظار المراجعة',
    approved: 'معتمد',
    rejected: 'مرفوض',
    submitReview: 'إرسال للمراجعة',
    approve: 'اعتماد',
    reject: 'رفض',
    reviewHint: 'اعتماد الكميات المرسلة للمراجعة قبل استخدامها تجاريًا.',
    documents: 'المخططات والمستندات',
    documentTitle: 'عنوان المخطط',
    revision: 'الإصدار',
    uploadDocument: 'رفع إصدار',
    chooseFile: 'اختر ملف PDF أو صورة',
    downloadDocument: 'فتح الملف',
    superseded: 'مستبدل',
    currentRevision: 'حالي',
    noDocuments: 'لا توجد مستندات لهذا المشروع.',
    documentCloudOnly: 'رفع المستندات يتطلب تسجيل الدخول وربط مساحة العمل السحابية.',
    fileSize: 'الحجم',
    documentsHint: 'تُحفظ الملفات خاصةً، ويُسجل لكل إصدار بصمته وتاريخه.',
    saveRate: 'حفظ السعر',
    rateSource: 'مصدر السعر',
    rateRequired: 'أدخل سعر الوحدة ومصدره قبل الحفظ.',
    exportBoq: 'تصدير BOQ',
    pricedTotal: 'الإجمالي المسعّر',
    extractQuantities: 'اقتراح حصر بالذكاء الاصطناعي',
    extractionSuggestions: 'مقترحات الاستخراج',
    confidence: 'الثقة',
    page: 'الصفحة',
    addDraft: 'إضافة كمسودة',
    aiDraftNotice: 'هذه مقترحات آلية فقط؛ راجع أبعاد المخطط قبل إرسالها للاعتماد.',
    noCandidates: 'لم يُعثر على أبعاد واضحة قابلة للاقتراح.',
    alreadyAdded: 'أضيف إلى الحصر',
    extractionFailed: 'فشل الاستخراج',
  },
  en: {
    overview: 'Overview',
    projects: 'Projects',
    takeoff: 'Quantity takeoff',
    boq: 'BOQ',
    workspace: 'Local workspace',
    dashboard: 'Dashboard',
    search: 'Search quantities...',
    notifications: 'Notifications',
    language: 'العربية',
    theme: 'Toggle appearance',
    newProject: 'New project',
    newMeasurement: 'New measurement',
    activeProjects: 'Projects',
    calculations: 'Calculations',
    concrete: 'Concrete',
    measuredArea: 'Measured area',
    noProject: 'Create your first project',
    noProjectHint: 'Create a project or load two training examples with sample takeoff data.',
    start: 'Create first project',
    loadExamples: 'Load realistic examples',
    loadingExamples: 'Loading examples...',
    examplesLoaded: 'Loaded two training projects with six measurements. Data and drawing references are fictional; BOQ rates are intentionally blank.',
    exampleCleanupFailed: 'Some cloud example data could not be rolled back; refresh the workspace and check the projects.',
    quantityTitle: 'Quantity takeoff register',
    quantityHint: 'Each measurement retains its formula, inputs and source for review.',
    element: 'Element',
    location: 'Location / floor',
    source: 'Drawing reference',
    quantity: 'Final quantity',
    formula: 'Formula',
    date: 'Calculation date',
    emptyMeasures: 'No measurements yet',
    emptyMeasuresHint: 'Create an engineering measurement to see it here and in the project summary.',
    projectRegister: 'Project register',
    projectName: 'Project name',
    projectCode: 'Project code',
    client: 'Client',
    currency: 'Currency',
    created: 'Created',
    actions: 'Actions',
    boqTitle: 'Initial bill of quantities',
    boqHint: 'Enter each unit rate and its source; totals are calculated and prices are never fabricated.',
    unit: 'Unit',
    rate: 'Unit rate',
    amount: 'Amount',
    addProject: 'Add project',
    addMeasurement: 'Save measurement',
    cancel: 'Cancel',
    close: 'Close',
    projectRequired: 'Select a project first.',
    kind: 'Measurement type',
    volume: 'Concrete volume',
    area: 'Wall area',
    reinforcement: 'Theoretical rebar weight',
    firstDimension: 'Length (m)',
    secondDimension: 'Width / height (m)',
    thirdDimension: 'Height / thickness (m)',
    diameter: 'Bar diameter (mm)',
    deductions: 'Deductions',
    waste: 'Waste (%)',
    elementName: 'Element description',
    floor: 'Floor / zone',
    drawing: 'Drawing / revision',
    required: 'This field is required.',
    invalidCalculation: 'Unable to calculate quantity. Check dimensions and deductions.',
    noNotifications: 'No pending notifications.',
    projectSelected: 'Current project',
    localOnly: 'Data is stored on this device only',
    backup: 'Backup',
    restore: 'Restore',
    exportDone: 'Backup exported.',
    importDone: 'Backup restored.',
    invalidBackup: 'The backup file is invalid.',
    deleteProject: 'Delete project',
    deleteMeasurement: 'Delete measurement',
    confirmProjectDelete: 'Delete this project and all linked measurements?',
    confirmMeasurementDelete: 'Delete this measurement?',
    calculationTrace: 'Calculation steps',
    inputs: 'Inputs',
    gross: 'Gross quantity',
    net: 'Net quantity',
    wasteValue: 'Waste',
    theoreticalNotice: 'Approximate theoretical weight using D² ÷ 162; verify against the approved product specification.',
    phaseNote: 'Pilot release: takeoff, review, and pricing',
    projectCount: 'projects',
    records: 'records',
    filterEmpty: 'No matching results.',
    cloudWorkspace: 'Cloud workspace',
    signOut: 'Sign out',
    cloudLoading: 'Loading workspace...',
    signInTitle: 'Sign in to your workspace',
    signInHint: 'Project and quantity data in this workspace is stored in the cloud.',
    email: 'Email',
    password: 'Password',
    signIn: 'Sign in',
    signUp: 'Create account',
    switchToSignUp: 'New here? Create an account',
    switchToSignIn: 'Already registered? Sign in',
    authRequired: 'Enter a valid email and a password of at least 8 characters.',
    emailConfirmation: 'Check your email to confirm your account, then sign in.',
    cloudRestoreDisabled: 'Backup restore is available in local mode only. Export and keep your backup safe.',
    confirmCloudImport: 'This backup will be imported as drafts into an empty cloud workspace only. Continue?',
    cloudImportRequiresEmpty: 'Cloud backup import is only available when the workspace has no projects.',
    importToCloud: 'Import to cloud',
    cloudConfigError: 'Supabase configuration is incomplete. Add the required environment variables.',
    cloudSyncHint: 'Data is synchronized with the cloud workspace',
    review: 'Review & approval',
    status: 'Status',
    draft: 'Draft',
    inReview: 'Awaiting review',
    approved: 'Approved',
    rejected: 'Rejected',
    submitReview: 'Submit for review',
    approve: 'Approve',
    reject: 'Reject',
    reviewHint: 'Review submitted quantities before using them commercially.',
    documents: 'Drawings & documents',
    documentTitle: 'Drawing title',
    revision: 'Revision',
    uploadDocument: 'Upload revision',
    chooseFile: 'Choose a PDF or image',
    downloadDocument: 'Open file',
    superseded: 'Superseded',
    currentRevision: 'Current',
    noDocuments: 'No documents for this project.',
    documentCloudOnly: 'Document uploads require sign-in and a connected cloud workspace.',
    fileSize: 'Size',
    documentsHint: 'Files are private; each revision has a recorded checksum and timestamp.',
    saveRate: 'Save rate',
    rateSource: 'Rate source',
    rateRequired: 'Enter the unit rate and its source before saving.',
    exportBoq: 'Export BOQ',
    pricedTotal: 'Priced total',
    extractQuantities: 'AI quantity suggestions',
    extractionSuggestions: 'Extraction suggestions',
    confidence: 'Confidence',
    page: 'Page',
    addDraft: 'Add as draft',
    aiDraftNotice: 'These are machine-generated suggestions only; verify drawing dimensions before submitting for approval.',
    noCandidates: 'No clearly dimensioned quantities were found.',
    alreadyAdded: 'Added to takeoff',
    extractionFailed: 'Extraction failed',
  },
} satisfies Record<Language, Record<string, string>>

function readWorkspace(): Workspace {
  const saved = window.localStorage.getItem(storageKey)
  if (!saved) return { projects: [], quantities: [], boqItems: [] }

  try {
    return parseWorkspace(JSON.parse(saved))
  } catch {
    throw new Error('Saved workspace data is invalid. Export or clear the local browser storage to continue.')
  }
}

function formatNumber(value: number, language: Language) {
  return new Intl.NumberFormat(language === 'ar' ? 'ar-IQ' : 'en-US', {
    maximumFractionDigits: 3,
  }).format(roundQuantity(value))
}

function App() {
  const [workspace, setWorkspace] = useState<Workspace>(() =>
    supabaseClient ? { projects: [], quantities: [], boqItems: [] } : readWorkspace(),
  )
  const [activeProjectId, setActiveProjectId] = useState(() => workspace.projects[0]?.id ?? '')
  const [language, setLanguage] = useState<Language>('ar')
  const [section, setSection] = useState<Section>('overview')
  const [collapsed, setCollapsed] = useState(false)
  const [lightMode, setLightMode] = useState(false)
  const [projectDialog, setProjectDialog] = useState(false)
  const [measurementDialog, setMeasurementDialog] = useState(false)
  const [exampleLoading, setExampleLoading] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const documentRef = useRef<HTMLInputElement>(null)
  const [workspaceNotice, setWorkspaceNotice] = useState('')
  const [error, setError] = useState('')
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(!supabaseClient)
  const [loadedCloudUserId, setLoadedCloudUserId] = useState('')
  const [organizationId, setOrganizationId] = useState('')
  const [membershipRole, setMembershipRole] = useState('')
  const [cloudError, setCloudError] = useState('')
  const [documents, setDocuments] = useState<ProjectDocument[]>([])
  const [extractionJobs, setExtractionJobs] = useState<ExtractionJob[]>([])
  const [extractingDocumentIds, setExtractingDocumentIds] = useState<string[]>([])
  const [documentError, setDocumentError] = useState('')
  const [documentBusy, setDocumentBusy] = useState(false)
  const [documentForm, setDocumentForm] = useState({ title: '', revision: '' })
  const [boqRateDrafts, setBoqRateDrafts] = useState<Record<string, { rate: string; source: string }>>({})
  const [projectForm, setProjectForm] = useState({ name: '', code: '', client: '', currency: 'IQD' })
  const [measurementForm, setMeasurementForm] = useState({
    element: '',
    location: '',
    drawingReference: '',
    kind: 'volume' as MeasurementKind,
    first: '',
    second: '',
    third: '',
    deductions: '0',
    wastePercent: '0',
  })

  const t = copy[language]
  const sessionUserId = session?.user.id
  const cloudLoading = Boolean(supabaseClient && sessionUserId && loadedCloudUserId !== sessionUserId)
  const cloudContext =
    supabaseClient && session && organizationId
      ? { client: supabaseClient, userId: session.user.id, organizationId }
      : null
  const canReview = ['owner', 'admin', 'reviewer'].includes(membershipRole)
  const activeProject = workspace.projects.find((project) => project.id === activeProjectId)
  const projectQuantities = useMemo(
    () => workspace.quantities.filter((item) => item.projectId === activeProjectId),
    [workspace.quantities, activeProjectId],
  )
  const filteredQuantities = projectQuantities.filter((item) =>
    `${item.element} ${item.location} ${item.drawingReference}`.toLowerCase().includes(search.toLowerCase()),
  )
  const totals = projectQuantities.reduce(
    (result, item) => {
      if (item.kind === 'volume') result.concrete += item.result.final
      if (item.kind === 'area') result.area += item.result.final
      if (item.kind === 'reinforcement') result.steel += item.result.final
      return result
    },
    { concrete: 0, area: 0, steel: 0 },
  )
  const projectBoqTotal = projectQuantities.reduce((total, quantity) => {
    const item = workspace.boqItems.find((row) => row.quantityRecordId === quantity.id)
    return total + (item?.rate === null || item?.rate === undefined ? 0 : quantity.result.final * item.rate)
  }, 0)

  useEffect(() => {
    if (!supabaseClient) window.localStorage.setItem(storageKey, JSON.stringify(workspace))
  }, [workspace])

  useEffect(() => {
    if (!supabaseClient) return

    let active = true
    void supabaseClient.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setCloudError(sessionError.message)
      setSession(data.session)
      setAuthReady(true)
    })
    const { data } = supabaseClient.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setAuthReady(true)
      setCloudError('')
      if (!nextSession) {
        setWorkspace({ projects: [], quantities: [], boqItems: [] })
        setOrganizationId('')
        setMembershipRole('')
        setLoadedCloudUserId('')
      }
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabaseClient || !sessionUserId) return

    let active = true
    void getCloudWorkspace(supabaseClient, sessionUserId)
      .then(({ organizationId: nextOrganizationId, membershipRole: nextMembershipRole, workspace: nextWorkspace }) => {
        if (!active) return
        setOrganizationId(nextOrganizationId)
        setMembershipRole(nextMembershipRole)
        setWorkspace(nextWorkspace)
        setActiveProjectId((current) =>
          nextWorkspace.projects.some((project) => project.id === current)
            ? current
            : nextWorkspace.projects[0]?.id ?? '',
        )
      })
      .catch((loadError: unknown) => {
        if (active) setCloudError(loadError instanceof Error ? loadError.message : String(loadError))
      })
      .finally(() => {
        if (active) setLoadedCloudUserId(sessionUserId)
      })

    return () => {
      active = false
    }
  }, [sessionUserId])

  useEffect(() => {
    if (!supabaseClient || !activeProjectId || !sessionUserId) return

    let active = true
    void Promise.all([
      getCloudDocuments(supabaseClient, activeProjectId),
      getCloudExtractionJobs(supabaseClient, activeProjectId),
    ])
      .then(([nextDocuments, nextJobs]) => {
        if (active) {
          setDocuments(nextDocuments)
          setExtractionJobs(nextJobs)
          setDocumentError('')
        }
      })
      .catch((loadError: unknown) => {
        if (active) setDocumentError(loadError instanceof Error ? loadError.message : String(loadError))
      })
    return () => {
      active = false
    }
  }, [activeProjectId, sessionUserId])

  useEffect(() => {
    document.documentElement.dataset.theme = lightMode ? 'light' : 'dark'
  }, [lightMode])

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!projectForm.name.trim() || !projectForm.code.trim()) {
      setError(t.required)
      return
    }

    const project: Project = {
      ...projectForm,
      id: crypto.randomUUID(),
      name: projectForm.name.trim(),
      code: projectForm.code.trim(),
      client: projectForm.client.trim(),
      createdAt: new Date().toISOString(),
    }
    try {
      if (supabaseClient && !cloudContext) throw new Error('Cloud workspace is not ready.')
      const savedProject = cloudContext ? await createCloudProject(cloudContext, project) : project
      setWorkspace((current) => ({ ...current, projects: [savedProject, ...current.projects] }))
      setActiveProjectId(savedProject.id)
      setProjectForm({ name: '', code: '', client: '', currency: 'IQD' })
      setError('')
      setProjectDialog(false)
      setSection('overview')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : String(saveError))
    }
  }

  async function loadExamples() {
    setExampleLoading(true)
    const createdCloudProjects: Project[] = []
    try {
      if (supabaseClient && !cloudContext) throw new Error('Cloud workspace is not ready.')
      const example = createExampleWorkspace(language)
      const savedProjects: Project[] = []
      const savedQuantities: QuantityRecord[] = []

      if (cloudContext) {
        for (const project of example.projects) {
          const savedProject = await createCloudProject(cloudContext, project)
          createdCloudProjects.push(savedProject)
          savedProjects.push(savedProject)
          for (const quantity of example.quantities.filter((item) => item.projectId === project.id)) {
            savedQuantities.push(await createCloudQuantity(cloudContext, quantity))
          }
        }
      } else {
        savedProjects.push(...example.projects)
        savedQuantities.push(...example.quantities)
      }

      setWorkspace((current) => ({
        ...current,
        projects: [...savedProjects, ...current.projects],
        quantities: [...savedQuantities, ...current.quantities],
      }))
      setActiveProjectId(savedProjects[0].id)
      setSection('overview')
      setWorkspaceNotice(t.examplesLoaded)
    } catch (loadError) {
      let message = loadError instanceof Error ? loadError.message : String(loadError)
      const cleanupResults = cloudContext
        ? await Promise.allSettled(
            createdCloudProjects.map((project) => deleteCloudProject(cloudContext.client, project.id)),
          )
        : []
      if (cleanupResults.some((result) => result.status === 'rejected')) {
        message = `${message} ${t.exampleCleanupFailed}`
      }
      setWorkspaceNotice(message)
    } finally {
      setExampleLoading(false)
    }
  }

  async function createMeasurement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeProject) {
      setError(t.projectRequired)
      return
    }
    if (!measurementForm.element.trim() || !measurementForm.first || !measurementForm.second) {
      setError(t.required)
      return
    }

    try {
      const first = Number(measurementForm.first)
      const second = Number(measurementForm.second)
      const third = measurementForm.kind === 'volume' ? Number(measurementForm.third) : undefined
      if (measurementForm.kind === 'volume' && !measurementForm.third) {
        setError(t.required)
        return
      }
      const result = calculateQuantity({
        kind: measurementForm.kind,
        first,
        second,
        third,
        deductions: Number(measurementForm.deductions),
        wastePercent: Number(measurementForm.wastePercent),
      })
      const record: QuantityRecord = {
        id: crypto.randomUUID(),
        projectId: activeProject.id,
        element: measurementForm.element.trim(),
        location: measurementForm.location.trim(),
        drawingReference: measurementForm.drawingReference.trim(),
        kind: measurementForm.kind,
        parameters: [first, second, ...(third === undefined ? [] : [third])],
        result,
        createdAt: new Date().toISOString(),
        status: 'draft',
        reviewNote: '',
      }
      if (supabaseClient && !cloudContext) throw new Error('Cloud workspace is not ready.')
      const savedRecord = cloudContext ? await createCloudQuantity(cloudContext, record) : record
      setWorkspace((current) => ({ ...current, quantities: [savedRecord, ...current.quantities] }))
      setMeasurementForm({
        element: '',
        location: '',
        drawingReference: '',
        kind: 'volume',
        first: '',
        second: '',
        third: '',
        deductions: '0',
        wastePercent: '0',
      })
      setError('')
      setMeasurementDialog(false)
      setSection('takeoff')
    } catch (calculationError) {
      setError(calculationError instanceof Error ? calculationError.message : t.invalidCalculation)
    }
  }

  const navItems: { id: Section; label: string; icon: string }[] = [
    { id: 'overview', label: t.overview, icon: '◫' },
    { id: 'projects', label: t.projects, icon: '▦' },
    { id: 'takeoff', label: t.takeoff, icon: '⌗' },
    { id: 'boq', label: t.boq, icon: '▤' },
    ...(canReview ? [{ id: 'review' as const, label: t.review, icon: '✓' }] : []),
    { id: 'documents', label: t.documents, icon: '▧' },
  ]

  function openMeasurement() {
    if (!activeProject) {
      setProjectDialog(true)
      return
    }
    setError('')
    setMeasurementDialog(true)
  }

  function exportWorkspace() {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `mustafa-qs-backup-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setWorkspaceNotice(t.exportDone)
  }

  async function importWorkspace(file: File) {
    let restored: Workspace
    try {
      restored = parseWorkspace(JSON.parse(await file.text()))
    } catch {
      setWorkspaceNotice(t.invalidBackup)
      return
    }

    if (supabaseClient) {
      if (!cloudContext) {
        setWorkspaceNotice('Cloud workspace is not ready.')
        return
      }
      if (workspace.projects.length) {
        setWorkspaceNotice(t.cloudImportRequiresEmpty)
        return
      }
      if (!window.confirm(t.confirmCloudImport)) return
      try {
        await importCloudBackup(cloudContext.client, restored)
        const loaded = await getCloudWorkspace(cloudContext.client, cloudContext.userId)
        setOrganizationId(loaded.organizationId)
        setMembershipRole(loaded.membershipRole)
        setWorkspace(loaded.workspace)
        setActiveProjectId(loaded.workspace.projects[0]?.id ?? '')
        setWorkspaceNotice(t.importDone)
      } catch (importError) {
        setWorkspaceNotice(importError instanceof Error ? importError.message : String(importError))
      }
      return
    }

    setWorkspace(restored)
    setActiveProjectId(restored.projects[0]?.id ?? '')
    setWorkspaceNotice(t.importDone)
  }

  async function deleteProject(projectId: string) {
    if (!window.confirm(t.confirmProjectDelete)) return
    try {
      if (supabaseClient && !cloudContext) throw new Error('Cloud workspace is not ready.')
      if (cloudContext) await deleteCloudProject(cloudContext.client, projectId)
    } catch (deleteError) {
      setWorkspaceNotice(deleteError instanceof Error ? deleteError.message : String(deleteError))
      return
    }
    setWorkspace((current) => ({
      projects: current.projects.filter((project) => project.id !== projectId),
      quantities: current.quantities.filter((item) => item.projectId !== projectId),
      boqItems: current.boqItems.filter((item) => item.projectId !== projectId),
    }))
    setActiveProjectId((current) => current === projectId ? workspace.projects.find((project) => project.id !== projectId)?.id ?? '' : current)
  }

  async function deleteMeasurement(recordId: string) {
    if (!window.confirm(t.confirmMeasurementDelete)) return
    try {
      if (supabaseClient && !cloudContext) throw new Error('Cloud workspace is not ready.')
      if (cloudContext) await deleteCloudQuantity(cloudContext.client, recordId)
    } catch (deleteError) {
      setWorkspaceNotice(deleteError instanceof Error ? deleteError.message : String(deleteError))
      return
    }
    setWorkspace((current) => ({
      ...current,
      quantities: current.quantities.filter((item) => item.id !== recordId),
      boqItems: current.boqItems.filter((item) => item.quantityRecordId !== recordId),
    }))
  }

  async function submitQuantityForReview(recordId: string) {
    try {
      if (supabaseClient && !cloudContext) throw new Error('Cloud workspace is not ready.')
      const current = workspace.quantities.find((item) => item.id === recordId)
      if (!current) throw new Error('Quantity record not found.')
      const updated = cloudContext
        ? await submitCloudQuantityForReview(cloudContext.client, recordId)
        : { ...current, status: 'in_review' as const }
      setWorkspace((currentWorkspace) => ({
        ...currentWorkspace,
        quantities: currentWorkspace.quantities.map((item) => item.id === recordId ? updated : item),
      }))
    } catch (reviewError) {
      setWorkspaceNotice(reviewError instanceof Error ? reviewError.message : String(reviewError))
    }
  }

  async function decideQuantityReview(recordId: string, decision: 'approved' | 'rejected') {
    if (!cloudContext) return
    try {
      const updated = await reviewCloudQuantity(cloudContext.client, recordId, decision)
      setWorkspace((current) => ({
        ...current,
        quantities: current.quantities.map((item) => item.id === recordId ? updated : item),
      }))
    } catch (reviewError) {
      setWorkspaceNotice(reviewError instanceof Error ? reviewError.message : String(reviewError))
    }
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const file = documentRef.current?.files?.[0]
    if (!supabaseClient || !session || !activeProject || !file) {
      setDocumentError(t.documentCloudOnly)
      return
    }

    setDocumentBusy(true)
    setDocumentError('')
    try {
      const saved = await uploadCloudDocument(
        supabaseClient,
        activeProject.id,
        file,
        documentForm.title,
        documentForm.revision,
      )
      setDocuments((current) => [saved, ...current.map((item) =>
        item.title === saved.title ? { ...item, status: 'superseded' as const } : item,
      )])
      setDocumentForm({ title: '', revision: '' })
      if (documentRef.current) documentRef.current.value = ''
    } catch (uploadError) {
      setDocumentError(uploadError instanceof Error ? uploadError.message : String(uploadError))
    } finally {
      setDocumentBusy(false)
    }
  }

  async function openDocument(item: ProjectDocument) {
    if (!supabaseClient) return
    try {
      const url = await getCloudDocumentUrl(supabaseClient, item.storagePath)
      window.location.assign(url)
    } catch (openError) {
      setDocumentError(openError instanceof Error ? openError.message : String(openError))
    }
  }

  async function extractDocument(item: ProjectDocument) {
    if (!supabaseClient) return
    setExtractingDocumentIds((current) => [...new Set([...current, item.id])])
    setDocumentError('')
    try {
      const job = await requestCloudExtraction(supabaseClient, item.id)
      setExtractionJobs((current) => [job, ...current.filter((saved) => saved.id !== job.id)])
    } catch (extractError) {
      setDocumentError(extractError instanceof Error ? extractError.message : String(extractError))
      try {
        const latestJobs = await getCloudExtractionJobs(supabaseClient, item.projectId)
        setExtractionJobs(latestJobs)
      } catch (loadError) {
        setDocumentError(
          `${extractError instanceof Error ? extractError.message : String(extractError)}; ${
            loadError instanceof Error ? loadError.message : String(loadError)
          }`,
        )
      }
    } finally {
      setExtractingDocumentIds((current) => current.filter((id) => id !== item.id))
    }
  }

  async function addExtractionDraft(job: ExtractionJob, candidate: ExtractionCandidate, index: number) {
    if (!activeProject || !cloudContext) return
    if (workspace.quantities.some((item) =>
      item.extractionJobId === job.id && item.extractionCandidateIndex === index,
    )) {
      setWorkspaceNotice(language === 'ar' ? 'أُضيف هذا المقترح مسبقًا.' : 'This suggestion was already added.')
      return
    }
    try {
      const result = calculateQuantity({
        kind: candidate.kind,
        first: candidate.parameters[0],
        second: candidate.parameters[1],
        third: candidate.kind === 'volume' ? candidate.parameters[2] : undefined,
        deductions: candidate.deductions,
        wastePercent: candidate.wastePercent,
      })
      const record: QuantityRecord = {
        id: crypto.randomUUID(),
        projectId: activeProject.id,
        documentId: job.documentId,
        extractionJobId: job.id,
        extractionCandidateIndex: index,
        element: candidate.element,
        location: candidate.location,
        drawingReference: candidate.drawingReference || `Page ${candidate.sourcePage}`,
        kind: candidate.kind,
        parameters: candidate.parameters,
        result,
        createdAt: new Date().toISOString(),
        status: 'draft',
        reviewNote: '',
      }
      const saved = await createCloudQuantity(cloudContext, record)
      setWorkspace((current) => ({ ...current, quantities: [saved, ...current.quantities] }))
      setWorkspaceNotice(t.aiDraftNotice)
    } catch (saveError) {
      setWorkspaceNotice(saveError instanceof Error ? saveError.message : String(saveError))
    }
  }

  async function saveBoqRate(recordId: string) {
    const quantity = projectQuantities.find((item) => item.id === recordId)
    const draft = boqRateDrafts[recordId]
    if (!quantity || !activeProject || !draft || !draft.rate.trim() || !draft.source.trim()) {
      setWorkspaceNotice(t.rateRequired)
      return
    }

    const rate = Number(draft.rate)
    if (!Number.isFinite(rate) || rate < 0) {
      setWorkspaceNotice(t.rateRequired)
      return
    }
    try {
      if (supabaseClient && !cloudContext) throw new Error('Cloud workspace is not ready.')
      const current = workspace.boqItems.find((item) => item.quantityRecordId === quantity.id)
      const savedItem = cloudContext
        ? await saveCloudBoqRate(cloudContext, quantity, activeProject.currency, rate, draft.source)
        : {
            id: current?.id ?? crypto.randomUUID(),
            projectId: quantity.projectId,
            quantityRecordId: quantity.id,
            code: current?.code ?? '',
            description: quantity.element,
            unit: quantity.result.unit,
            quantity: quantity.result.final,
            rate,
            currency: activeProject.currency,
            rateSource: draft.source.trim(),
            rateEffectiveAt: new Date().toISOString().slice(0, 10),
            status: 'draft' as const,
            createdAt: current?.createdAt ?? new Date().toISOString(),
          }
      setWorkspace((currentWorkspace) => ({
        ...currentWorkspace,
        boqItems: [
          savedItem,
          ...currentWorkspace.boqItems.filter((item) => item.quantityRecordId !== quantity.id),
        ],
      }))
      setWorkspaceNotice(t.saveRate)
    } catch (saveError) {
      setWorkspaceNotice(saveError instanceof Error ? saveError.message : String(saveError))
    }
  }

  function exportBoq() {
    const rows = filteredQuantities.map((quantity, index) => {
      const item = workspace.boqItems.find((row) => row.quantityRecordId === quantity.id)
      return [
        String(index + 1),
        quantity.element,
        quantity.drawingReference,
        String(quantity.result.final),
        quantity.result.unit,
        item?.rate === null || item?.rate === undefined ? '' : String(item.rate),
        item ? String(quantity.result.final * (item.rate ?? 0)) : '',
        activeProject?.currency ?? '',
        item?.rateSource ?? '',
        item?.rateEffectiveAt ?? '',
      ]
    })
    const escapeCsv = (value: string) => `"${value.replaceAll('"', '""')}"`
    const content = [
      [t.element, t.source, t.quantity, t.unit, t.rate, t.amount, t.currency, t.rateSource, t.date],
      ...rows.map(([index, element, drawing, quantity, unit, rate, amount, currency, source, effectiveAt]) => [
        `${index}. ${element}`,
        drawing,
        quantity,
        unit,
        rate,
        amount,
        currency,
        effectiveAt ? `${source} (${effectiveAt})` : source,
        '',
      ]),
    ].map((row) => row.map(escapeCsv).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `boq-${(activeProject?.code ?? 'project').replace(/[^a-zA-Z0-9_-]/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  if (supabaseConfigError) {
    return <AuthPanel language={language} configError={supabaseConfigError} />
  }
  if (supabaseClient && (!authReady || cloudLoading)) {
    return <div className="auth-shell" dir={language === 'ar' ? 'rtl' : 'ltr'}><p role="status">{t.cloudLoading}</p></div>
  }
  if (supabaseClient && !session) {
    return <AuthPanel language={language} client={supabaseClient} />
  }
  if (cloudError) {
    return (
      <div className="auth-shell" dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <section className="auth-panel panel">
          <div className="eyebrow">MUSTAFA QS</div>
          <h1>{t.cloudWorkspace}</h1>
          <p className="form-error" role="alert">{cloudError}</p>
          <button className="button button-secondary" onClick={() => void supabaseClient?.auth.signOut()}>{t.signOut}</button>
        </section>
      </div>
    )
  }

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">M<span>+</span></div>
          {!collapsed && <div className="brand-copy"><strong>MUSTAFA<span> QS</span></strong><small>ENGINEERING INTELLIGENCE</small></div>}
        </div>
        <div className="workspace-label">{!collapsed && <span>{supabaseClient ? t.cloudWorkspace : t.workspace}</span>}<span className="status-dot" /></div>
        <nav className="main-nav" aria-label={t.dashboard}>
          {!collapsed && <p className="nav-caption">{t.dashboard}</p>}
          {navItems.map((item) => (
            <button key={item.id} className={`nav-item ${section === item.id ? 'selected' : ''}`} onClick={() => setSection(item.id)} title={collapsed ? item.label : undefined}>
              <span className="nav-icon">{item.icon}</span>
              {!collapsed && <span>{item.label}</span>}
              {!collapsed && item.id === 'takeoff' && <span className="nav-count">{projectQuantities.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {!collapsed && <div className="phase-card"><span className="phase-indicator" />{t.phaseNote}</div>}
          <button className="collapse-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <span>{collapsed ? '⇤' : '⇥'}</span>{!collapsed && <span>{language === 'ar' ? 'طي القائمة' : 'Collapse menu'}</span>}
          </button>
          {!collapsed && <div className="user-card"><div className="avatar">MN</div><div><strong>{session?.user.email ?? 'Mustafa Nasser Halim'}</strong><small>{language === 'ar' ? 'مسّاح كميات' : 'Quantity Surveyor'}</small></div>{session && <button className="more sign-out-button" onClick={() => void supabaseClient?.auth.signOut()}>{t.signOut}</button>}</div>}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>{t.workspace}</span><b>/</b><strong>{activeProject?.name ?? t.dashboard}</strong></div>
          <div className="top-actions">
            <label className="global-search">
              <span>⌕</span>
              <input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.search} aria-label={t.search} />
              <kbd>⌘ K</kbd>
            </label>
            <div className="project-switcher">
              <span className="switcher-label">{t.projectSelected}</span>
              <select aria-label={t.projectSelected} value={activeProjectId} onChange={(event) => setActiveProjectId(event.target.value)}>
                <option value="">{language === 'ar' ? 'اختر مشروعاً' : 'Select a project'}</option>
                {workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </div>
            <button className="icon-button notification-button" aria-label={t.notifications} onClick={() => setNotificationsOpen((value) => !value)}>♧<span className="notification-dot" /></button>
            <button className="language-button" onClick={() => setLanguage((value) => value === 'ar' ? 'en' : 'ar')}>{t.language}</button>
            <button className="icon-button theme-button" aria-label={t.theme} onClick={() => setLightMode((value) => !value)}>{lightMode ? '☾' : '☼'}</button>
            {notificationsOpen && <div className="notification-popover"><strong>{t.notifications}</strong><p>{t.noNotifications}</p></div>}
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" />{activeProject?.code ?? 'MUSTAFA AI QUANTITY SURVEYOR'}</div>
              <h1>{section === 'overview' ? t.dashboard : section === 'projects' ? t.projectRegister : section === 'takeoff' ? t.quantityTitle : section === 'review' ? t.review : section === 'documents' ? t.documents : t.boqTitle}</h1>
              <p>{section === 'overview' ? t.phaseNote : section === 'takeoff' ? t.quantityHint : section === 'boq' ? t.boqHint : section === 'review' ? t.reviewHint : section === 'documents' ? t.documentsHint : t.workspace}</p>
            </div>
            <div className="heading-actions">
              <button className="button button-secondary" onClick={exportWorkspace}><span>⇩</span>{t.backup}</button>
              <button className="button button-secondary" onClick={() => importRef.current?.click()}><span>⇧</span>{supabaseClient ? t.importToCloud : t.restore}</button>
              <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void importWorkspace(file)
                event.target.value = ''
              }} />
              <button className="button button-secondary" onClick={() => { setError(''); setProjectDialog(true) }}><span>＋</span>{t.newProject}</button>
              <button className="button button-primary" onClick={openMeasurement}><span>＋</span>{t.newMeasurement}</button>
            </div>
          </div>

          {workspaceNotice && <div className="workspace-notice" role="status">{workspaceNotice}<button onClick={() => setWorkspaceNotice('')} aria-label="Close">×</button></div>}

          {!activeProject && section !== 'projects' ? (
            <section className="empty-project panel">
              <div className="empty-illustration"><span>⌂</span><i /><b /></div>
              <div className="eyebrow">{language === 'ar' ? 'مساحة عمل جديدة' : 'NEW WORKSPACE'}</div>
              <h2>{t.noProject}</h2>
              <p>{t.noProjectHint}</p>
              <div className="empty-project-actions">
                <button className="button button-primary" onClick={() => setProjectDialog(true)}>{t.start}<span>↗</span></button>
                <button className="button button-secondary" disabled={exampleLoading} onClick={() => void loadExamples()}>
                  {exampleLoading ? t.loadingExamples : t.loadExamples}
                </button>
              </div>
            </section>
          ) : section === 'overview' ? (
            <>
              <section className="metric-grid">
                <MetricCard label={t.activeProjects} value={formatNumber(workspace.projects.length, language)} icon="▦" accent="blue" detail={`${workspace.projects.length} ${t.projectCount}`} />
                <MetricCard label={t.calculations} value={formatNumber(projectQuantities.length, language)} icon="⌗" accent="orange" detail={`${projectQuantities.length} ${t.records}`} />
                <MetricCard label={t.concrete} value={formatNumber(totals.concrete, language)} unit="m³" icon="◈" accent="teal" detail={language === 'ar' ? 'إجمالي الحجم المحسوب' : 'Calculated volume'} />
                <MetricCard label={t.measuredArea} value={formatNumber(totals.area, language)} unit="m²" icon="▧" accent="purple" detail={`${formatNumber(totals.steel, language)} kg · ${language === 'ar' ? 'حديد نظري' : 'theoretical steel'}`} />
              </section>

              <section className="overview-grid">
                <div className="panel recent-panel">
                  <div className="panel-heading"><div><h2>{t.quantityTitle}</h2><p>{activeProject?.name ?? t.emptyMeasures}</p></div><button className="text-button" onClick={() => setSection('takeoff')}>{language === 'ar' ? 'عرض السجل' : 'View register'} <span>↗</span></button></div>
                  {projectQuantities.length ? <QuantityTable rows={filteredQuantities.slice(0, 5)} language={language} t={t} empty={!filteredQuantities.length} onDelete={deleteMeasurement} onSubmitReview={submitQuantityForReview} /> : <InlineEmpty message={t.emptyMeasuresHint} />}
                </div>
                <div className="panel project-panel">
                  <div className="panel-heading"><div><h2>{language === 'ar' ? 'ملخص المشروع' : 'Project snapshot'}</h2><p>{language === 'ar' ? 'البيانات الحالية' : 'Current workspace data'}</p></div><span className="panel-icon">⌂</span></div>
                  <div className="project-summary">
                    <SummaryRow label={t.projectName} value={activeProject?.name ?? '—'} />
                    <SummaryRow label={t.projectCode} value={activeProject?.code ?? '—'} />
                    <SummaryRow label={t.client} value={activeProject?.client || '—'} />
                    <SummaryRow label={t.currency} value={activeProject?.currency ?? '—'} />
                  </div>
                  <div className="local-note"><span>◉</span><div><strong>{supabaseClient ? t.cloudWorkspace : t.localOnly}</strong><small>{supabaseClient ? t.cloudSyncHint : (language === 'ar' ? 'لا تتم مزامنة هذه البيانات مع خادم' : 'No server synchronization is configured')}</small></div></div>
                </div>
              </section>
              <p className="integrity-note"><span>ⓘ</span>{language === 'ar' ? 'محرك حديد التسليح يعرض الوزن النظري فقط، ويجب مطابقته مع مواصفات المنتج المعتمد.' : t.theoreticalNotice}</p>
            </>
          ) : section === 'projects' ? (
            <section className="panel table-panel">
              <div className="panel-heading"><div><h2>{t.projectRegister}</h2><p>{workspace.projects.length} {t.projectCount}</p></div><button className="button button-primary button-small" onClick={() => setProjectDialog(true)}>＋ {t.addProject}</button></div>
              {workspace.projects.length ? (
                <div className="table-scroll"><table><thead><tr><th>{t.projectName}</th><th>{t.projectCode}</th><th>{t.client}</th><th>{t.currency}</th><th>{t.created}</th><th>{t.actions}</th></tr></thead><tbody>
                  {workspace.projects.map((project) => <tr key={project.id} className={project.id === activeProjectId ? 'active-row' : ''}><td><button className="project-name-link" onClick={() => { setActiveProjectId(project.id); setSection('overview') }}>{project.name}</button></td><td><span className="code-pill">{project.code}</span></td><td>{project.client || '—'}</td><td>{project.currency}</td><td>{new Date(project.createdAt).toLocaleDateString(language === 'ar' ? 'ar-IQ' : 'en-US')}</td><td><button className="select-link" onClick={() => setActiveProjectId(project.id)}>{project.id === activeProjectId ? (language === 'ar' ? 'محدد' : 'Selected') : (language === 'ar' ? 'تحديد' : 'Select')}</button>{' '}<button className="danger-link" onClick={() => deleteProject(project.id)}>{t.deleteProject}</button></td></tr>)}
                </tbody></table></div>
              ) : <InlineEmpty message={t.noProjectHint} />}
            </section>
          ) : !activeProject ? (
            <section className="empty-project panel"><h2>{t.noProject}</h2><p>{t.noProjectHint}</p><button className="button button-primary" onClick={() => setProjectDialog(true)}>{t.start}</button></section>
          ) : section === 'takeoff' ? (
            <section className="panel table-panel">
              <div className="panel-heading"><div><h2>{t.quantityTitle}</h2><p>{projectQuantities.length} {t.records} · {activeProject.name}</p></div><button className="button button-primary button-small" onClick={openMeasurement}>＋ {t.addMeasurement}</button></div>
              {projectQuantities.length ? <QuantityTable rows={filteredQuantities} language={language} t={t} empty={!filteredQuantities.length} onDelete={deleteMeasurement} onSubmitReview={submitQuantityForReview} /> : <InlineEmpty message={t.emptyMeasuresHint} />}
            </section>
          ) : section === 'review' ? (
            <section className="panel table-panel">
              <div className="panel-heading"><div><h2>{t.review}</h2><p>{t.reviewHint}</p></div></div>
              {projectQuantities.some((item) => item.status === 'in_review')
                ? <QuantityTable
                    rows={projectQuantities.filter((item) => item.status === 'in_review')}
                    language={language}
                    t={t}
                    empty={false}
                    onDelete={deleteMeasurement}
                    onReview={canReview ? decideQuantityReview : undefined}
                  />
                : <InlineEmpty message={t.noNotifications} />}
            </section>
          ) : section === 'documents' ? (
            <section className="panel table-panel">
              <div className="panel-heading"><div><h2>{t.documents}</h2><p>{activeProject?.name ?? t.workspace}</p></div></div>
              {supabaseClient && activeProject ? (
                <>
                  <form className="document-upload form-grid" onSubmit={(event) => void uploadDocument(event)}>
                    <FormField label={t.documentTitle} required><input required maxLength={240} value={documentForm.title} onChange={(event) => setDocumentForm((current) => ({ ...current, title: event.target.value }))} /></FormField>
                    <FormField label={t.revision} required><input required maxLength={80} value={documentForm.revision} onChange={(event) => setDocumentForm((current) => ({ ...current, revision: event.target.value }))} /></FormField>
                    <FormField label={t.chooseFile} required wide><input ref={documentRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" required /></FormField>
                    {documentError && <p className="form-error" role="alert">{documentError}</p>}
                    <div className="form-actions"><button type="submit" className="button button-primary" disabled={documentBusy}>{documentBusy ? t.cloudLoading : t.uploadDocument}</button></div>
                  </form>
                  {documents.some((item) => item.projectId === activeProject.id) ? <div className="table-scroll"><table><thead><tr><th>{t.documentTitle}</th><th>{t.revision}</th><th>{t.fileSize}</th><th>{t.status}</th><th>{t.date}</th><th>{t.actions}</th></tr></thead><tbody>
                    {documents.filter((item) => item.projectId === activeProject.id).map((item) => {
                      const latestJob = extractionJobs.find((job) => job.documentId === item.id)
                      const extracting = extractingDocumentIds.includes(item.id)
                      return <tr key={item.id}>
                        <td><strong className="table-strong">{item.title}</strong><small className="table-sub">{item.fileName}</small></td>
                        <td>{item.revision}</td>
                        <td>{formatNumber(item.fileSize / 1024, language)} KB</td>
                        <td><span className={`review-status ${item.status === 'current' ? 'status-approved' : 'status-rejected'}`}>{item.status === 'current' ? t.currentRevision : t.superseded}</span></td>
                        <td>{new Date(item.createdAt).toLocaleDateString(language === 'ar' ? 'ar-IQ' : 'en-US')}</td>
                        <td className="quantity-actions">
                          <button className="select-link" onClick={() => void openDocument(item)}>{t.downloadDocument}</button>
                          {item.status === 'current' && <button className="select-link" disabled={extracting} onClick={() => void extractDocument(item)}>{extracting ? t.cloudLoading : t.extractQuantities}</button>}
                          {latestJob && <small className={`review-status ${latestJob.status === 'failed' ? 'status-rejected' : 'status-in_review'}`}>{latestJob.status === 'failed' ? t.extractionFailed : latestJob.status === 'needs_review' ? t.inReview : latestJob.status}</small>}
                          {latestJob?.errorMessage && <small className="table-sub">{latestJob.errorMessage}</small>}
                        </td>
                      </tr>
                    })}
                  </tbody></table></div> : <InlineEmpty message={documentError || t.noDocuments} />}
                  {extractionJobs.filter((job) =>
                    job.status === 'needs_review' &&
                    documents.some((item) => item.projectId === activeProject.id && item.id === job.documentId),
                  ).map((job) => (
                    <section className="extraction-results" key={job.id}>
                      <div className="panel-heading"><div><h2>{t.extractionSuggestions}</h2><p>{t.aiDraftNotice}</p></div></div>
                      {job.candidates.length ? job.candidates.map((candidate, index) => {
                        const existing = workspace.quantities.some((item) =>
                          item.extractionJobId === job.id && item.extractionCandidateIndex === index,
                        )
                        const result = calculateQuantity({
                          kind: candidate.kind,
                          first: candidate.parameters[0],
                          second: candidate.parameters[1],
                          third: candidate.kind === 'volume' ? candidate.parameters[2] : undefined,
                          deductions: candidate.deductions,
                          wastePercent: candidate.wastePercent,
                        })
                        return <article className="extraction-candidate" key={`${job.id}-${index}`}>
                          <div><strong>{candidate.element}</strong><span>{candidate.kind} · {candidate.location || '—'} · {t.page} {candidate.sourcePage}</span></div>
                          <p>{candidate.evidence}</p>
                          <div className="extraction-candidate-footer">
                            <span>{formatNumber(result.final, language)} {result.unit}</span>
                            <span>{t.confidence}: {formatNumber(candidate.confidence * 100, language)}%</span>
                            <button className="button button-primary button-small" disabled={existing} onClick={() => void addExtractionDraft(job, candidate, index)}>{existing ? t.alreadyAdded : t.addDraft}</button>
                          </div>
                        </article>
                      }) : <InlineEmpty message={t.noCandidates} />}
                    </section>
                  ))}
                </>
              ) : <InlineEmpty message={t.documentCloudOnly} />}
            </section>
          ) : (
            <section className="panel table-panel">
              <div className="panel-heading"><div><h2>{t.boqTitle}</h2><p>{t.boqHint}</p><small className="boq-total">{t.pricedTotal}: {formatNumber(projectBoqTotal, language)} {activeProject.currency}</small></div><div className="boq-heading-actions"><span className="draft-badge">{language === 'ar' ? 'مسودة' : 'DRAFT'}</span><button className="button button-secondary button-small" onClick={exportBoq}>{t.exportBoq}</button></div></div>
              {projectQuantities.length ? <div className="table-scroll"><table><thead><tr><th>#</th><th>{t.element}</th><th>{t.source}</th><th>{t.quantity}</th><th>{t.unit}</th><th>{t.rate}</th><th>{t.amount}</th></tr></thead><tbody>
                {filteredQuantities.map((item, index) => {
                  const saved = workspace.boqItems.find((boqItem) => boqItem.quantityRecordId === item.id)
                  const draft = boqRateDrafts[item.id]
                  const rateValue = draft?.rate ?? (saved?.rate === null || saved?.rate === undefined ? '' : String(saved.rate))
                  const sourceValue = draft?.source ?? saved?.rateSource ?? ''
                  const numericRate = rateValue === '' ? null : Number(rateValue)
                  const amount = numericRate !== null && Number.isFinite(numericRate) ? item.result.final * numericRate : null
                  const readOnly = saved?.status === 'approved' || saved?.status === 'in_review'
                  return <tr key={item.id}>
                    <td>{String(index + 1).padStart(2, '0')}</td>
                    <td><strong className="table-strong">{item.element}</strong></td>
                    <td>{item.drawingReference || '—'}</td>
                    <td className="number-cell">{formatNumber(item.result.final, language)}</td>
                    <td><span className="unit-pill">{item.result.unit}</span></td>
                    <td><div className="boq-input-stack">
                      <input className="boq-cell-input" type="number" min="0" step="any" aria-label={`${t.rate}: ${item.element}`} disabled={readOnly} value={rateValue} onChange={(event) => setBoqRateDrafts((current) => ({ ...current, [item.id]: { rate: event.target.value, source: sourceValue } }))} />
                      <input className="boq-cell-input" aria-label={`${t.rateSource}: ${item.element}`} placeholder={t.rateSource} disabled={readOnly} value={sourceValue} onChange={(event) => setBoqRateDrafts((current) => ({ ...current, [item.id]: { rate: rateValue, source: event.target.value } }))} />
                      {!readOnly && <button className="select-link" onClick={() => void saveBoqRate(item.id)}>{t.saveRate}</button>}
                    </div></td>
                    <td className="number-cell">{amount === null ? '—' : `${formatNumber(amount, language)} ${activeProject.currency}`}</td>
                  </tr>
                })}
              </tbody></table></div> : <InlineEmpty message={t.emptyMeasuresHint} />}
            </section>
          )}
          <footer className="page-footer"><span>© 2026 MUSTAFA AI QUANTITY SURVEYOR</span><span>{supabaseClient ? t.cloudWorkspace : t.localOnly} · v0.2.0</span></footer>
        </div>
      </main>

      {projectDialog && <Modal title={t.newProject} onClose={() => setProjectDialog(false)}>
        <form className="form-grid" onSubmit={createProject}>
          <FormField label={t.projectName} required><input autoFocus value={projectForm.name} onChange={(event) => setProjectForm({ ...projectForm, name: event.target.value })} /></FormField>
          <FormField label={t.projectCode} required><input value={projectForm.code} onChange={(event) => setProjectForm({ ...projectForm, code: event.target.value })} /></FormField>
          <FormField label={t.client}><input value={projectForm.client} onChange={(event) => setProjectForm({ ...projectForm, client: event.target.value })} /></FormField>
          <FormField label={t.currency}><select value={projectForm.currency} onChange={(event) => setProjectForm({ ...projectForm, currency: event.target.value })}><option>IQD</option><option>USD</option><option>EUR</option></select></FormField>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => setProjectDialog(false)}>{t.cancel}</button><button type="submit" className="button button-primary">{t.addProject}<span>↗</span></button></div>
        </form>
      </Modal>}

      {measurementDialog && <Modal title={t.newMeasurement} onClose={() => setMeasurementDialog(false)}>
        <form className="form-grid" onSubmit={createMeasurement}>
          <FormField label={t.kind} wide><select value={measurementForm.kind} onChange={(event) => setMeasurementForm({ ...measurementForm, kind: event.target.value as MeasurementKind })}><option value="volume">{t.volume}</option><option value="area">{t.area}</option><option value="reinforcement">{t.reinforcement}</option></select></FormField>
          <FormField label={t.elementName} required wide><input autoFocus value={measurementForm.element} onChange={(event) => setMeasurementForm({ ...measurementForm, element: event.target.value })} /></FormField>
          <FormField label={t.firstDimension} required><input type="number" min="0" step="any" value={measurementForm.first} onChange={(event) => setMeasurementForm({ ...measurementForm, first: event.target.value })} /></FormField>
          <FormField label={measurementForm.kind === 'reinforcement' ? t.diameter : t.secondDimension} required><input type="number" min="0" step="any" value={measurementForm.second} onChange={(event) => setMeasurementForm({ ...measurementForm, second: event.target.value })} /></FormField>
          {measurementForm.kind === 'volume' && <FormField label={t.thirdDimension} required><input type="number" min="0" step="any" value={measurementForm.third} onChange={(event) => setMeasurementForm({ ...measurementForm, third: event.target.value })} /></FormField>}
          {measurementForm.kind !== 'reinforcement' && <FormField label={t.deductions}><input type="number" min="0" step="any" value={measurementForm.deductions} onChange={(event) => setMeasurementForm({ ...measurementForm, deductions: event.target.value })} /></FormField>}
          <FormField label={t.waste}><input type="number" min="0" max="100" step="any" value={measurementForm.wastePercent} onChange={(event) => setMeasurementForm({ ...measurementForm, wastePercent: event.target.value })} /></FormField>
          <FormField label={t.floor}><input value={measurementForm.location} onChange={(event) => setMeasurementForm({ ...measurementForm, location: event.target.value })} /></FormField>
          <FormField label={t.drawing} wide><input value={measurementForm.drawingReference} onChange={(event) => setMeasurementForm({ ...measurementForm, drawingReference: event.target.value })} /></FormField>
          {measurementForm.kind === 'reinforcement' && <p className="theory-warning">{t.theoreticalNotice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => setMeasurementDialog(false)}>{t.cancel}</button><button type="submit" className="button button-primary">{t.addMeasurement}<span>↗</span></button></div>
        </form>
      </Modal>}
    </div>
  )
}

function MetricCard({ label, value, unit, icon, accent, detail }: { label: string; value: string; unit?: string; icon: string; accent: string; detail: string }) {
  return <article className="metric-card panel"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${accent}`}>{icon}</span></div><div className="metric-value">{value}{unit && <small>{unit}</small>}</div><div className="metric-detail">{detail}</div><div className={`metric-baseline ${accent}`} /></article>
}

function QuantityTable({
  rows,
  language,
  t,
  empty,
  onDelete,
  onSubmitReview,
  onReview,
}: {
  rows: QuantityRecord[]
  language: Language
  t: (typeof copy)[Language]
  empty: boolean
  onDelete: (recordId: string) => void | Promise<void>
  onSubmitReview?: (recordId: string) => void | Promise<void>
  onReview?: (recordId: string, decision: 'approved' | 'rejected') => void | Promise<void>
}) {
  if (empty) return <InlineEmpty message={t.filterEmpty} />
  const statusLabels = {
    draft: t.draft,
    in_review: t.inReview,
    approved: t.approved,
    rejected: t.rejected,
  }
  return <div className="table-scroll"><table><thead><tr><th>{t.element}</th><th>{t.location}</th><th>{t.quantity}</th><th>{t.formula}</th><th>{t.status}</th><th>{t.date}</th><th>{t.actions}</th></tr></thead><tbody>
    {rows.map((item) => <tr key={item.id}><td><strong className="table-strong">{item.element}</strong><small className="table-sub">{item.drawingReference || (language === 'ar' ? 'بدون مرجع مخطط' : 'No drawing reference')}</small><details className="calculation-details"><summary>{t.calculationTrace}</summary><div><span>{t.inputs}: {item.parameters.join(' × ')}</span>{item.result.steps.map((step) => <span key={step}>{step}</span>)}</div></details></td><td>{item.location || '—'}</td><td className="number-cell">{formatNumber(item.result.final, language)} <span className="unit-pill">{item.result.unit}</span></td><td className="formula-cell">{item.result.formula}</td><td><span className={`review-status status-${item.status ?? 'draft'}`}>{statusLabels[item.status ?? 'draft']}</span>{item.reviewNote && <small className="table-sub">{item.reviewNote}</small>}</td><td>{new Date(item.createdAt).toLocaleDateString(language === 'ar' ? 'ar-IQ' : 'en-US')}</td><td className="quantity-actions">
      {item.status === 'in_review' && onReview && <><button className="select-link" onClick={() => void onReview(item.id, 'approved')}>{t.approve}</button>{' '}<button className="danger-link" onClick={() => void onReview(item.id, 'rejected')}>{t.reject}</button></>}
      {(item.status === undefined || item.status === 'draft' || item.status === 'rejected') && onSubmitReview && <button className="select-link" onClick={() => void onSubmitReview(item.id)}>{t.submitReview}</button>}
      {item.status !== 'approved' && <button className="danger-link" onClick={() => void onDelete(item.id)}>{t.deleteMeasurement}</button>}
    </td></tr>)}
  </tbody></table></div>
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return <div className="summary-row"><span>{label}</span><strong>{value}</strong></div>
}

function InlineEmpty({ message }: { message: string }) {
  return <div className="inline-empty"><span className="empty-table-icon">⌗</span><p>{message}</p></div>
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal panel" role="dialog" aria-modal="true" aria-label={title}><div className="modal-heading"><div><div className="eyebrow">MUSTAFA QS</div><h2>{title}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}>×</button></div>{children}</section></div>
}

function FormField({ label, required, wide, children }: { label: string; required?: boolean; wide?: boolean; children: ReactNode }) {
  return <label className={`form-field ${wide ? 'wide' : ''}`}><span>{label}{required && <i> *</i>}</span>{children}</label>
}

function AuthPanel({
  language,
  client,
  configError,
}: {
  language: Language
  client?: NonNullable<typeof supabaseClient>
  configError?: string
}) {
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(configError ?? '')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const t = copy[language]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!client || !email.includes('@') || password.length < 8) {
      setError(t.authRequired)
      return
    }

    setBusy(true)
    try {
      if (isSignUp) {
        const { data, error: signUpError } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin + window.location.pathname },
        })
        if (signUpError) throw signUpError
        if (!data.session) setNotice(t.emailConfirmation)
      } else {
        const { error: signInError } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (signInError) throw signInError
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : String(authError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-shell" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <section className="auth-panel panel">
        <div className="brand-mark">M<span>+</span></div>
        <div className="eyebrow">MUSTAFA QS</div>
        <h1>{t.signInTitle}</h1>
        <p>{t.signInHint}</p>
        {client && !configError && (
          <form className="form-grid auth-form" onSubmit={(event) => void submit(event)}>
            <FormField label={t.email} required wide><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></FormField>
            <FormField label={t.password} required wide><input type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></FormField>
            {error && <p className="form-error" role="alert">{error}</p>}
            {notice && <p className="auth-notice" role="status">{notice}</p>}
            <button type="submit" className="button button-primary auth-submit" disabled={busy}>{busy ? t.cloudLoading : isSignUp ? t.signUp : t.signIn}</button>
            <button type="button" className="text-button auth-switch" onClick={() => { setIsSignUp((value) => !value); setError(''); setNotice('') }}>
              {isSignUp ? t.switchToSignIn : t.switchToSignUp}
            </button>
          </form>
        )}
        {configError && <p className="form-error" role="alert">{t.cloudConfigError} {configError}</p>}
      </section>
    </div>
  )
}

export default App
