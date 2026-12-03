import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  type EditionScope,
  type LevelFilter,
} from '@/data/moduleRegistry'
import {
  CURRENCY_CONFIGS,
  INITIAL_SCHOOL_TENANTS,
  INSTITUTION_BLUEPRINTS,
  getSessionOptions,
  type InstitutionType,
  type RadiusStyle,
  type SchoolTenantConfig,
  type TerminologyMap,
} from '@/data/schoolPresets'
import { GRADING_PLUGINS, type GradingPlugin } from '@/lib/gradingEngine'

const STORAGE_KEY_TENANTS = 'lmstick.multiSchoolTenants.v3'
const STORAGE_KEY_ACTIVE = 'lmstick.activeSchoolId.v3'

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim()
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}

function mixWithWhite(hex: string, ratioWhite: number): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return '#eeedfd'
  const r = Math.round(rgb.r + (255 - rgb.r) * ratioWhite)
  const g = Math.round(rgb.g + (255 - rgb.g) * ratioWhite)
  const b = Math.round(rgb.b + (255 - rgb.b) * ratioWhite)
  return `rgb(${r}, ${g}, ${b})`
}

function darkenHex(hex: string, factor: number): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return hex
  const r = Math.max(0, Math.round(rgb.r * factor))
  const g = Math.max(0, Math.round(rgb.g * factor))
  const b = Math.max(0, Math.round(rgb.b * factor))
  return `rgb(${r}, ${g}, ${b})`
}

function getRadiiTokens(style: RadiusStyle) {
  if (style === 'sharp') {
    return { sm: '0.2rem', md: '0.3rem', lg: '0.45rem' }
  }
  if (style === 'rounded') {
    return { sm: '0.5rem', md: '0.75rem', lg: '1.1rem' }
  }
  return { sm: '0.375rem', md: '0.5rem', lg: '0.75rem' }
}

const DEFAULT_TENANT: SchoolTenantConfig = INITIAL_SCHOOL_TENANTS[0]!

function inferEditionScope(type: InstitutionType | undefined): EditionScope {
  switch (type) {
    case 'early-childhood':
      return 'early_childhood'
    case 'primary-school':
      return 'primary'
    case 'secondary-school':
      return 'secondary'
    case 'university-college':
    case 'tvet-vocational':
      return 'higher_ed'
    default:
      return 'institution_suite'
  }
}

function normalizeTenant(raw: Partial<SchoolTenantConfig>): SchoolTenantConfig {
  const scope = raw.editionScope ?? inferEditionScope(raw.institutionType)
  const levelFilter: LevelFilter =
    raw.activeLevelFilter ?? (scope === 'institution_suite' ? 'all' : scope)
  return {
    ...DEFAULT_TENANT,
    ...raw,
    editionScope: scope,
    activeLevelFilter: levelFilter,
    terminology: { ...DEFAULT_TENANT.terminology, ...(raw.terminology ?? {}) },
    assessmentSchema:
      Array.isArray(raw.assessmentSchema) && raw.assessmentSchema.length > 0
        ? raw.assessmentSchema
        : DEFAULT_TENANT.assessmentSchema,
    customFields: Array.isArray(raw.customFields) ? raw.customFields : DEFAULT_TENANT.customFields,
    admissionStages:
      Array.isArray(raw.admissionStages) && raw.admissionStages.length > 0
        ? raw.admissionStages
        : DEFAULT_TENANT.admissionStages,
    roleNames:
      Array.isArray(raw.roleNames) && raw.roleNames.length > 0
        ? raw.roleNames
        : DEFAULT_TENANT.roleNames,
    enabledModules: { ...DEFAULT_TENANT.enabledModules, ...(raw.enabledModules ?? {}) },
    rolesMatrix: { ...DEFAULT_TENANT.rolesMatrix, ...(raw.rolesMatrix ?? {}) },
  }
}

interface SchoolConfigContextValue {
  school: SchoolTenantConfig
  terms: TerminologyMap
  gradingPlugin: GradingPlugin
  tenants: SchoolTenantConfig[]
  lockedEdition: EditionScope | null
  setLockedEdition: (scope: EditionScope | null) => void
  setEditionScope: (scope: EditionScope) => void
  setActiveLevelFilter: (filter: LevelFilter) => void
  isEmbedMode: boolean
  isEmbedLockedByUrl: boolean
  setEmbedMode: (next: boolean) => void
  switchSchool: (id: string) => void
  updateSchool: (patch: Partial<SchoolTenantConfig>) => void
  applyBlueprint: (blueprintId: InstitutionType) => void
  addSchool: (tenant: SchoolTenantConfig) => void
  importSchoolConfig: (rawJson: string) => { ok: boolean; error?: string }
  formatCurrency: (baseUsdAmount: number) => string
  toDisplayAmount: (baseUsdAmount: number) => number
  fromDisplayAmount: (displayAmount: number) => number
  currencySymbol: string
  sessionOptions: string[]
}

const SchoolConfigContext = createContext<SchoolConfigContextValue | null>(null)

export function SchoolConfigProvider({ children }: { children: ReactNode }) {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), [])
  const urlSchoolId = urlParams.get('school')
  const urlEdition = urlParams.get('edition') as EditionScope | null
  const urlEmbed = urlParams.get('embed') === 'true' || urlParams.get('embed') === '1'

  const [tenants, setTenants] = useState<SchoolTenantConfig[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TENANTS)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((t) => normalizeTenant(t))
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_SCHOOL_TENANTS
  })

  const [activeTenantId, setActiveTenantId] = useState<string>(() => {
    if (urlSchoolId) return urlSchoolId
    if (urlEdition) {
      const match = INITIAL_SCHOOL_TENANTS.find((t) => t.editionScope === urlEdition)
      if (match) return match.id
    }
    try {
      const savedId = localStorage.getItem(STORAGE_KEY_ACTIVE)
      if (savedId) return savedId
    } catch {
      // ignore
    }
    return DEFAULT_TENANT.id
  })

  const [lockedEdition, setLockedEdition] = useState<EditionScope | null>(null)
  const [isEmbedMode, setEmbedMode] = useState<boolean>(urlEmbed)

  const baseSchool =
    tenants.find((t) => t.id === activeTenantId) ?? tenants[0] ?? DEFAULT_TENANT

  const school: SchoolTenantConfig = lockedEdition
    ? {
        ...baseSchool,
        editionScope: lockedEdition,
        activeLevelFilter:
          lockedEdition === 'institution_suite' ? baseSchool.activeLevelFilter : lockedEdition,
      }
    : baseSchool

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TENANTS, JSON.stringify(tenants))
    } catch {
      // ignore
    }
  }, [tenants])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE, school.id)
    } catch {
      // ignore
    }
  }, [school.id])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--color-accent', school.accentColor)
    root.style.setProperty('--color-accent-soft', mixWithWhite(school.accentColor, 0.88))
    root.style.setProperty('--color-accent-pressed', darkenHex(school.accentColor, 0.82))
    root.style.setProperty('--color-cta', school.ctaColor)
    root.style.setProperty('--color-cta-hover', darkenHex(school.ctaColor, 0.82))
    root.style.setProperty('--color-holiday', mixWithWhite(school.accentColor, 0.25))

    const radii = getRadiiTokens(school.radiusStyle)
    root.style.setProperty('--radius-sm', radii.sm)
    root.style.setProperty('--radius-md', radii.md)
    root.style.setProperty('--radius-lg', radii.lg)

    document.title = `${school.schoolName} · Education ERP`
  }, [school])

  const switchSchool = (id: string) => {
    setActiveTenantId(id)
  }

  const updateSchool = (patch: Partial<SchoolTenantConfig>) => {
    setTenants((prev) =>
      prev.map((t) => (t.id === school.id ? { ...t, ...patch } : t))
    )
  }

  const setEditionScope = (scope: EditionScope) => {
    if (lockedEdition) return
    updateSchool({
      editionScope: scope,
      activeLevelFilter: scope === 'institution_suite' ? 'all' : scope,
    })
  }

  const setActiveLevelFilter = (filter: LevelFilter) => {
    updateSchool({ activeLevelFilter: filter })
  }

  const applyBlueprint = (blueprintId: InstitutionType) => {
    const bp = INSTITUTION_BLUEPRINTS.find((b) => b.id === blueprintId)
    if (!bp) return
    const nextSessions = getSessionOptions(bp.sessionType)
    const caTotal = bp.assessmentSchema
      .filter((c) => !c.isExam)
      .reduce((sum, c) => sum + c.maxMarks, 0)
    const nextScope = lockedEdition ?? bp.editionScope
    updateSchool({
      institutionType: bp.id,
      editionScope: nextScope,
      activeLevelFilter: nextScope === 'institution_suite' ? 'all' : nextScope,
      sessionType: bp.sessionType,
      currentSession: nextSessions[0] ?? '2025 - Term 1',
      classLevels: [...bp.classLevels],
      terminology: { ...bp.terminology },
      gradingPluginId: bp.gradingPluginId,
      assessmentSchema: bp.assessmentSchema.map((c) => ({ ...c })),
      caWeight: caTotal,
      passMark: bp.passMark,
      admissionStages: [...bp.admissionStages],
      roleNames: [...bp.roleNames],
      customFields: bp.customFields.map((f) => ({ ...f })),
      enabledModules: { ...bp.enabledModules },
    })
  }

  const addSchool = (tenant: SchoolTenantConfig) => {
    setTenants((prev) => [...prev, normalizeTenant(tenant)])
    setActiveTenantId(tenant.id)
  }

  const importSchoolConfig = (rawJson: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<SchoolTenantConfig>
      if (!parsed.schoolName || !parsed.id) {
        return { ok: false, error: 'JSON must contain at least id and schoolName.' }
      }
      const merged = normalizeTenant(parsed)
      setTenants((prev) => {
        const exists = prev.some((t) => t.id === merged.id)
        return exists
          ? prev.map((t) => (t.id === merged.id ? merged : t))
          : [...prev, merged]
      })
      setActiveTenantId(merged.id)
      return { ok: true }
    } catch {
      return { ok: false, error: 'Invalid JSON format.' }
    }
  }

  const currencyCfg = CURRENCY_CONFIGS[school.currencyCode] ?? CURRENCY_CONFIGS.USD

  const toDisplayAmount = (baseUsdAmount: number) =>
    Math.round(baseUsdAmount * currencyCfg.rate)

  const fromDisplayAmount = (displayAmount: number) =>
    currencyCfg.rate > 0 ? displayAmount / currencyCfg.rate : displayAmount

  const formatCurrency = (baseUsdAmount: number) => {
    const converted = Math.round(baseUsdAmount * currencyCfg.rate)
    return `${currencyCfg.symbol}${converted.toLocaleString()}`
  }

  const sessionOptions = useMemo(
    () => getSessionOptions(school.sessionType),
    [school.sessionType]
  )

  const gradingPlugin =
    GRADING_PLUGINS[school.gradingPluginId] ?? GRADING_PLUGINS['letter-gpa-4']

  return (
    <SchoolConfigContext.Provider
      value={{
        school,
        terms: school.terminology,
        gradingPlugin,
        tenants,
        lockedEdition,
        setLockedEdition,
        setEditionScope,
        setActiveLevelFilter,
        isEmbedMode,
        isEmbedLockedByUrl: urlEmbed,
        setEmbedMode,
        switchSchool,
        updateSchool,
        applyBlueprint,
        addSchool,
        importSchoolConfig,
        formatCurrency,
        toDisplayAmount,
        fromDisplayAmount,
        currencySymbol: currencyCfg.symbol,
        sessionOptions,
      }}
    >
      {children}
    </SchoolConfigContext.Provider>
  )
}

export function useSchoolConfig(): SchoolConfigContextValue {
  const ctx = useContext(SchoolConfigContext)
  if (!ctx) {
    throw new Error('useSchoolConfig must be used inside SchoolConfigProvider')
  }
  return ctx
}
