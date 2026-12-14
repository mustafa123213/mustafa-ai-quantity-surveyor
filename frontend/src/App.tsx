import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { calculateQuantity, roundQuantity, type MeasurementKind } from './domain/quantity'
import { parseWorkspace, type Project, type QuantityRecord, type Workspace } from './domain/workspace'
import './App.css'

type Language = 'ar' | 'en'
type Section = 'overview' | 'projects' | 'takeoff' | 'boq'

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
    noProjectHint: 'أضف بيانات المشروع قبل إدخال قياسات مرتبطة به.',
    start: 'إنشاء أول مشروع',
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
    boqHint: 'سجل القياسات المحفوظة كعناصر قابلة للمراجعة. الأسعار غير مدخلة بعد.',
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
    phaseNote: 'نسخة تأسيسية: إدارة المشاريع ومحرك الحصر الأساسي',
    projectCount: 'مشروع',
    records: 'سجل',
    filterEmpty: 'لا توجد نتائج مطابقة للبحث.',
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
    noProjectHint: 'Add project details before entering linked measurements.',
    start: 'Create first project',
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
    boqHint: 'Saved measurements appear as reviewable items. Rates are not entered yet.',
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
    phaseNote: 'Foundation release: project management and core takeoff engine',
    projectCount: 'projects',
    records: 'records',
    filterEmpty: 'No matching results.',
  },
} satisfies Record<Language, Record<string, string>>

function readWorkspace(): Workspace {
  const saved = window.localStorage.getItem(storageKey)
  if (!saved) return { projects: [], quantities: [] }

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
  const [workspace, setWorkspace] = useState<Workspace>(readWorkspace)
  const [activeProjectId, setActiveProjectId] = useState(() => workspace.projects[0]?.id ?? '')
  const [language, setLanguage] = useState<Language>('ar')
  const [section, setSection] = useState<Section>('overview')
  const [collapsed, setCollapsed] = useState(false)
  const [lightMode, setLightMode] = useState(false)
  const [projectDialog, setProjectDialog] = useState(false)
  const [measurementDialog, setMeasurementDialog] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const [workspaceNotice, setWorkspaceNotice] = useState('')
  const [error, setError] = useState('')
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

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(workspace))
  }, [workspace])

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

  function createProject(event: FormEvent<HTMLFormElement>) {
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
    setWorkspace((current) => ({ ...current, projects: [project, ...current.projects] }))
    setActiveProjectId(project.id)
    setProjectForm({ name: '', code: '', client: '', currency: 'IQD' })
    setError('')
    setProjectDialog(false)
    setSection('overview')
  }

  function createMeasurement(event: FormEvent<HTMLFormElement>) {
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
      }
      setWorkspace((current) => ({ ...current, quantities: [record, ...current.quantities] }))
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
    try {
      const restored = parseWorkspace(JSON.parse(await file.text()))
      setWorkspace(restored)
      setActiveProjectId(restored.projects[0]?.id ?? '')
      setWorkspaceNotice(t.importDone)
    } catch {
      setWorkspaceNotice(t.invalidBackup)
    }
  }

  function deleteProject(projectId: string) {
    if (!window.confirm(t.confirmProjectDelete)) return
    setWorkspace((current) => ({
      projects: current.projects.filter((project) => project.id !== projectId),
      quantities: current.quantities.filter((item) => item.projectId !== projectId),
    }))
    setActiveProjectId((current) => current === projectId ? workspace.projects.find((project) => project.id !== projectId)?.id ?? '' : current)
  }

  function deleteMeasurement(recordId: string) {
    if (!window.confirm(t.confirmMeasurementDelete)) return
    setWorkspace((current) => ({
      ...current,
      quantities: current.quantities.filter((item) => item.id !== recordId),
    }))
  }

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">M<span>+</span></div>
          {!collapsed && <div className="brand-copy"><strong>MUSTAFA<span> QS</span></strong><small>ENGINEERING INTELLIGENCE</small></div>}
        </div>
        <div className="workspace-label">{!collapsed && <span>{t.workspace}</span>}<span className="status-dot" /></div>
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
          {!collapsed && <div className="user-card"><div className="avatar">MN</div><div><strong>Mustafa Nasser Halim</strong><small>{language === 'ar' ? 'مسّاح كميات' : 'Quantity Surveyor'}</small></div><span className="more">···</span></div>}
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
              <h1>{section === 'overview' ? t.dashboard : section === 'projects' ? t.projectRegister : section === 'takeoff' ? t.quantityTitle : t.boqTitle}</h1>
              <p>{section === 'overview' ? t.phaseNote : section === 'takeoff' ? t.quantityHint : section === 'boq' ? t.boqHint : t.workspace}</p>
            </div>
            <div className="heading-actions">
              <button className="button button-secondary" onClick={exportWorkspace}><span>⇩</span>{t.backup}</button>
              <button className="button button-secondary" onClick={() => importRef.current?.click()}><span>⇧</span>{t.restore}</button>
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
              <button className="button button-primary" onClick={() => setProjectDialog(true)}>{t.start}<span>↗</span></button>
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
                  {projectQuantities.length ? <QuantityTable rows={filteredQuantities.slice(0, 5)} language={language} t={t} empty={!filteredQuantities.length} onDelete={deleteMeasurement} /> : <InlineEmpty message={t.emptyMeasuresHint} />}
                </div>
                <div className="panel project-panel">
                  <div className="panel-heading"><div><h2>{language === 'ar' ? 'ملخص المشروع' : 'Project snapshot'}</h2><p>{language === 'ar' ? 'البيانات الحالية' : 'Current workspace data'}</p></div><span className="panel-icon">⌂</span></div>
                  <div className="project-summary">
                    <SummaryRow label={t.projectName} value={activeProject?.name ?? '—'} />
                    <SummaryRow label={t.projectCode} value={activeProject?.code ?? '—'} />
                    <SummaryRow label={t.client} value={activeProject?.client || '—'} />
                    <SummaryRow label={t.currency} value={activeProject?.currency ?? '—'} />
                  </div>
                  <div className="local-note"><span>◉</span><div><strong>{t.localOnly}</strong><small>{language === 'ar' ? 'لا تتم مزامنة هذه البيانات مع خادم' : 'No server synchronization is configured'}</small></div></div>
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
              {projectQuantities.length ? <QuantityTable rows={filteredQuantities} language={language} t={t} empty={!filteredQuantities.length} onDelete={deleteMeasurement} /> : <InlineEmpty message={t.emptyMeasuresHint} />}
            </section>
          ) : (
            <section className="panel table-panel">
              <div className="panel-heading"><div><h2>{t.boqTitle}</h2><p>{t.boqHint}</p></div><span className="draft-badge">{language === 'ar' ? 'مسودة' : 'DRAFT'}</span></div>
              {projectQuantities.length ? <div className="table-scroll"><table><thead><tr><th>#</th><th>{t.element}</th><th>{t.source}</th><th>{t.quantity}</th><th>{t.unit}</th><th>{t.rate}</th><th>{t.amount}</th></tr></thead><tbody>
                {filteredQuantities.map((item, index) => <tr key={item.id}><td>{String(index + 1).padStart(2, '0')}</td><td><strong className="table-strong">{item.element}</strong></td><td>{item.drawingReference || '—'}</td><td className="number-cell">{formatNumber(item.result.final, language)}</td><td><span className="unit-pill">{item.result.unit}</span></td><td>—</td><td>—</td></tr>)}
              </tbody></table></div> : <InlineEmpty message={t.emptyMeasuresHint} />}
            </section>
          )}
          <footer className="page-footer"><span>© 2026 MUSTAFA AI QUANTITY SURVEYOR</span><span>{t.localOnly} · v0.1.0</span></footer>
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

function QuantityTable({ rows, language, t, empty, onDelete }: { rows: QuantityRecord[]; language: Language; t: (typeof copy)[Language]; empty: boolean; onDelete: (recordId: string) => void }) {
  if (empty) return <InlineEmpty message={t.filterEmpty} />
  return <div className="table-scroll"><table><thead><tr><th>{t.element}</th><th>{t.location}</th><th>{t.quantity}</th><th>{t.formula}</th><th>{t.date}</th><th>{t.actions}</th></tr></thead><tbody>
    {rows.map((item) => <tr key={item.id}><td><strong className="table-strong">{item.element}</strong><small className="table-sub">{item.drawingReference || (language === 'ar' ? 'بدون مرجع مخطط' : 'No drawing reference')}</small><details className="calculation-details"><summary>{t.calculationTrace}</summary><div><span>{t.inputs}: {item.parameters.join(' × ')}</span>{item.result.steps.map((step) => <span key={step}>{step}</span>)}</div></details></td><td>{item.location || '—'}</td><td className="number-cell">{formatNumber(item.result.final, language)} <span className="unit-pill">{item.result.unit}</span></td><td className="formula-cell">{item.result.formula}</td><td>{new Date(item.createdAt).toLocaleDateString(language === 'ar' ? 'ar-IQ' : 'en-US')}</td><td><button className="danger-link" onClick={() => onDelete(item.id)}>{t.deleteMeasurement}</button></td></tr>)}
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

export default App
