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
  THEME_MODES,
  getSessionOptions,
  type InstitutionType,
  type RadiusStyle,
  type SchoolTenantConfig,
  type TerminologyMap,
  type ThemeMode,
} from '@/data/schoolPresets'
import {
  getDefaultErpTaxonomy,
  resolveEffectiveGradingPlugin,
} from '@/lib/erpTaxonomy'
import { GRADING_PLUGINS, type GradingPlugin } from '@/lib/gradingEngine'
import { normalizePromotionPolicy } from '@/lib/promotionEngine'
import { isTauriRuntime } from '@/services/empBridge'
import {
  getDefaultPoliciesForInstitution,
  getEnrollmentPeriods,
} from '@/lib/studentLifecycle'

const STORAGE_KEY_TENANTS = 'lmstick.multiSchoolTenants.v3'
const STORAGE_KEY_ACTIVE = 'lmstick.activeSchoolId.v3'
const STORAGE_KEY_THEME = 'lmstick.themeMode.v1'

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

function alphaHex(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return `rgba(83, 155, 245, ${alpha})`
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`
}

function getRadiiTokens(style: RadiusStyle) {
  if (style === 'sharp') {
    return { sm: '0.125rem', md: '0.1875rem', lg: '0.25rem' }
  }
  if (style === 'rounded') {
    return { sm: '0.3125rem', md: '0.4375rem', lg: '0.625rem' }
  }
  return { sm: '0.1875rem', md: '0.25rem', lg: '0.375rem' }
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
    scope === 'institution_suite'
      ? !raw.activeLevelFilter || raw.activeLevelFilter === 'all'
        ? 'secondary'
        : raw.activeLevelFilter
      : scope
  const policyDefaults = getDefaultPoliciesForInstitution(
    raw.institutionType ?? DEFAULT_TENANT.institutionType
  )
  const taxDefaults = getDefaultErpTaxonomy(
    raw.institutionType ?? DEFAULT_TENANT.institutionType,
    raw.sessionType ?? DEFAULT_TENANT.sessionType
  )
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
    studentIdPolicy: {
      ...policyDefaults.studentIdPolicy,
      ...(raw.studentIdPolicy ?? {}),
    },
    enrollmentPolicy: {
      ...policyDefaults.enrollmentPolicy,
      ...(raw.enrollmentPolicy ?? {}),
      customPeriods: Array.isArray(raw.enrollmentPolicy?.customPeriods)
        ? raw.enrollmentPolicy.customPeriods
        : policyDefaults.enrollmentPolicy.customPeriods,
      enrollmentTypes:
        Array.isArray(raw.enrollmentPolicy?.enrollmentTypes) &&
        raw.enrollmentPolicy.enrollmentTypes.length > 0
          ? raw.enrollmentPolicy.enrollmentTypes
          : policyDefaults.enrollmentPolicy.enrollmentTypes,
    },
    erpTaxonomy: {
      academicYears:
        Array.isArray(raw.erpTaxonomy?.academicYears) &&
        raw.erpTaxonomy.academicYears.length > 0
          ? raw.erpTaxonomy.academicYears
          : taxDefaults.academicYears,
      academicPeriods:
        Array.isArray(raw.erpTaxonomy?.academicPeriods) &&
        raw.erpTaxonomy.academicPeriods.length > 0
          ? raw.erpTaxonomy.academicPeriods
          : taxDefaults.academicPeriods,
      departments:
        Array.isArray(raw.erpTaxonomy?.departments) &&
        raw.erpTaxonomy.departments.length > 0
          ? raw.erpTaxonomy.departments
          : taxDefaults.departments,
      streams:
        Array.isArray(raw.erpTaxonomy?.streams) && raw.erpTaxonomy.streams.length > 0
          ? raw.erpTaxonomy.streams
          : taxDefaults.streams,
      studentStatuses:
        Array.isArray(raw.erpTaxonomy?.studentStatuses) &&
        raw.erpTaxonomy.studentStatuses.length > 0
          ? raw.erpTaxonomy.studentStatuses
          : taxDefaults.studentStatuses,
      enrollmentStatuses:
        Array.isArray(raw.erpTaxonomy?.enrollmentStatuses) &&
        raw.erpTaxonomy.enrollmentStatuses.length > 0
          ? raw.erpTaxonomy.enrollmentStatuses
          : taxDefaults.enrollmentStatuses,
      promotionOutcomes:
        Array.isArray(raw.erpTaxonomy?.promotionOutcomes) &&
        raw.erpTaxonomy.promotionOutcomes.length > 0
          ? raw.erpTaxonomy.promotionOutcomes
          : taxDefaults.promotionOutcomes,
      behaviourCategories:
        Array.isArray(raw.erpTaxonomy?.behaviourCategories) &&
        raw.erpTaxonomy.behaviourCategories.length > 0
          ? raw.erpTaxonomy.behaviourCategories
          : taxDefaults.behaviourCategories,
    },
    customGradeBands: Array.isArray(raw.customGradeBands) ? raw.customGradeBands : undefined,
    promotionPolicy: normalizePromotionPolicy(
      raw.promotionPolicy,
      raw.passMark ?? DEFAULT_TENANT.passMark
    ),
  }
}

interface SchoolConfigContextValue {
  school: SchoolTenantConfig
  terms: TerminologyMap
  gradingPlugin: GradingPlugin
  tenants: SchoolTenantConfig[]
  themeMode: ThemeMode
  setThemeMode: (mode: ThemeMode) => void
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
  enrollmentPeriods: string[]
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
    if (isTauriRuntime()) {
      return [
        normalizeTenant({
          ...DEFAULT_TENANT,
          id: 'emp-primary-institution',
          schoolName: 'EduManage Pro',
          shortCode: 'EMP',
          motto: 'Excellence in Education',
          adminName: 'Administrator',
          adminRole: 'Owner / Director',
          logoUrl: '',
          stampUrl: '',
        }),
      ]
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
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME)
      if (saved === 'github-light' || saved === 'github-dark-dimmed' || saved === 'classic') {
        return saved
      }
    } catch {
      // ignore
    }
    return 'github-light'
  })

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
    try {
      localStorage.setItem(STORAGE_KEY_THEME, themeMode)
    } catch {
      // ignore
    }
  }, [themeMode])

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme', themeMode)
    const isDark = themeMode === 'github-dark-dimmed'

    root.style.setProperty('--color-accent', school.accentColor)
    root.style.setProperty(
      '--color-accent-soft',
      isDark ? alphaHex(school.accentColor, 0.16) : mixWithWhite(school.accentColor, 0.88)
    )
    root.style.setProperty('--color-accent-pressed', darkenHex(school.accentColor, 0.82))
    root.style.setProperty('--color-cta', school.ctaColor)
    root.style.setProperty('--color-cta-hover', darkenHex(school.ctaColor, 0.82))
    root.style.setProperty('--color-holiday', mixWithWhite(school.accentColor, 0.25))

    const radii = getRadiiTokens(school.radiusStyle)
    root.style.setProperty('--radius-sm', radii.sm)
    root.style.setProperty('--radius-md', radii.md)
    root.style.setProperty('--radius-lg', radii.lg)

    document.title = `${school.schoolName} · Education ERP`
  }, [school, themeMode])

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode)
    const preset = THEME_MODES.find((t) => t.id === mode)
    if (!preset) return
    const isDefaultOrThemeAccent =
      school.accentColor.toLowerCase() === '#4c4ae6' ||
      THEME_MODES.some((t) => t.accent.toLowerCase() === school.accentColor.toLowerCase())
    if (isDefaultOrThemeAccent) {
      updateSchool({
        accentColor: preset.accent,
        ctaColor: preset.cta,
      })
    }
  }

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
      activeLevelFilter: scope === 'institution_suite' ? 'secondary' : scope,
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
      activeLevelFilter: nextScope === 'institution_suite' ? 'secondary' : nextScope,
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
      ...getDefaultPoliciesForInstitution(bp.id),
      erpTaxonomy: getDefaultErpTaxonomy(bp.id, bp.sessionType),
      customGradeBands: undefined,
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

  const enrollmentPeriods = useMemo(
    () =>
      getEnrollmentPeriods(
        school.enrollmentPolicy,
        school.sessionType,
        school.currentSession,
        school.erpTaxonomy
      ),
    [school.enrollmentPolicy, school.sessionType, school.currentSession, school.erpTaxonomy]
  )

  const sessionOptions = useMemo(() => {
    const presetSessions = getSessionOptions(school.sessionType)
    return Array.from(new Set([...enrollmentPeriods, ...presetSessions]))
  }, [enrollmentPeriods, school.sessionType])

  const baseGradingPlugin =
    GRADING_PLUGINS[school.gradingPluginId] ?? GRADING_PLUGINS['letter-gpa-4']
  const gradingPlugin = useMemo(
    () => resolveEffectiveGradingPlugin(baseGradingPlugin, school.customGradeBands),
    [baseGradingPlugin, school.customGradeBands]
  )

  const effectiveTerms = useMemo(() => {
    if (school.editionScope === 'institution_suite') {
      const workspaceBlueprintMap: Partial<Record<LevelFilter, InstitutionType>> = {
        early_childhood: 'early-childhood',
        primary: 'primary-school',
        higher_ed: 'university-college',
      }
      const targetId = workspaceBlueprintMap[school.activeLevelFilter]
      if (targetId) {
        const bp = INSTITUTION_BLUEPRINTS.find((b) => b.id === targetId)
        if (bp) return bp.terminology
      }
    }
    return school.terminology
  }, [school.editionScope, school.activeLevelFilter, school.terminology])

  return (
    <SchoolConfigContext.Provider
      value={{
        school,
        terms: effectiveTerms,
        gradingPlugin,
        tenants,
        themeMode,
        setThemeMode,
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
        enrollmentPeriods,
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
