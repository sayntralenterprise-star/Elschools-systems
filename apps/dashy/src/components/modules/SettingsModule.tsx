import { useEffect, useState, type FormEvent } from 'react'
import {
  BookType,
  Building2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FormInput,
  GitBranch,
  GraduationCap,
  Layers,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react'
import { SchoolBrandMark } from '@/components/Avatars'
import { Button } from '@/components/ui/button'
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
  THEME_PRESETS,
  getSessionOptions,
  type CurrencyCode,
  type CustomFieldDefinition,
  type RadiusStyle,
  type SessionType,
} from '@/data/schoolPresets'
import {
  GRADING_PLUGINS,
  type AssessmentComponentSchema,
  type GradingPluginId,
} from '@/lib/gradingEngine'
import { cn } from '@/lib/utils'

export type SettingsTabId =
  | 'branding'
  | 'terminology'
  | 'academic'
  | 'fields'
  | 'finance'
  | 'modules'
  | 'embed'
  | 'roles'
  | 'security'

interface SettingsModuleProps {
  initialTab?: SettingsTabId
  onToggleModule: (id: ModuleId) => void
  onApplyPreset: (preset: 'all' | 'core' | 'reset') => void
  onNotice: (message: string) => void
}

const CATEGORIES = ['Core Academic', 'Operations', 'Finance & HR', 'Insights'] as const

export function SettingsModule({
  initialTab = 'branding',
  onToggleModule,
  onApplyPreset,
  onNotice,
}: SettingsModuleProps) {
  const {
    school,
    terms,
    gradingPlugin,
    tenants,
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

  const [tab, setTab] = useState<SettingsTabId>(initialTab)
  const [classLevelsText, setClassLevelsText] = useState(school.classLevels.join(', '))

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

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    setClassLevelsText(school.classLevels.join(', '))
    setSchemaDraft(school.assessmentSchema)
  }, [school.id, school.classLevels, school.assessmentSchema])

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

      {/* 1-Click Institution Archetype Blueprints (Moodle-style Starter Presets) */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
        <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-muted)]">
          <Layers className="h-3.5 w-3.5 text-[var(--color-accent)]" />
          Institution Blueprint (Adapts Terminology, Grading, Workflow & Modules in 1 Click)
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {INSTITUTION_BLUEPRINTS.map((bp) => {
            const active = school.institutionType === bp.id
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => {
                  applyBlueprint(bp.id)
                  onNotice(`Applied "${bp.name}" blueprint to ${school.schoolName}.`)
                }}
                className={cn(
                  'rounded-[var(--radius-md)] border p-3 text-left transition-colors',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60'
                    : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] hover:bg-[var(--color-surface-muted)]'
                )}
              >
                <p className="text-xs font-bold text-[var(--color-ink)]">{bp.name}</p>
                <p className="mt-0.5 text-[10px] leading-snug text-[var(--color-muted)]">
                  {bp.tagline}
                </p>
              </button>
            )
          })}
        </div>
      </section>

      <Tabs value={tab} onValueChange={(v) => setTab(v as SettingsTabId)}>
        <TabsList aria-label="Settings sections">
          <TabsTrigger value="branding">Branding</TabsTrigger>
          <TabsTrigger value="terminology">Terminology</TabsTrigger>
          <TabsTrigger value="academic">Academic & Grading</TabsTrigger>
          <TabsTrigger value="fields">Custom Fields</TabsTrigger>
          <TabsTrigger value="finance">Currency</TabsTrigger>
          <TabsTrigger value="modules">Modules ({enabledCount})</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="embed">Multi-School & Embed</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        {/* 1. Branding & Theme */}
        <TabsContent value="branding" className="mt-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 lg:col-span-7">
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

              <div>
                <label className="mb-1 block text-xs font-medium">Custom Logo Image URL</label>
                <input
                  value={school.logoUrl}
                  onChange={(e) => updateSchool({ logoUrl: e.target.value })}
                  placeholder="https://... (leave blank to use monogram crest)"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </section>

            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 lg:col-span-5">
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
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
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
                  onChange={(e) => updateSchool({ passMark: Number(e.target.value) })}
                  className="w-full accent-[var(--color-accent)]"
                />
              </div>
            </section>
          </div>

          {/* Composable Gradebook Schema Builder + Configurable Workflow Stages */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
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
        </TabsContent>

        {/* 4. Metadata-Driven Custom Fields Builder */}
        <TabsContent value="fields" className="mt-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <form
              onSubmit={handleAddCustomField}
              className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 lg:col-span-5"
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

            <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 lg:col-span-7">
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

            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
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
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 lg:col-span-5">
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
    </div>
  )
}
