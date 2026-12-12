import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  BookOpen,
  BookType,
  Building2,
  CheckCircle2,
  Code2,
  Coins,
  Copy,
  Download,
  ExternalLink,
  FormInput,
  GitBranch,
  GraduationCap,
  HeartHandshake,
  Layers,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react'
import { SchoolBrandMark } from '@/components/Avatars'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { SCHOOL_MODULES, getDefaultEnabledModules, type ModuleId } from '@/data/moduleRegistry'
import {
  ALL_PAYMENT_METHODS,
  ATOMIC_CAPABILITIES,
  CLASS_LEVEL_PRESETS,
  CURRENCY_CONFIGS,
  DEFAULT_ROLES_MATRIX,
  INSTITUTION_BLUEPRINTS,
  THEME_MODES,
  THEME_PRESETS,
  getSessionOptions,
  type CurrencyCode,
  type CustomFieldDefinition,
  type RadiusStyle,
  type SessionType,
} from '@/data/schoolPresets'
import { loadAiPreferences, saveAiPreferences, type AiPreferences } from '@/lib/aiPreferences'
import { getDefaultErpTaxonomy } from '@/lib/erpTaxonomy'
import { DEFAULT_UGANDA_PAYROLL_RULES } from '@/lib/payrollEngine'
import { DEFAULT_STAFF_ATTENDANCE_POLICY } from '@/lib/staffAttendanceEngine'
import {
  GRADING_PLUGINS,
  type AssessmentComponentSchema,
  type GradeScaleBand,
  type GradingPluginId,
} from '@/lib/gradingEngine'
import {
  normalizePromotionPolicy,
  type PromotionPolicy,
} from '@/lib/promotionEngine'
import {
  STUDENT_ID_PRESETS,
  STUDENT_ID_TOKENS,
  getDefaultPoliciesForInstitution,
  previewStudentId,
  type EnrollmentCadence,
  type EnrollmentMode,
  type FeeClearanceRule,
  type IdSequenceReset,
} from '@/lib/studentLifecycle'
import { cn } from '@/lib/utils'
import { empBridge } from '@/services/empBridge'
import type { AiAgentCode, AiBalanceView, AiUsageEntryView } from '@/services/ipc'

export type SettingsTabId =
  | 'branding'
  | 'terminology'
  | 'academic'
  | 'fields'
  | 'finance'
  | 'modules'
  | 'embed'
  | 'roles'
  | 'ai'
  | 'security'

export const SETTINGS_SECTION_TITLES: Record<SettingsTabId, string> = {
  branding: 'Branding & Theme Settings',
  terminology: 'Terminology Settings',
  academic: 'Academic, Grading & ID Policy',
  fields: 'Custom Fields Settings',
  finance: 'Currency & Finance Settings',
  modules: 'School Modules Settings',
  embed: 'Multi-School & Embed Settings',
  roles: 'Users & Roles Settings',
  ai: 'elshad.ai Settings',
  security: 'Account & Security Settings',
}

interface SettingsModuleProps {
  initialTab?: SettingsTabId
  singleSection?: SettingsTabId
  onToggleModule: (id: ModuleId) => void
  onApplyPreset: (preset: 'all' | 'core' | 'reset') => void
  onNotice: (message: string) => void
}

const CATEGORIES = ['Core Academic', 'Operations', 'Finance & HR', 'Insights'] as const

export function SettingsModule({
  initialTab = 'branding',
  singleSection,
  onToggleModule,
  onApplyPreset,
  onNotice,
}: SettingsModuleProps) {
  const {
    school,
    terms,
    gradingPlugin,
    tenants,
    themeMode,
    setThemeMode,
    switchSchool,
    updateSchool,
    applyBlueprint,
    addSchool,
    importSchoolConfig,
    isEmbedMode,
    setEmbedMode,
    formatCurrency,
    sessionOptions,
  } = useSchoolConfig()

  const [tab, setTab] = useState<SettingsTabId>(singleSection ?? initialTab)
  const { confirm, confirmDialogProps } = useConfirmDialog()
  const [classLevelsText, setClassLevelsText] = useState(school.classLevels.join(', '))
  const [customPeriodsText, setCustomPeriodsText] = useState(
    school.enrollmentPolicy.customPeriods.join(', ')
  )
  const [enrollmentTypesText, setEnrollmentTypesText] = useState(
    school.enrollmentPolicy.enrollmentTypes.join(', ')
  )
  const [departmentsText, setDepartmentsText] = useState(
    school.erpTaxonomy.departments.join(', ')
  )
  const [streamsText, setStreamsText] = useState(school.erpTaxonomy.streams.join(', '))
  const [studentStatusesText, setStudentStatusesText] = useState(
    school.erpTaxonomy.studentStatuses.join(', ')
  )
  const [enrollmentStatusesText, setEnrollmentStatusesText] = useState(
    school.erpTaxonomy.enrollmentStatuses.join(', ')
  )
  const [promotionOutcomesText, setPromotionOutcomesText] = useState(
    school.erpTaxonomy.promotionOutcomes.join(', ')
  )
  const [behaviourCatText, setBehaviourCatText] = useState(
    school.erpTaxonomy.behaviourCategories.join(', ')
  )
  const [newYearLabel, setNewYearLabel] = useState('')
  const [newPeriodYearId, setNewPeriodYearId] = useState(
    school.erpTaxonomy.academicYears[0]?.id ?? ''
  )
  const [newPeriodLabel, setNewPeriodLabel] = useState('')
  const [bandsDraft, setBandsDraft] = useState<GradeScaleBand[]>(
    school.customGradeBands ?? gradingPlugin.bands
  )

  // Draft Composable Gradebook Schema (must sum to 100 before saving)
  const [schemaDraft, setSchemaDraft] = useState<AssessmentComponentSchema[]>(
    school.assessmentSchema
  )
  const [newStageName, setNewStageName] = useState('')

  // Custom Fields Builder state
  const [cfLabel, setCfLabel] = useState('')
  const [cfEntity, setCfEntity] = useState<'student' | 'applicant'>('student')
  const [cfType, setCfType] = useState<'text' | 'select' | 'date'>('text')
  const [cfOptions, setCfOptions] = useState('')
  const [cfRequired, setCfRequired] = useState(false)

  // Custom Role input
  const [newRoleName, setNewRoleName] = useState('')

  // New School Modal state
  const [newSchoolOpen, setNewSchoolOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newShortCode, setNewShortCode] = useState('')
  const [newCurrency, setNewCurrency] = useState<CurrencyCode>('USD')
  const [newThemeIdx, setNewThemeIdx] = useState(0)

  // Import JSON Modal
  const [importOpen, setImportOpen] = useState(false)
  const [importJsonText, setImportJsonText] = useState('')
  const [importError, setImportError] = useState('')

  // Password form
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwError, setPwError] = useState('')

  // AI Assistant preferences & credit state
  const [aiPrefs, setAiPrefs] = useState<AiPreferences>(() =>
    loadAiPreferences(school.id, school.editionScope)
  )
  const [aiBalance, setAiBalance] = useState<AiBalanceView | null>(null)
  const [aiUsage, setAiUsage] = useState<AiUsageEntryView[]>([])
  const [aiLoading, setAiLoading] = useState(false)

  const loadAiConfigState = async () => {
    setAiLoading(true)
    try {
      const res = await empBridge.getAiState()
      setAiBalance(res.balance)
      setAiUsage(res.usage)
    } finally {
      setAiLoading(false)
    }
  }

  useEffect(() => {
    setAiPrefs(loadAiPreferences(school.id, school.editionScope))
  }, [school.id, school.editionScope])

  useEffect(() => {
    if (tab === 'ai') {
      void loadAiConfigState()
    }
  }, [tab])

  const updateAiPrefs = (patch: Partial<AiPreferences>) => {
    const next = { ...aiPrefs, ...patch }
    setAiPrefs(next)
    saveAiPreferences(school.id, next)
    onNotice('elshad.ai settings saved.')
  }

  useEffect(() => {
    setTab(singleSection ?? initialTab)
  }, [singleSection, initialTab])

  useEffect(() => {
    setClassLevelsText(school.classLevels.join(', '))
    setSchemaDraft(school.assessmentSchema)
    setCustomPeriodsText(school.enrollmentPolicy.customPeriods.join(', '))
    setEnrollmentTypesText(school.enrollmentPolicy.enrollmentTypes.join(', '))
    setDepartmentsText(school.erpTaxonomy.departments.join(', '))
    setStreamsText(school.erpTaxonomy.streams.join(', '))
    setStudentStatusesText(school.erpTaxonomy.studentStatuses.join(', '))
    setEnrollmentStatusesText(school.erpTaxonomy.enrollmentStatuses.join(', '))
    setPromotionOutcomesText(school.erpTaxonomy.promotionOutcomes.join(', '))
    setBehaviourCatText(school.erpTaxonomy.behaviourCategories.join(', '))
    setNewPeriodYearId(school.erpTaxonomy.academicYears[0]?.id ?? '')
    setBandsDraft(school.customGradeBands ?? gradingPlugin.bands)
  }, [
    school.id,
    school.classLevels,
    school.assessmentSchema,
    school.enrollmentPolicy.customPeriods,
    school.enrollmentPolicy.enrollmentTypes,
    school.erpTaxonomy,
    school.customGradeBands,
    gradingPlugin.bands,
  ])

  const enabledCount = SCHOOL_MODULES.filter((m) => school.enabledModules[m.id]).length
  const schemaSum = schemaDraft.reduce((s, c) => s + (Number(c.maxMarks) || 0), 0)

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://portal.school.edu'
  const directSchoolUrl = `${origin}/?school=${school.id}`
  const embedUrl = `${origin}/?school=${school.id}&embed=true`
  const iframeCode = `<iframe src="${embedUrl}" title="${school.schoolName} Portal" width="100%" height="820" style="border:0;border-radius:12px;"></iframe>`

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text)
    onNotice(`Copied ${label} to clipboard.`)
  }

  const handleSaveClassLevels = () => {
    const parsed = classLevelsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (parsed.length === 0) return
    updateSchool({ classLevels: parsed })
    onNotice(`Updated ${terms.cohortPlural.toLowerCase()} levels for ${school.schoolName}.`)
  }

  const handleSaveSchema = () => {
    if (schemaSum !== 100) return
    const caTotal = schemaDraft.filter((c) => !c.isExam).reduce((s, c) => s + c.maxMarks, 0)
    updateSchool({ assessmentSchema: schemaDraft, caWeight: caTotal })
    onNotice(`Saved gradebook schema (CA ${caTotal}% / Exam ${100 - caTotal}%).`)
  }

  const handleAddStage = (e: FormEvent) => {
    e.preventDefault()
    const clean = newStageName.trim()
    if (!clean || school.admissionStages.includes(clean)) return
    const approvedIdx = school.admissionStages.indexOf('Approved')
    const nextStages = [...school.admissionStages]
    if (approvedIdx >= 0) {
      nextStages.splice(approvedIdx, 0, clean)
    } else {
      nextStages.push(clean)
    }
    updateSchool({ admissionStages: nextStages })
    setNewStageName('')
    onNotice(`Added admission workflow stage "${clean}".`)
  }

  const handleAddCustomField = (e: FormEvent) => {
    e.preventDefault()
    if (!cfLabel.trim()) return
    const newField: CustomFieldDefinition = {
      id: `cf-${Date.now().toString().slice(-5)}`,
      label: cfLabel.trim(),
      entity: cfEntity,
      fieldType: cfType,
      options:
        cfType === 'select'
          ? cfOptions
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined,
      required: cfRequired,
    }
    updateSchool({ customFields: [...school.customFields, newField] })
    setCfLabel('')
    setCfOptions('')
    setCfRequired(false)
    onNotice(`Added custom field "${newField.label}".`)
  }

  const badgeInputRef = useRef<HTMLInputElement | null>(null)
  const stampInputRef = useRef<HTMLInputElement | null>(null)

  const handleImageFileSelect = (
    e: ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 4 * 1024 * 1024) {
      onNotice('Image file is too large. Please choose an image under 4 MB.')
      return
    }
    try {
      const reader = new FileReader()
      reader.onerror = () => {
        onNotice('Could not read the selected image file. Please try another PNG or JPG.')
      }
      reader.onload = () => {
        try {
          const raw = typeof reader.result === 'string' ? reader.result : ''
          if (!raw) return
          if (file.type === 'image/svg+xml' || raw.length < 180_000) {
            onLoaded(raw)
            return
          }
          const img = new Image()
          img.onerror = () => onLoaded(raw)
          img.onload = () => {
            try {
              const maxDim = 512
              const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
              const w = Math.max(1, Math.round((img.width || maxDim) * scale))
              const h = Math.max(1, Math.round((img.height || maxDim) * scale))
              const canvas = document.createElement('canvas')
              canvas.width = w
              canvas.height = h
              const ctx = canvas.getContext('2d')
              if (!ctx) {
                onLoaded(raw)
                return
              }
              ctx.drawImage(img, 0, 0, w, h)
              onLoaded(canvas.toDataURL('image/png'))
            } catch {
              onLoaded(raw)
            }
          }
          img.src = raw
        } catch {
          onNotice('Failed to process image.')
        }
      }
      reader.readAsDataURL(file)
    } catch {
      onNotice('Unable to open the selected image file.')
    }
  }

  const handleAddRole = (e: FormEvent) => {
    e.preventDefault()
    const clean = newRoleName.trim()
    if (!clean || school.roleNames.includes(clean)) return
    updateSchool({ roleNames: [...school.roleNames, clean] })
    setNewRoleName('')
    onNotice(`Added institutional role "${clean}".`)
  }

  const handleCreateSchool = (e: FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    const slug = newName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    const code = (newShortCode.trim() || newName.slice(0, 3)).toUpperCase()
    const palette = THEME_PRESETS[newThemeIdx] ?? THEME_PRESETS[0]
    const bp = INSTITUTION_BLUEPRINTS[0]!

    addSchool({
      id: `${slug || 'school'}-${tenants.length + 1}`,
      institutionType: bp.id,
      editionScope: bp.editionScope,
      activeLevelFilter: bp.editionScope === 'institution_suite' ? 'all' : bp.editionScope,
      schoolName: newName.trim(),
      shortCode: code,
      motto: 'Excellence & Character',
      adminName: 'School Administrator',
      adminRole: 'Principal',
      logoUrl: '',
      accentColor: palette.accentColor,
      ctaColor: palette.ctaColor,
      radiusStyle: 'balanced',
      currencyCode: newCurrency,
      paymentMethods: ['Mobile Money', 'Bank Transfer', 'Cash'],
      sessionType: bp.sessionType,
      currentSession: '2025 - Term 2',
      classLevels: bp.classLevels,
      caWeight: 30,
      passMark: bp.passMark,
      terminology: { ...bp.terminology },
      gradingPluginId: bp.gradingPluginId,
      assessmentSchema: bp.assessmentSchema.map((c) => ({ ...c })),
      customFields: [...bp.customFields],
      admissionStages: [...bp.admissionStages],
      roleNames: [...bp.roleNames],
      enabledModules: getDefaultEnabledModules(),
      rolesMatrix: { ...DEFAULT_ROLES_MATRIX },
      ...getDefaultPoliciesForInstitution(bp.id),
      erpTaxonomy: getDefaultErpTaxonomy(bp.id, bp.sessionType),
    })

    setNewName('')
    setNewShortCode('')
    setNewSchoolOpen(false)
    onNotice(`Created and switched to ${newName.trim()}.`)
  }

  const handleExportSchoolJson = () => {
    const blob = new Blob([JSON.stringify(school, null, 2)], {
      type: 'application/json;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${school.id}-config.json`
    link.click()
    URL.revokeObjectURL(url)
    onNotice(`Exported configuration for ${school.schoolName}.`)
  }

  const handleImportJsonSubmit = (e: FormEvent) => {
    e.preventDefault()
    const res = importSchoolConfig(importJsonText)
    if (!res.ok) {
      setImportError(res.error ?? 'Failed to import configuration.')
      return
    }
    setImportError('')
    setImportJsonText('')
    setImportOpen(false)
    onNotice('Imported school configuration successfully.')
  }

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (newPw.length < 8) {
      setPwError('New password must be at least 8 characters.')
      return
    }
    if (newPw !== confirmPw) {
      setPwError('New password and confirmation do not match.')
      return
    }
    setPwError('')
    setCurrentPw('')
    setNewPw('')
    setConfirmPw('')
    onNotice(`Updated password for ${school.adminName} (${school.adminRole}).`)
  }

  return (
    <div className="space-y-5">
      {!singleSection && (
        <>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
                Institution Configuration & ERP Studio
              </h1>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                Configuring <strong>{school.schoolName}</strong> · {gradingPlugin.name} ·{' '}
                {enabledCount}/{SCHOOL_MODULES.length} modules · {school.currencyCode}
              </p>
            </div>

            <Button type="button" size="sm" variant="primary" onClick={() => setNewSchoolOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Register New Institution
            </Button>
          </div>

          {/* 1-Click Institution Archetype Blueprints */}
          <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-ink)]">
                  <Layers className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  Institution Edition &amp; Blueprint
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                  Adapts terminology, grading scale, workflows, and enabled modules in one click.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
              {INSTITUTION_BLUEPRINTS.map((bp) => {
                const active = school.institutionType === bp.id
                const features = bp.tagline
                  .split('·')
                  .map((s) => s.trim())
                  .filter(Boolean)
                const Icon =
                  bp.id === 'early-childhood'
                    ? HeartHandshake
                    : bp.id === 'primary-school'
                      ? BookOpen
                      : bp.id === 'secondary-school'
                        ? Building2
                        : bp.id === 'university-college'
                          ? GraduationCap
                          : bp.id === 'tvet-vocational'
                            ? SlidersHorizontal
                            : Layers
                return (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => {
                      if (school.institutionType === bp.id) {
                        onNotice(`"${bp.name}" blueprint is already active.`)
                        return
                      }
                      confirm({
                        title: `Apply "${bp.name}" blueprint?`,
                        description:
                          'This updates terminology, class levels, grading plugin, and assessment schema for this school.',
                        tone: 'warning',
                        confirmLabel: 'Apply Blueprint',
                        onConfirm: () => {
                          applyBlueprint(bp.id)
                          onNotice(`Applied "${bp.name}" blueprint to ${school.schoolName}.`)
                        },
                      })
                    }}
                    className={cn(
                      'group flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border p-4 text-left transition-all',
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/50 ring-1 ring-[var(--color-accent)]/30 shadow-xs'
                        : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] hover:border-[var(--color-accent)]/40 hover:bg-[var(--color-surface)] hover:shadow-xs'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div
                          className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)]',
                            active
                              ? 'bg-[var(--color-accent)] text-white'
                              : 'bg-[var(--color-surface)] text-[var(--color-accent)] border border-[var(--color-border-subtle)]'
                          )}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-xs font-bold leading-snug text-[var(--color-ink)]">
                            {bp.name}
                          </p>
                          <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--color-muted)]">
                            {bp.id.replace('-', ' ')}
                          </p>
                        </div>
                      </div>
                      {active && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" />
                          Active
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {features.map((feat) => (
                        <span
                          key={feat}
                          className={cn(
                            'rounded-[var(--radius-sm)] px-2 py-0.5 text-[10px] font-medium',
                            active
                              ? 'bg-[var(--color-surface)] text-[var(--color-ink)]'
                              : 'bg-[var(--color-surface-muted)] text-[var(--color-body)]'
                          )}
                        >
                          {feat}
                        </span>
                      ))}
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        </>
      )}

      <Tabs value={singleSection ?? tab} onValueChange={(v) => setTab(v as SettingsTabId)}>
        {!singleSection && (
          <TabsList aria-label="Settings sections">
            <TabsTrigger value="branding">Branding</TabsTrigger>
            <TabsTrigger value="terminology">Terminology</TabsTrigger>
            <TabsTrigger value="academic">Academic & Grading</TabsTrigger>
            <TabsTrigger value="fields">Custom Fields</TabsTrigger>
            <TabsTrigger value="finance">Currency</TabsTrigger>
            <TabsTrigger value="modules">Modules ({enabledCount})</TabsTrigger>
            <TabsTrigger value="roles">Roles</TabsTrigger>
            <TabsTrigger value="embed">Multi-School & Embed</TabsTrigger>
            <TabsTrigger value="ai">elshad.ai</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>
        )}

        {/* 1. Branding & Theme */}
        <TabsContent value="branding" className="mt-4">
          <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-12">
            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 @3xl:col-span-7">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                <Building2 className="h-4 w-4 text-[var(--color-accent)]" />
                Institution Identity
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">Institution Name</label>
                  <input
                    value={school.schoolName}
                    onChange={(e) => updateSchool({ schoolName: e.target.value })}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">ID Prefix</label>
                  <input
                    maxLength={4}
                    value={school.shortCode}
                    onChange={(e) => updateSchool({ shortCode: e.target.value.toUpperCase() })}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Motto / Tagline</label>
                <input
                  value={school.motto}
                  onChange={(e) => updateSchool({ motto: e.target.value })}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Administrator Name</label>
                  <input
                    value={school.adminName}
                    onChange={(e) => updateSchool({ adminName: e.target.value })}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Administrator Title</label>
                  <input
                    value={school.adminRole}
                    onChange={(e) => updateSchool({ adminRole: e.target.value })}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium">
                  Official School Badge / Logo
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={badgeInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageFileSelect(e, (dataUrl) => {
                        updateSchool({ logoUrl: dataUrl })
                        onNotice(`Updated official badge/logo for ${school.schoolName}.`)
                      })
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => badgeInputRef.current?.click()}
                  >
                    Upload School Badge
                  </Button>
                  {school.logoUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        updateSchool({ logoUrl: '' })
                        onNotice('Reset school badge to monogram crest.')
                      }}
                    >
                      Remove Badge
                    </Button>
                  )}
                </div>
                <input
                  value={(school.logoUrl ?? '').startsWith('data:') ? '' : (school.logoUrl ?? '')}
                  onChange={(e) => updateSchool({ logoUrl: e.target.value })}
                  placeholder="Or paste logo image URL (https://...)"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>

              <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-3">
                <label className="block text-xs font-medium">
                  Official School Digital Stamp (for Report Cards &amp; Letters)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {school.stampUrl ? (
                    <img
                      src={school.stampUrl}
                      alt={`${school.schoolName} official stamp`}
                      className="h-12 w-12 rounded-full border border-[var(--color-border)] bg-white object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-[var(--color-border)] bg-[var(--color-surface-stripe)] text-[9px] font-bold uppercase text-[var(--color-muted)]">
                      SEAL
                    </div>
                  )}
                  <input
                    ref={stampInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageFileSelect(e, (dataUrl) => {
                        updateSchool({ stampUrl: dataUrl })
                        onNotice(`Updated official digital stamp for ${school.schoolName}.`)
                      })
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => stampInputRef.current?.click()}
                  >
                    Upload Digital Stamp
                  </Button>
                  {school.stampUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        updateSchool({ stampUrl: '' })
                        onNotice('Removed custom digital stamp.')
                      }}
                    >
                      Remove Stamp
                    </Button>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 @3xl:col-span-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                <Palette className="h-4 w-4 text-[var(--color-accent)]" />
                Theme Colors & Corners
              </h2>

              <div className="flex items-center gap-3 rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3">
                <SchoolBrandMark
                  shortCode={school.shortCode}
                  logoUrl={school.logoUrl}
                  schoolName={school.schoolName}
                  className="h-10 w-10"
                />
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink)]">{school.schoolName}</p>
                  <p className="text-[11px] text-[var(--color-muted)]">{school.motto}</p>
                </div>
              </div>

              {/* Interface Color Theme Mode (GitHub Light / GitHub Dark Dimmed / Classic) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--color-ink)]">
                    Interface Theme Mode
                  </label>
                  <span className="text-[10px] text-[var(--color-muted)]">
                    Applies across workspace
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {THEME_MODES.map((mode) => {
                    const isSelected = themeMode === mode.id
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          setThemeMode(mode.id)
                          onNotice?.(`Theme switched to ${mode.name}.`)
                        }}
                        aria-pressed={isSelected}
                        className={cn(
                          'flex items-center justify-between gap-3 rounded-[var(--radius-md)] border p-2.5 text-left transition-colors',
                          isSelected
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                            : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] hover:border-[var(--color-border)] hover:bg-[var(--color-surface-muted)]'
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {/* Mini theme preview card */}
                          <div
                            className="flex h-8 w-11 shrink-0 overflow-hidden rounded-[4px] border"
                            style={{
                              backgroundColor: mode.canvas,
                              borderColor: mode.border,
                            }}
                            aria-hidden="true"
                          >
                            <div
                              className="h-full w-3 shrink-0"
                              style={{ backgroundColor: mode.chrome }}
                            />
                            <div className="flex flex-1 flex-col justify-between p-1">
                              <div
                                className="h-2 w-full rounded-[2px]"
                                style={{ backgroundColor: mode.surface }}
                              />
                              <div className="flex gap-0.5">
                                <span
                                  className="h-1.5 w-3 rounded-full"
                                  style={{ backgroundColor: mode.accent }}
                                />
                                <span
                                  className="h-1.5 w-2 rounded-full"
                                  style={{ backgroundColor: mode.cta }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-[var(--color-ink)]">
                                {mode.name}
                              </span>
                              <span className="rounded-full border border-[var(--color-border)] px-1.5 py-0.2 text-[9px] font-medium uppercase text-[var(--color-muted)]">
                                {mode.isDark ? 'Dark' : 'Light'}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-[10px] text-[var(--color-muted)]">
                              {mode.description}
                            </p>
                          </div>
                        </div>

                        {isSelected && (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-[var(--color-accent)]"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="border-t border-[var(--color-border-subtle)] pt-3">
                <label className="mb-2 block text-xs font-semibold text-[var(--color-ink)]">
                  Accent & Primary Button Presets
                </label>
                <div className="grid grid-cols-2 gap-2">
                {THEME_PRESETS.map((preset) => {
                  const active =
                    school.accentColor.toLowerCase() === preset.accentColor.toLowerCase()
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        updateSchool({
                          accentColor: preset.accentColor,
                          ctaColor: preset.ctaColor,
                        })
                      }
                      className={cn(
                        'flex items-center gap-2 rounded-[var(--radius-md)] border px-2.5 py-2 text-left text-xs transition-colors',
                        active
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] font-semibold'
                          : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-muted)]'
                      )}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full"
                        style={{ backgroundColor: preset.accentColor }}
                      />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  )
                })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Accent Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={school.accentColor}
                      onChange={(e) => updateSchool({ accentColor: e.target.value })}
                      className="h-8 w-10 cursor-pointer rounded border border-[var(--color-border)]"
                    />
                    <span className="font-mono text-xs text-[var(--color-muted)]">
                      {school.accentColor}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Primary Button</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={school.ctaColor}
                      onChange={(e) => updateSchool({ ctaColor: e.target.value })}
                      className="h-8 w-10 cursor-pointer rounded border border-[var(--color-border)]"
                    />
                    <span className="font-mono text-xs text-[var(--color-muted)]">
                      {school.ctaColor}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['sharp', 'balanced', 'rounded'] as RadiusStyle[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => updateSchool({ radiusStyle: r })}
                    className={cn(
                      'rounded-[var(--radius-md)] border py-1.5 text-xs font-medium capitalize',
                      school.radiusStyle === r
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'border-[var(--color-border)] text-[var(--color-body)]'
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </section>
          </div>
        </TabsContent>

        {/* 2. Domain Terminology Overlay */}
        <TabsContent value="terminology" className="mt-4">
          <section className="max-w-3xl space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                <BookType className="h-4 w-4 text-[var(--color-accent)]" />
                Domain Terminology Dictionary
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                Rename system nouns to match your institution (e.g. Pupils vs Students vs Trainees, Subjects vs Course Units).
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  ['learnerSingular', 'Learner (Singular)', 'e.g. Student, Pupil, Trainee'],
                  ['learnerPlural', 'Learners (Plural)', 'e.g. Students, Pupils, Trainees'],
                  ['instructorSingular', 'Instructor (Singular)', 'e.g. Teacher, Lecturer'],
                  ['instructorPlural', 'Instructors (Plural)', 'e.g. Teachers, Lecturers'],
                  ['cohortSingular', 'Cohort (Singular)', 'e.g. Class, Programme Year, Intake'],
                  ['cohortPlural', 'Cohorts (Plural)', 'e.g. Classes, Programmes'],
                  ['unitSingular', 'Unit (Singular)', 'e.g. Subject, Course Unit, Module'],
                  ['unitPlural', 'Units (Plural)', 'e.g. Subjects, Course Units, Modules'],
                  ['guardianLabel', 'Sponsor / Guardian', 'e.g. Parent / Guardian, Sponsor'],
                  ['departmentLabel', 'Org Unit', 'e.g. Department, Faculty, Trade Wing'],
                ] as const
              ).map(([key, label, hint]) => (
                <div key={key}>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    {label}
                  </label>
                  <input
                    value={terms[key]}
                    placeholder={hint}
                    onChange={(e) =>
                      updateSchool({
                        terminology: { ...terms, [key]: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
              ))}
            </div>
          </section>
        </TabsContent>

        {/* 3. Academic, Pluggable Grading & Workflow Stages */}
        <TabsContent value="academic" className="mt-4 space-y-5">
          <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                <GraduationCap className="h-4 w-4 text-[var(--color-accent)]" />
                Sessions & {terms.cohortPlural}
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Academic Structure</label>
                  <select
                    value={school.sessionType}
                    onChange={(e) => {
                      const nextType = e.target.value as SessionType
                      const nextOpts = getSessionOptions(nextType)
                      updateSchool({ sessionType: nextType, currentSession: nextOpts[0] })
                    }}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  >
                    <option value="3 Terms">3 Terms per Year</option>
                    <option value="2 Semesters">2 Semesters per Year</option>
                    <option value="4 Quarters">4 Quarters per Year</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Active Session</label>
                  <select
                    value={school.currentSession}
                    onChange={(e) => updateSchool({ currentSession: e.target.value })}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  >
                    {sessionOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CLASS_LEVEL_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      updateSchool({ classLevels: preset.levels })
                      setClassLevelsText(preset.levels.join(', '))
                      onNotice(`Applied ${preset.label}.`)
                    }}
                    className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-3 py-1 text-[11px] font-medium hover:bg-[var(--color-accent-soft)]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  value={classLevelsText}
                  onChange={(e) => setClassLevelsText(e.target.value)}
                  className="h-9 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
                <Button type="button" size="sm" variant="primary" onClick={handleSaveClassLevels}>
                  Apply
                </Button>
              </div>
            </section>

            {/* Grading Strategy Plugin + Pass Mark */}
            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
              <h2 className="text-sm font-bold text-[var(--color-ink)]">Grading Strategy Plugin</h2>

              <div>
                <label className="mb-1 block text-xs font-medium">Active Grading Engine</label>
                <select
                  value={school.gradingPluginId}
                  onChange={(e) =>
                    updateSchool({ gradingPluginId: e.target.value as GradingPluginId })
                  }
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs font-medium"
                >
                  {(Object.keys(GRADING_PLUGINS) as GradingPluginId[]).map((pid) => (
                    <option key={pid} value={pid}>
                      {GRADING_PLUGINS[pid].name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                  {gradingPlugin.description}
                </p>
              </div>

              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="font-medium">Promotion Pass Mark</span>
                  <span className="font-bold text-[#15803D]">{school.passMark}%</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={75}
                  step={5}
                  value={school.passMark}
                  onChange={(e) => {
                    const nextPass = Number(e.target.value)
                    const currentPolicy = normalizePromotionPolicy(school.promotionPolicy, school.passMark)
                    updateSchool({
                      passMark: nextPass,
                      promotionPolicy: normalizePromotionPolicy(
                        {
                          ...currentPolicy,
                          minAverageScore: nextPass,
                          probationMinScore: Math.min(nextPass, currentPolicy.probationMinScore),
                        },
                        nextPass
                      ),
                    })
                  }}
                  className="w-full accent-[var(--color-accent)]"
                />
              </div>

              {(() => {
                const policy = normalizePromotionPolicy(school.promotionPolicy, school.passMark)
                const patchPolicy = (patch: Partial<PromotionPolicy>) => {
                  const next = normalizePromotionPolicy({ ...policy, ...patch }, school.passMark)
                  updateSchool({
                    passMark: next.minAverageScore,
                    promotionPolicy: next,
                  })
                }
                return (
                  <div className="space-y-2.5 border-t border-[var(--color-border-subtle)] pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                      Promotion &amp; Probation Rules
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium">Probation Min %</label>
                        <input
                          type="number"
                          min={0}
                          max={policy.minAverageScore}
                          value={policy.probationMinScore}
                          onChange={(e) => patchPolicy({ probationMinScore: Number(e.target.value) })}
                          className="h-8 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium">Min Attendance %</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={policy.minAttendanceRate}
                          onChange={(e) => patchPolicy({ minAttendanceRate: Number(e.target.value) })}
                          className="h-8 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium">Max Fails</label>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          value={policy.maxFailedSubjects}
                          onChange={(e) => patchPolicy({ maxFailedSubjects: Number(e.target.value) })}
                          className="h-8 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2 text-xs"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[var(--color-body)]">
                      <input
                        type="checkbox"
                        checked={policy.requireFeesCleared}
                        onChange={(e) => patchPolicy({ requireFeesCleared: e.target.checked })}
                      />
                      Require zero outstanding fee balance for direct promotion
                    </label>
                  </div>
                )
              })()}
            </section>
          </div>

          {/* Composable Gradebook Schema Builder + Configurable Workflow Stages */}
          <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
            <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[var(--color-ink)]">
                    Composable Gradebook Columns
                  </h2>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    Weights must sum to 100 (currently{' '}
                    <strong className={schemaSum === 100 ? 'text-[#15803D]' : 'text-[var(--color-danger)]'}>
                      {schemaSum}/100
                    </strong>
                    ).
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSchemaDraft((prev) => [
                      ...prev,
                      { id: `comp-${Date.now().toString().slice(-4)}`, label: 'Quiz', maxMarks: 10 },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Column
                </Button>
              </div>

              <div className="space-y-2">
                {schemaDraft.map((col, idx) => (
                  <div
                    key={col.id}
                    className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-2.5 text-xs"
                  >
                    <input
                      value={col.label}
                      onChange={(e) =>
                        setSchemaDraft((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c))
                        )
                      }
                      className="h-8 flex-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={col.maxMarks}
                      onChange={(e) =>
                        setSchemaDraft((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, maxMarks: Number(e.target.value) || 0 } : c
                          )
                        )
                      }
                      className="h-8 w-16 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                    />
                    <label className="flex items-center gap-1 text-[11px] text-[var(--color-body)]">
                      <input
                        type="checkbox"
                        checked={Boolean(col.isExam)}
                        onChange={(e) =>
                          setSchemaDraft((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, isExam: e.target.checked } : c
                            )
                          )
                        }
                      />
                      Final Exam
                    </label>
                    {schemaDraft.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove ${col.label}`}
                        onClick={() =>
                          setSchemaDraft((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-[var(--color-danger)] hover:opacity-80"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={schemaSum !== 100}
                onClick={handleSaveSchema}
              >
                Save Gradebook Schema
              </Button>
            </section>

            <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                  <GitBranch className="h-4 w-4 text-[var(--color-accent)]" />
                  Configurable Admissions Workflow
                </h2>
                <p className="text-[11px] text-[var(--color-muted)]">
                  Customize review gates before final enrolment (e.g. Faculty Clearance, Senate Approval).
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {school.admissionStages.map((stage) => {
                  const locked =
                    stage === 'Pending Review' || stage === 'Approved' || stage === 'Enrolled'
                  return (
                    <span
                      key={stage}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-3 py-1 text-xs font-medium text-[var(--color-ink)]"
                    >
                      {stage}
                      {!locked && (
                        <button
                          type="button"
                          aria-label={`Remove stage ${stage}`}
                          onClick={() =>
                            updateSchool({
                              admissionStages: school.admissionStages.filter((s) => s !== stage),
                            })
                          }
                          className="text-[var(--color-danger)]"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  )
                })}
              </div>

              <form onSubmit={handleAddStage} className="flex gap-2 pt-2">
                <input
                  value={newStageName}
                  onChange={(e) => setNewStageName(e.target.value)}
                  placeholder="Add review stage (e.g. Bursar Clearance)"
                  className="h-9 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
                <Button type="submit" size="sm" variant="outline">
                  <Plus className="h-3.5 w-3.5" />
                  Add Stage
                </Button>
              </form>
            </section>
          </div>

          {/* ERP Student ID & Institutional Enrollment Policies */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
              ERP Student ID &amp; Institutional Enrollment Policies
            </h3>
            <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
              {/* Student ID Policy Builder */}
              <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                      <Code2 className="h-4 w-4 text-[var(--color-accent)]" />
                      {terms.learnerSingular} ID Generator Policy
                    </h2>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      Configure flexible ID formats generated automatically during registration.
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 font-mono text-[11px] font-bold text-[var(--color-accent)]">
                    Preview:{' '}
                    {previewStudentId(school.studentIdPolicy, school.shortCode, {
                      period: school.currentSession,
                      classLevel: school.classLevels[0],
                    })}
                  </span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">ID Pattern Template</label>
                  <input
                    value={school.studentIdPolicy.pattern}
                    onChange={(e) =>
                      updateSchool({
                        studentIdPolicy: {
                          ...school.studentIdPolicy,
                          pattern: e.target.value,
                        },
                      })
                    }
                    placeholder="{SCHOOL}-{YYYY}-{LEVEL}-{SEQ}"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 font-mono text-xs"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {STUDENT_ID_TOKENS.map((t) => (
                      <button
                        key={t.token}
                        type="button"
                        title={`${t.label} (e.g. ${t.example})`}
                        onClick={() =>
                          updateSchool({
                            studentIdPolicy: {
                              ...school.studentIdPolicy,
                              pattern: `${school.studentIdPolicy.pattern}${
                                school.studentIdPolicy.pattern &&
                                !/[-/_]$/.test(school.studentIdPolicy.pattern)
                                  ? '-'
                                  : ''
                              }${t.token}`,
                            },
                          })
                        }
                        className="rounded border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-body)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
                      >
                        + {t.token}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-[var(--color-muted)]">
                    Quick ERP Templates
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {STUDENT_ID_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          updateSchool({
                            studentIdPolicy: {
                              ...school.studentIdPolicy,
                              pattern: preset.pattern,
                            },
                          })
                          onNotice(`Applied ID template "${preset.label}".`)
                        }}
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                          school.studentIdPolicy.pattern === preset.pattern
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-stripe)] text-[var(--color-body)] hover:bg-[var(--color-accent-soft)]'
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Sequence Digits</label>
                    <select
                      value={school.studentIdPolicy.sequencePadding}
                      onChange={(e) =>
                        updateSchool({
                          studentIdPolicy: {
                            ...school.studentIdPolicy,
                            sequencePadding: Number(e.target.value),
                          },
                        })
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      {[3, 4, 5, 6].map((pad) => (
                        <option key={pad} value={pad}>
                          {pad} digits ({'0'.repeat(pad - 1)}1)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Start Sequence At</label>
                    <input
                      type="number"
                      min={1}
                      value={school.studentIdPolicy.sequenceStart}
                      onChange={(e) =>
                        updateSchool({
                          studentIdPolicy: {
                            ...school.studentIdPolicy,
                            sequenceStart: Math.max(1, Number(e.target.value) || 1),
                          },
                        })
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Sequence Reset Cycle</label>
                    <select
                      value={school.studentIdPolicy.resetCycle}
                      onChange={(e) =>
                        updateSchool({
                          studentIdPolicy: {
                            ...school.studentIdPolicy,
                            resetCycle: e.target.value as IdSequenceReset,
                          },
                        })
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      <option value="yearly">Reset Yearly</option>
                      <option value="per_cohort">Reset Per Year &amp; Class</option>
                      <option value="never">Never Reset (Global)</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[var(--color-body)]">
                  <input
                    type="checkbox"
                    checked={school.studentIdPolicy.uppercase}
                    onChange={(e) =>
                      updateSchool({
                        studentIdPolicy: {
                          ...school.studentIdPolicy,
                          uppercase: e.target.checked,
                        },
                      })
                    }
                  />
                  Force uppercase characters in generated {terms.learnerSingular} IDs
                </label>
              </section>

              {/* Institutional Enrollment Policy Builder */}
              <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                    <SlidersHorizontal className="h-4 w-4 text-[var(--color-accent)]" />
                    Institutional Enrollment Policy
                  </h2>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    Separate {terms.learnerSingular.toLowerCase()} registration from period enrollment (termly, semesterly, modular, or custom).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Enrollment Cadence</label>
                    <select
                      value={school.enrollmentPolicy.cadence}
                      onChange={(e) => {
                        const cadence = e.target.value as EnrollmentCadence
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            cadence,
                          },
                        })
                        onNotice(`Enrollment cadence set to ${cadence}.`)
                      }}
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      <option value="termly">Termly (Term 1 / 2 / 3)</option>
                      <option value="semesterly">Semesterly (Semester 1 / 2)</option>
                      <option value="quarterly">Quarterly (Q1 – Q4)</option>
                      <option value="annual">Annual Academic Year</option>
                      <option value="modular">Modular / Short Intakes</option>
                      <option value="custom">Custom Periods Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Enrollment Workflow Mode</label>
                    <select
                      value={school.enrollmentPolicy.mode}
                      onChange={(e) =>
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            mode: e.target.value as EnrollmentMode,
                          },
                        })
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      <option value="manual">Manual Enrollment After Registration</option>
                      <option value="auto_on_registration">Auto-Enroll Upon Registration</option>
                      <option value="self_service_approval">Queue for Registrar Approval</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Custom / Additional Enrollment Periods (comma separated)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={customPeriodsText}
                      onChange={(e) => setCustomPeriodsText(e.target.value)}
                      placeholder="e.g. 2025 - Summer Intake, 2025 - Cohort B"
                      className="h-9 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const parsed = customPeriodsText
                          .split(',')
                          .map((p) => p.trim())
                          .filter(Boolean)
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            customPeriods: parsed,
                          },
                        })
                        onNotice('Updated custom enrollment periods.')
                      }}
                    >
                      Apply
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Fee Clearance Rule</label>
                    <select
                      value={school.enrollmentPolicy.feeClearanceRule}
                      onChange={(e) =>
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            feeClearanceRule: e.target.value as FeeClearanceRule,
                          },
                        })
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      <option value="none">No Fee Gate (Allow Regardless)</option>
                      <option value="partial_or_cleared">Max Balance Threshold</option>
                      <option value="full_clearance">Zero Balance Required</option>
                    </select>
                  </div>

                  {school.enrollmentPolicy.feeClearanceRule === 'partial_or_cleared' && (
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        Max Allowed Fee Balance (USD base)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={school.enrollmentPolicy.maxFeeBalanceAllowed}
                        onChange={(e) =>
                          updateSchool({
                            enrollmentPolicy: {
                              ...school.enrollmentPolicy,
                              maxFeeBalanceAllowed: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Study / Enrollment Modes (comma separated)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={enrollmentTypesText}
                      onChange={(e) => setEnrollmentTypesText(e.target.value)}
                      placeholder="Day, Boarding or Full-Time, Part-Time, Online"
                      className="h-9 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const parsed = enrollmentTypesText
                          .split(',')
                          .map((p) => p.trim())
                          .filter(Boolean)
                        if (parsed.length === 0) return
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            enrollmentTypes: parsed,
                          },
                        })
                        onNotice('Updated enrollment study modes.')
                      }}
                    >
                      Apply
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3 text-xs text-[var(--color-body)]">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={school.enrollmentPolicy.requireActiveStatus}
                      onChange={(e) =>
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            requireActiveStatus: e.target.checked,
                          },
                        })
                      }
                    />
                    Require Active registration status before period enrollment
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={school.enrollmentPolicy.allowMultipleActivePeriods}
                      onChange={(e) =>
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            allowMultipleActivePeriods: e.target.checked,
                          },
                        })
                      }
                    />
                    Allow simultaneous active enrollments across multiple periods
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={school.enrollmentPolicy.autoRolloverOnNewTerm ?? true}
                      onChange={(e) =>
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            autoRolloverOnNewTerm: e.target.checked,
                          },
                        })
                      }
                    />
                    Automatically re-enroll active students on new term rollover (carries forward Core &amp; consistent subjects)
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={school.enrollmentPolicy.allowManualOverride}
                      onChange={(e) =>
                        updateSchool({
                          enrollmentPolicy: {
                            ...school.enrollmentPolicy,
                            allowManualOverride: e.target.checked,
                          },
                        })
                      }
                    />
                    Allow Registrar manual policy override (logged with reason)
                  </label>
                </div>
              </section>
            </div>
          </div>

          {/* ERP Master Data, Taxonomies & Custom Grading Scale */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
              ERP Master Data, Institutional Taxonomies &amp; Custom Grading Scale
            </h3>
            <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
              {/* Academic Years & Periods Registry */}
              <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                    <Layers className="h-4 w-4 text-[var(--color-accent)]" />
                    Academic Years &amp; Periods Registry
                  </h2>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    Define any academic calendar (years, semesters, terms, modules, or cohorts) with zero fixed limits.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--color-ink)]">Academic Years</p>
                  <div className="flex flex-wrap gap-1.5">
                    {school.erpTaxonomy.academicYears.map((yr) => (
                      <div
                        key={yr.id}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
                          yr.isActive
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-stripe)] text-[var(--color-body)]'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            updateSchool({
                              erpTaxonomy: {
                                ...school.erpTaxonomy,
                                academicYears: school.erpTaxonomy.academicYears.map((item) => ({
                                  ...item,
                                  isActive: item.id === yr.id,
                                })),
                              },
                            })
                          }
                          title="Click to mark as Active Year"
                        >
                          {yr.label} {yr.isActive ? '(Active)' : ''}
                        </button>
                        {school.erpTaxonomy.academicYears.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove year ${yr.label}`}
                            onClick={() =>
                              confirm({
                                title: `Remove academic year ${yr.label}?`,
                                description:
                                  'This will also remove all terms/semesters linked to this academic year.',
                                tone: 'danger',
                                confirmLabel: 'Remove Year',
                                onConfirm: () => {
                                  updateSchool({
                                    erpTaxonomy: {
                                      ...school.erpTaxonomy,
                                      academicYears: school.erpTaxonomy.academicYears.filter(
                                        (item) => item.id !== yr.id
                                      ),
                                      academicPeriods: school.erpTaxonomy.academicPeriods.filter(
                                        (p) => p.academicYearId !== yr.id
                                      ),
                                    },
                                  })
                                  onNotice(`Removed academic year ${yr.label}.`)
                                },
                              })
                            }
                            className="text-[var(--color-danger)]"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newYearLabel}
                      onChange={(e) => setNewYearLabel(e.target.value)}
                      placeholder="Add year (e.g. 2026 or 2026/2027)"
                      className="h-8 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const lbl = newYearLabel.trim()
                        if (!lbl) return
                        const id = `AY-${Date.now().toString().slice(-4)}`
                        updateSchool({
                          erpTaxonomy: {
                            ...school.erpTaxonomy,
                            academicYears: [
                              ...school.erpTaxonomy.academicYears,
                              {
                                id,
                                label: lbl,
                                startDate: `${new Date().getFullYear()}-01-01`,
                                endDate: `${new Date().getFullYear()}-12-31`,
                                isActive: false,
                              },
                            ],
                          },
                        })
                        setNewYearLabel('')
                        onNotice(`Added Academic Year "${lbl}".`)
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Year
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-3">
                  <p className="text-xs font-semibold text-[var(--color-ink)]">Academic Periods</p>
                  <div className="flex flex-wrap gap-1.5">
                    {school.erpTaxonomy.academicPeriods.map((per) => {
                      const yrLabel =
                        school.erpTaxonomy.academicYears.find((y) => y.id === per.academicYearId)
                          ?.label ?? ''
                      return (
                        <div
                          key={per.id}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
                            per.isCurrent
                              ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                              : 'border-[var(--color-border)] bg-[var(--color-surface-stripe)] text-[var(--color-body)]'
                          )}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              updateSchool({
                                erpTaxonomy: {
                                  ...school.erpTaxonomy,
                                  academicPeriods: school.erpTaxonomy.academicPeriods.map((p) => ({
                                    ...p,
                                    isCurrent: p.id === per.id,
                                  })),
                                },
                              })
                            }
                            title="Click to set as Current Period"
                          >
                            {yrLabel ? `${yrLabel} · ` : ''}
                            {per.label}
                          </button>
                          {school.erpTaxonomy.academicPeriods.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Remove period ${per.label}`}
                              onClick={() =>
                                updateSchool({
                                  erpTaxonomy: {
                                    ...school.erpTaxonomy,
                                    academicPeriods: school.erpTaxonomy.academicPeriods.filter(
                                      (p) => p.id !== per.id
                                    ),
                                  },
                                })
                              }
                              className="text-[var(--color-danger)]"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <select
                      value={newPeriodYearId}
                      onChange={(e) => setNewPeriodYearId(e.target.value)}
                      className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] px-2 text-xs sm:col-span-4"
                    >
                      {school.erpTaxonomy.academicYears.map((yr) => (
                        <option key={yr.id} value={yr.id}>
                          {yr.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={newPeriodLabel}
                      onChange={(e) => setNewPeriodLabel(e.target.value)}
                      placeholder="e.g. Semester 1, Fall Quarter, Cohort B"
                      className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs sm:col-span-5"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 sm:col-span-3"
                      onClick={() => {
                        const lbl = newPeriodLabel.trim()
                        const yrId =
                          newPeriodYearId || school.erpTaxonomy.academicYears[0]?.id || 'AY-2025'
                        if (!lbl) return
                        updateSchool({
                          erpTaxonomy: {
                            ...school.erpTaxonomy,
                            academicPeriods: [
                              ...school.erpTaxonomy.academicPeriods,
                              {
                                id: `PER-${Date.now().toString().slice(-4)}`,
                                academicYearId: yrId,
                                label: lbl,
                                isCurrent: false,
                              },
                            ],
                          },
                        })
                        setNewPeriodLabel('')
                        onNotice(`Added Academic Period "${lbl}".`)
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Period
                    </Button>
                  </div>
                </div>
              </section>

              {/* Institutional Lookups & Statuses Card */}
              <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
                <div>
                  <h2 className="text-sm font-bold text-[var(--color-ink)]">
                    Configurable Institutional Lookups &amp; Statuses
                  </h2>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    Every dropdown across Students, Admissions, and Academics reads directly from these lists.
                  </p>
                </div>

                {(
                  [
                    [
                      `${terms.departmentLabel}s / Faculties`,
                      departmentsText,
                      setDepartmentsText,
                      'departments' as const,
                    ],
                    ['Streams / Cohorts / Wings', streamsText, setStreamsText, 'streams' as const],
                    [
                      `${terms.learnerSingular} Registration Statuses`,
                      studentStatusesText,
                      setStudentStatusesText,
                      'studentStatuses' as const,
                    ],
                    [
                      'Period Enrollment Statuses',
                      enrollmentStatusesText,
                      setEnrollmentStatusesText,
                      'enrollmentStatuses' as const,
                    ],
                    [
                      'Promotion Outcomes',
                      promotionOutcomesText,
                      setPromotionOutcomesText,
                      'promotionOutcomes' as const,
                    ],
                    [
                      'Conduct / Behaviour Categories',
                      behaviourCatText,
                      setBehaviourCatText,
                      'behaviourCategories' as const,
                    ],
                  ] as const
                ).map(([label, value, setter, key]) => (
                  <div key={key}>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--color-body)]">
                      {label}
                    </label>
                    <div className="flex gap-2">
                      <input
                        value={value}
                        onChange={(e) => setter(e.target.value)}
                        className="h-8 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8"
                        onClick={() => {
                          const parsed = value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                          if (parsed.length === 0) return
                          updateSchool({
                            erpTaxonomy: {
                              ...school.erpTaxonomy,
                              [key]: parsed,
                            },
                          })
                          onNotice(`Updated ${label}.`)
                        }}
                      >
                        Apply
                      </Button>
                    </div>
                  </div>
                ))}
              </section>
            </div>

            {/* Custom Grading Scale Bands Override */}
            <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--color-ink)]">
                    Pluggable Grading Scale Bands ({gradingPlugin.name})
                  </h2>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    Customize score thresholds, letter/division labels, and {gradingPlugin.pointsLabel} points—or revert to the active plugin default.
                  </p>
                </div>
                <div className="flex gap-2">
                  {school.customGradeBands && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        updateSchool({ customGradeBands: undefined })
                        onNotice('Reverted grading scale to plugin default bands.')
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset to Plugin Default
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setBandsDraft((prev) => [
                        ...prev,
                        { grade: 'NEW', min: 40, max: 49, points: '1.0', remark: 'Custom Band' },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Band
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      if (bandsDraft.length === 0) return
                      updateSchool({ customGradeBands: bandsDraft })
                      onNotice('Saved custom grading scale bands.')
                    }}
                  >
                    Save Scale
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 @md:grid-cols-2 @3xl:grid-cols-3">
                {bandsDraft.map((band, idx) => (
                  <div
                    key={`${band.grade}-${idx}`}
                    className="grid grid-cols-12 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-2 text-xs"
                  >
                    <input
                      value={band.grade}
                      onChange={(e) =>
                        setBandsDraft((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, grade: e.target.value } : b))
                        )
                      }
                      title="Grade label"
                      className="col-span-3 h-7 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 font-semibold text-xs"
                    />
                    <input
                      type="number"
                      value={band.min}
                      onChange={(e) =>
                        setBandsDraft((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, min: Number(e.target.value) } : b))
                        )
                      }
                      title="Min %"
                      className="col-span-2 h-7 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1 text-xs"
                    />
                    <input
                      type="number"
                      value={band.max}
                      onChange={(e) =>
                        setBandsDraft((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, max: Number(e.target.value) } : b))
                        )
                      }
                      title="Max %"
                      className="col-span-2 h-7 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1 text-xs"
                    />
                    <input
                      value={band.points}
                      onChange={(e) =>
                        setBandsDraft((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, points: e.target.value } : b))
                        )
                      }
                      title={gradingPlugin.pointsLabel}
                      className="col-span-2 h-7 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 text-xs"
                    />
                    <input
                      value={band.remark}
                      onChange={(e) =>
                        setBandsDraft((prev) =>
                          prev.map((b, i) => (i === idx ? { ...b, remark: e.target.value } : b))
                        )
                      }
                      title="Remark"
                      className="col-span-2 h-7 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1 text-[11px]"
                    />
                    {bandsDraft.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove band ${band.grade}`}
                        onClick={() =>
                          setBandsDraft((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 text-center font-bold text-[var(--color-danger)]"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </TabsContent>

        {/* 4. Metadata-Driven Custom Fields Builder */}
        <TabsContent value="fields" className="mt-4">
          <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-12">
            <form
              onSubmit={handleAddCustomField}
              className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 @3xl:col-span-5"
            >
              <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                <FormInput className="h-4 w-4 text-[var(--color-accent)]" />
                Add Custom Schema Field
              </h2>
              <p className="text-xs text-[var(--color-muted)]">
                Custom fields appear automatically on {terms.learnerSingular} profiles and Admission forms.
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium">Field Label</label>
                <input
                  required
                  value={cfLabel}
                  onChange={(e) => setCfLabel(e.target.value)}
                  placeholder="e.g. Dormitory, National ID, Sponsor"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Target Form</label>
                  <select
                    value={cfEntity}
                    onChange={(e) => setCfEntity(e.target.value as 'student' | 'applicant')}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  >
                    <option value="student">{terms.learnerSingular} Profile</option>
                    <option value="applicant">Admission Application</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Input Type</label>
                  <select
                    value={cfType}
                    onChange={(e) => setCfType(e.target.value as 'text' | 'select' | 'date')}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  >
                    <option value="text">Text</option>
                    <option value="select">Dropdown Select</option>
                    <option value="date">Date</option>
                  </select>
                </div>
              </div>

              {cfType === 'select' && (
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Dropdown Options (comma-separated)
                  </label>
                  <input
                    value={cfOptions}
                    onChange={(e) => setCfOptions(e.target.value)}
                    placeholder="e.g. Boarding, Day Scholar"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-[var(--color-body)]">
                <input
                  type="checkbox"
                  checked={cfRequired}
                  onChange={(e) => setCfRequired(e.target.checked)}
                />
                Required field
              </label>

              <Button type="submit" size="sm" variant="primary" className="h-9 w-full">
                <Plus className="h-3.5 w-3.5" />
                Add Field to Schema
              </Button>
            </form>

            <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 @3xl:col-span-7">
              <h2 className="text-sm font-bold text-[var(--color-ink)]">
                Active Custom Fields ({school.customFields.length})
              </h2>
              {school.customFields.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--color-muted)]">
                  No custom fields defined for {school.schoolName} yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {school.customFields.map((field) => (
                    <div
                      key={field.id}
                      className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[var(--color-ink)]">
                          {field.label}{' '}
                          {field.required && (
                            <span className="text-[var(--color-danger)]">*</span>
                          )}
                        </p>
                        <p className="text-[11px] text-[var(--color-muted)]">
                          {field.entity === 'student'
                            ? `${terms.learnerSingular} Profile`
                            : 'Admission Application'}{' '}
                          · {field.fieldType}
                          {field.options?.length ? ` (${field.options.join(', ')})` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${field.label}`}
                        onClick={() =>
                          updateSchool({
                            customFields: school.customFields.filter((f) => f.id !== field.id),
                          })
                        }
                        className="p-1 text-[var(--color-danger)] hover:opacity-80"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </TabsContent>

        {/* 5. Currency & Payments */}
        <TabsContent value="finance" className="mt-4">
          <section className="max-w-2xl space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
              <Wallet className="h-4 w-4 text-[var(--color-accent)]" />
              Currency & Accepted Payment Rails
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Institution Currency</label>
                <select
                  value={school.currencyCode}
                  onChange={(e) => updateSchool({ currencyCode: e.target.value as CurrencyCode })}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {(Object.keys(CURRENCY_CONFIGS) as CurrencyCode[]).map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_CONFIGS[code].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3 text-xs">
                <p className="text-[var(--color-muted)]">Sample Fee Preview</p>
                <p className="mt-1 text-base font-bold text-[var(--color-ink)]">
                  {formatCurrency(1650)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALL_PAYMENT_METHODS.map((method) => {
                const enabled = school.paymentMethods.includes(method)
                return (
                  <label
                    key={method}
                    className="flex cursor-pointer items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] px-3 py-2.5 text-xs"
                  >
                    <span className="font-medium text-[var(--color-ink)]">{method}</span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...school.paymentMethods, method]
                          : school.paymentMethods.filter((m) => m !== method)
                        if (next.length > 0) updateSchool({ paymentMethods: next })
                      }}
                      className="h-4 w-4 accent-[var(--color-accent)]"
                    />
                  </label>
                )
              })}
            </div>
          </section>

          <section className="mt-4 max-w-2xl space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
            <h2 className="text-sm font-bold text-[var(--color-ink)]">
              Payroll &amp; Staff Attendance Policies
            </h2>
            {(() => {
              const pr = school.payrollRules ?? DEFAULT_UGANDA_PAYROLL_RULES
              const ap = school.staffAttendancePolicy ?? DEFAULT_STAFF_ATTENDANCE_POLICY
              return (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-medium">Work Start Time</label>
                      <input
                        type="time"
                        value={ap.workStartTime}
                        onChange={(e) =>
                          updateSchool({
                            staffAttendancePolicy: { ...ap, workStartTime: e.target.value },
                          })
                        }
                        className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium">Work End Time</label>
                      <input
                        type="time"
                        value={ap.workEndTime}
                        onChange={(e) =>
                          updateSchool({
                            staffAttendancePolicy: { ...ap, workEndTime: e.target.value },
                          })
                        }
                        className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium">Late Grace (mins)</label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={ap.graceMinutes}
                        onChange={(e) =>
                          updateSchool({
                            staffAttendancePolicy: {
                              ...ap,
                              graceMinutes: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 border-t border-[var(--color-border-subtle)] pt-3 sm:grid-cols-3">
                    <label className="flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={pr.enablePaye}
                        onChange={(e) =>
                          updateSchool({ payrollRules: { ...pr, enablePaye: e.target.checked } })
                        }
                      />
                      Apply PAYE Tax
                    </label>
                    <label className="flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={pr.enableNssf}
                        onChange={(e) =>
                          updateSchool({ payrollRules: { ...pr, enableNssf: e.target.checked } })
                        }
                      />
                      Apply NSSF (5% / 10%)
                    </label>
                    <label className="flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={pr.enableLst}
                        onChange={(e) =>
                          updateSchool({ payrollRules: { ...pr, enableLst: e.target.checked } })
                        }
                      />
                      Apply Local Service Tax
                    </label>
                  </div>
                </div>
              )
            })()}
          </section>
        </TabsContent>

        {/* 6. Modules & Features */}
        <TabsContent value="modules" className="mt-4 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--color-muted)]">
              Toggle plugins enabled for <strong>{school.schoolName}</strong>.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => onApplyPreset('core')}>
                Core Academic Only
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => onApplyPreset('all')}>
                Enable All
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => onApplyPreset('reset')}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            </div>
          </div>

          {CATEGORIES.map((category) => {
            const items = SCHOOL_MODULES.filter((m) => m.category === category)
            return (
              <section
                key={category}
                className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5"
              >
                <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--color-muted)]">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  {category}
                </h2>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {items.map((mod) => {
                    const isOn = school.enabledModules[mod.id]
                    return (
                      <div
                        key={mod.id}
                        className={cn(
                          'flex items-start justify-between gap-4 rounded-[var(--radius-md)] border p-4 transition-colors',
                          isOn
                            ? 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)]'
                            : 'border-dashed border-[var(--color-border)] bg-[var(--color-surface)] opacity-70'
                        )}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold text-[var(--color-ink)]">{mod.name}</h3>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                isOn
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]'
                              )}
                            >
                              {isOn ? 'Enabled' : 'Disabled'}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-[var(--color-muted)]">
                            {mod.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOn}
                          aria-label={`Toggle ${mod.name}`}
                          onClick={() => onToggleModule(mod.id)}
                          className={cn(
                            'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                            isOn ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-border)]'
                          )}
                        >
                          <span
                            className={cn(
                              'inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform',
                              isOn ? 'translate-x-6' : 'translate-x-1'
                            )}
                          />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </TabsContent>

        {/* 7. Custom Institutional Roles & Atomic Capabilities */}
        <TabsContent value="roles" className="mt-4">
          <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" />
                  Custom Roles & Atomic Capabilities ({school.schoolName})
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  Define custom role titles (e.g. Dean, Registrar, Director of Studies) and map capabilities.
                </p>
              </div>

              <form onSubmit={handleAddRole} className="flex gap-2">
                <input
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="New role title..."
                  className="h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                />
                <Button type="submit" size="sm" variant="outline">
                  <Plus className="h-3.5 w-3.5" />
                  Add Role
                </Button>
              </form>
            </div>

            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Capability</th>
                    {school.roleNames.map((role) => (
                      <th key={role} className="px-3 py-3 text-center font-semibold">
                        {role}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ATOMIC_CAPABILITIES.map((cap) => (
                    <tr
                      key={cap.key}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-[var(--color-ink)]">{cap.label}</p>
                        <p className="font-mono text-[10px] text-[var(--color-muted)]">{cap.key}</p>
                      </td>
                      {school.roleNames.map((role) => {
                        const key = `${role}|${cap.key}`
                        const checked = Boolean(school.rolesMatrix[key])
                        return (
                          <td key={key} className="px-3 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              aria-label={`${role}: ${cap.label}`}
                              onChange={(e) =>
                                updateSchool({
                                  rolesMatrix: {
                                    ...school.rolesMatrix,
                                    [key]: e.target.checked,
                                  },
                                })
                              }
                              className="h-4 w-4 accent-[var(--color-accent)]"
                            />
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </TabsContent>

        {/* 8. Multi-School & Embed */}
        <TabsContent value="embed" className="mt-4">
          <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-12">
            <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 @3xl:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--color-ink)]">
                  Registered Institutions ({tenants.length})
                </h2>
                <Button type="button" size="sm" variant="outline" onClick={() => setNewSchoolOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </div>

              <div className="space-y-2">
                {tenants.map((t) => {
                  const active = t.id === school.id
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        switchSchool(t.id)
                        onNotice(`Switched workspace to ${t.schoolName}.`)
                      }}
                      className={cn(
                        'flex w-full items-center justify-between rounded-[var(--radius-md)] border p-3 text-left transition-colors',
                        active
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/50'
                          : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-muted)]'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <SchoolBrandMark
                          shortCode={t.shortCode}
                          logoUrl={t.logoUrl}
                          schoolName={t.schoolName}
                          className="h-8 w-8"
                        />
                        <div>
                          <p className="text-xs font-bold text-[var(--color-ink)]">{t.schoolName}</p>
                          <p className="text-[11px] text-[var(--color-muted)]">
                            {t.currencyCode} · {GRADING_PLUGINS[t.gradingPluginId]?.name}
                          </p>
                        </div>
                      </div>
                      {active && (
                        <span className="rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                          Active
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </section>

            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                  <Code2 className="h-4 w-4 text-[var(--color-accent)]" />
                  Embed Portal in {school.schoolName}'s Website
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant={isEmbedMode ? 'secondary' : 'outline'}
                  onClick={() => setEmbedMode(!isEmbedMode)}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {isEmbedMode ? 'Exit Embed Preview' : 'Preview Embedded Mode'}
                </Button>
              </div>

              <p className="text-xs text-[var(--color-muted)]">
                Launch with URL parameters <code>?school={school.id}&amp;embed=true</code> to lock
                this institution's branding, hide the multi-school switcher, and embed cleanly inside
                its portal.
              </p>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium">Direct Institution URL</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(directSchoolUrl, 'institution URL')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <input
                  readOnly
                  value={directSchoolUrl}
                  className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-3 font-mono text-[11px] text-[var(--color-body)]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium">Iframe Embed Snippet</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(iframeCode, 'iframe snippet')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={3}
                  value={iframeCode}
                  className="w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] p-3 font-mono text-[11px] text-[var(--color-body)]"
                />
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[var(--color-border-subtle)] pt-3">
                <Button type="button" size="sm" variant="outline" onClick={handleExportSchoolJson}>
                  <Download className="h-3.5 w-3.5" />
                  Export Config JSON
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                  <Upload className="h-3.5 w-3.5" />
                  Import Config JSON
                </Button>
              </div>
            </section>
          </div>
        </TabsContent>

        {/* 9. Account & Security */}
        <TabsContent value="security" className="mt-4">
          <section className="max-w-lg rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
              <Lock className="h-4 w-4 text-[var(--color-accent)]" />
              Account & Password ({school.adminName} · {school.adminRole})
            </h2>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              Update your administrator credentials for {school.schoolName}.
            </p>

            <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              {pwError && (
                <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                  {pwError}
                </p>
              )}
              <Button type="submit" size="sm" variant="primary" className="h-9 px-4">
                Update Password
              </Button>
            </form>
          </section>
        </TabsContent>

        {/* 10. AI Assistant Configuration, Guardrails & Credits */}
        <TabsContent value="ai" className="mt-4">
          <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-12">
            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 @3xl:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                  <Sparkles className="h-4 w-4 text-[var(--color-accent)]" />
                  elshad.ai Behavior &amp; Privacy Guardrails
                </h2>
                <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                  Optional Add-On
                </span>
              </div>

              <p className="text-xs text-[var(--color-muted)]">
                Configure defaults and privacy guardrails for elshad.ai. Student names, phone numbers, and emails are automatically pseudonymised locally before any query is dispatched.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Default Modular AI Agent
                  </label>
                  <select
                    value={aiPrefs.defaultAgent}
                    onChange={(e) =>
                      updateAiPrefs({ defaultAgent: e.target.value as AiAgentCode })
                    }
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  >
                    <option value="academic">Academic Analytics</option>
                    <option value="finance">Finance Insights</option>
                    <option value="admin">Administration &amp; Ops</option>
                    <option value="communication">Communication &amp; Translation</option>
                    <option value="teaching">Teaching &amp; Lesson Prep</option>
                    <option value="reporting">Executive Reporting</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Edition Guardrail Profile
                  </label>
                  <select
                    value={aiPrefs.editionDomain}
                    onChange={(e) => updateAiPrefs({ editionDomain: e.target.value })}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  >
                    <option value="early_childhood">Early Childhood (Strict Child PII)</option>
                    <option value="primary">Primary (PLE / CBC)</option>
                    <option value="secondary">Secondary (UNEB CBC / UACE)</option>
                    <option value="higher_ed">Higher Education (Senate / CGPA)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={aiPrefs.askBeforeSending}
                    onChange={(e) =>
                      updateAiPrefs({ askBeforeSending: e.target.checked })
                    }
                  />
                  <div>
                    <p className="font-semibold text-[var(--color-ink)]">
                      Confirm before sending each AI message
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                      When enabled, the chat shows an extra confirmation step before submitting. Student names and contacts are always masked automatically either way.
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 border-t border-[var(--color-border-subtle)] pt-3">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={aiPrefs.childPrivacyConfirmed}
                    onChange={(e) =>
                      updateAiPrefs({ childPrivacyConfirmed: e.target.checked })
                    }
                  />
                  <div>
                    <p className="font-semibold text-[var(--color-ink)]">
                      Early Childhood child-privacy acknowledgement
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                      Confirm institutional policy that child health notes, allergies, or photos are never shared with AI queries.
                    </p>
                  </div>
                </label>
              </div>
            </section>

            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 text-xs @3xl:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                  <Coins className="h-4 w-4 text-[var(--color-accent)]" />
                  elshad.ai Credit Ledger &amp; Audit
                </h2>
                <button
                  type="button"
                  onClick={() => void loadAiConfigState()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-accent)] hover:underline"
                >
                  <RefreshCw className={cn('h-3 w-3', aiLoading && 'animate-spin')} />
                  Refresh
                </button>
              </div>

              <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5">
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Plan Tier</span>
                  <strong className="font-mono">{aiBalance?.package_code ?? 'ai_standard'}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Available Balance</span>
                  <strong className="text-[var(--color-accent)]">
                    {aiBalance?.credits_remaining ?? 0} credits
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Monthly Usage</span>
                  <strong>
                    {aiBalance?.monthly_credits_used ?? 0} / {aiBalance?.monthly_cap ?? 1000}
                  </strong>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-border-subtle)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-accent)] transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((aiBalance?.monthly_credits_used ?? 0) /
                            Math.max(1, aiBalance?.monthly_cap ?? 1000)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <p className="pt-1 text-[11px] text-[var(--color-muted)]">
                  Independent add-on pillar. Pausing AI never locks offline school software or exports.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Metadata Audit Ledger ({aiUsage.length})
                </h3>
                <div className="max-h-48 space-y-1.5 overflow-y-auto">
                  {aiUsage.length === 0 ? (
                    <p className="py-3 text-center text-[11px] text-[var(--color-muted)]">
                      No AI queries logged yet.
                    </p>
                  ) : (
                    aiUsage.map((u) => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--color-ink)]">
                            <span className="capitalize">{u.agent_code}</span> ({u.entry_type})
                          </p>
                          <p className="truncate font-mono text-[10px] text-[var(--color-muted)]">
                            {u.occurred_at}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-[var(--color-muted)]">
                          -{u.credits_charged} · bal {u.balance_after}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        </TabsContent>
      </Tabs>

      {/* Register New School Modal */}
      <Dialog open={newSchoolOpen} onOpenChange={setNewSchoolOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register New Institution</DialogTitle>
            <DialogDescription>
              Create an independent white-label workspace for another school or college.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSchool} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-medium">Institution Name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. St. Mary's College"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Code</label>
                <input
                  value={newShortCode}
                  onChange={(e) => setNewShortCode(e.target.value.toUpperCase())}
                  placeholder="SMC"
                  maxLength={4}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs uppercase"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Currency</label>
                <select
                  value={newCurrency}
                  onChange={(e) => setNewCurrency(e.target.value as CurrencyCode)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {(Object.keys(CURRENCY_CONFIGS) as CurrencyCode[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Theme Palette</label>
                <select
                  value={newThemeIdx}
                  onChange={(e) => setNewThemeIdx(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {THEME_PRESETS.map((p, idx) => (
                    <option key={p.name} value={idx}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setNewSchoolOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Create Institution
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Import Config JSON Modal */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Institution Config JSON</DialogTitle>
            <DialogDescription>
              Paste an exported configuration JSON to load or update a tenant.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleImportJsonSubmit} className="space-y-3">
            <textarea
              required
              rows={6}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder='{"id": "my-school", "schoolName": "My School", ...}'
              className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 font-mono text-[11px]"
            />
            {importError && (
              <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                {importError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setImportOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Import Config
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  )
}
