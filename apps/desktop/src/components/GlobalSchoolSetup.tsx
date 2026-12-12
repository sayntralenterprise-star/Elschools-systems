import { useMemo, useState, type FormEvent } from 'react'
import {
  Award,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Coins,
  Layers,
  SlidersHorizontal,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { EditionScope } from '@/data/moduleRegistry'
import {
  CLASS_LEVEL_PRESETS,
  CURRENCY_CONFIGS,
  getSessionOptions,
  type CurrencyCode,
  type InstitutionType,
  type SessionType,
} from '@/data/schoolPresets'
import { GRADING_PLUGINS, type GradingPluginId } from '@/lib/gradingEngine'
import type { EnrollmentCadence } from '@/lib/studentLifecycle'
import { cn } from '@/lib/utils'

interface GlobalSchoolSetupProps {
  open: boolean
  isFirstRun?: boolean
  onClose: () => void
  onComplete: (summary: string) => void
}

const EDITION_CARDS: Array<{
  scope: EditionScope
  institutionType: InstitutionType
  label: string
  subtitle: string
  defaultLevels: string[]
  defaultPlugin: GradingPluginId
  defaultSessionType: SessionType
  defaultCadence: EnrollmentCadence
}> = [
  {
    scope: 'early_childhood',
    institutionType: 'early-childhood',
    label: 'Early Childhood',
    subtitle: 'Nursery, Kindergarten & Daycare (Pickup Gate, Care & Milestones)',
    defaultLevels: ['Baby Class', 'Middle Class', 'Top Class'],
    defaultPlugin: 'competency-cbc',
    defaultSessionType: '3 Terms',
    defaultCadence: 'termly',
  },
  {
    scope: 'primary',
    institutionType: 'primary-school',
    label: 'Primary School',
    subtitle: 'P.1–P.7 or Elementary (Consistent Subjects, PLE / CBC)',
    defaultLevels: ['P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6', 'P.7'],
    defaultPlugin: 'ug-ple-draft',
    defaultSessionType: '3 Terms',
    defaultCadence: 'termly',
  },
  {
    scope: 'secondary',
    institutionType: 'secondary-school',
    label: 'Secondary / High School',
    subtitle: 'S.1–S.6 or Grade 10–12 (Core & Electives, Divisions / GPA)',
    defaultLevels: ['S.1', 'S.2', 'S.3', 'S.4', 'S.5', 'S.6'],
    defaultPlugin: 'uneb-division',
    defaultSessionType: '3 Terms',
    defaultCadence: 'termly',
  },
  {
    scope: 'higher_ed',
    institutionType: 'university-college',
    label: 'Higher Education',
    subtitle: 'University, College & TVET (Core & Elective Units, Semesters, CGPA)',
    defaultLevels: ['Year 1', 'Year 2', 'Year 3', 'Year 4'],
    defaultPlugin: 'university-cgpa-5',
    defaultSessionType: '2 Semesters',
    defaultCadence: 'semesterly',
  },
  {
    scope: 'institution_suite',
    institutionType: 'international-k12',
    label: 'Multi-Level Suite',
    subtitle: 'All editions in one school (Early Childhood through Higher Ed)',
    defaultLevels: ['Grade 10', 'Grade 11', 'Grade 12'],
    defaultPlugin: 'letter-gpa-4',
    defaultSessionType: '3 Terms',
    defaultCadence: 'termly',
  },
]

const EXTRA_CLASS_PRESETS: Array<{ label: string; levels: string[] }> = [
  { label: 'Early Childhood (Baby–Top)', levels: ['Baby Class', 'Middle Class', 'Top Class'] },
  ...CLASS_LEVEL_PRESETS,
]

export function GlobalSchoolSetup({
  open,
  isFirstRun = false,
  onClose,
  onComplete,
}: GlobalSchoolSetupProps) {
  const { school, updateSchool } = useSchoolConfig()

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [schoolName, setSchoolName] = useState(school.schoolName)
  const [shortCode, setShortCode] = useState(school.shortCode)
  const [motto, setMotto] = useState(school.motto)
  const [editionScope, setEditionScope] = useState<EditionScope>(school.editionScope)
  const [institutionType, setInstitutionType] = useState<InstitutionType>(school.institutionType)
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(school.currencyCode)
  const [sessionType, setSessionType] = useState<SessionType>(school.sessionType)
  const [currentSession, setCurrentSession] = useState(school.currentSession)
  const [autoRollover, setAutoRollover] = useState(
    school.enrollmentPolicy.autoRolloverOnNewTerm ?? true
  )
  const [gradingPluginId, setGradingPluginId] = useState<GradingPluginId>(school.gradingPluginId)
  const [passMark, setPassMark] = useState(school.passMark)
  const [classLevelsText, setClassLevelsText] = useState(school.classLevels.join(', '))
  const [cohortSingular, setCohortSingular] = useState(school.terminology.cohortSingular)
  const [cohortPlural, setCohortPlural] = useState(school.terminology.cohortPlural)
  const [learnerPlural, setLearnerPlural] = useState(school.terminology.learnerPlural)

  const sessionOptions = useMemo(() => getSessionOptions(sessionType), [sessionType])
  const gradingList = useMemo(() => Object.values(GRADING_PLUGINS), [])
  const selectedPlugin = GRADING_PLUGINS[gradingPluginId] ?? gradingList[0]!

  const handleSelectEdition = (card: (typeof EDITION_CARDS)[number]) => {
    setEditionScope(card.scope)
    setInstitutionType(card.institutionType)
    setClassLevelsText(card.defaultLevels.join(', '))
    setGradingPluginId(card.defaultPlugin)
    setSessionType(card.defaultSessionType)
    const opts = getSessionOptions(card.defaultSessionType)
    if (opts[0]) setCurrentSession(opts[0])
    setAutoRollover(card.scope !== 'higher_ed')
    if (card.scope === 'primary' || card.scope === 'early_childhood') {
      setLearnerPlural('Pupils')
      setCohortSingular('Class')
      setCohortPlural('Classes')
    } else if (card.scope === 'higher_ed') {
      setLearnerPlural('Students')
      setCohortSingular('Programme')
      setCohortPlural('Programmes')
    } else {
      setLearnerPlural('Students')
      setCohortSingular('Class')
      setCohortPlural('Classes')
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const parsedLevels = classLevelsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const finalLevels = parsedLevels.length > 0 ? parsedLevels : school.classLevels
    const cadence: EnrollmentCadence =
      sessionType === '2 Semesters'
        ? 'semesterly'
        : sessionType === '4 Quarters'
          ? 'quarterly'
          : 'termly'

    const activeFilter =
      editionScope === 'institution_suite'
        ? school.activeLevelFilter === 'all'
          ? 'secondary'
          : school.activeLevelFilter
        : editionScope

    updateSchool({
      schoolName: schoolName.trim() || school.schoolName,
      shortCode: (shortCode.trim() || school.shortCode).toUpperCase().slice(0, 5),
      motto: motto.trim() || school.motto,
      editionScope,
      institutionType,
      activeLevelFilter: activeFilter,
      currencyCode,
      sessionType,
      currentSession,
      gradingPluginId,
      passMark: Math.min(90, Math.max(20, Number(passMark) || 50)),
      classLevels: finalLevels,
      terminology: {
        ...school.terminology,
        learnerPlural: learnerPlural.trim() || school.terminology.learnerPlural,
        cohortSingular: cohortSingular.trim() || school.terminology.cohortSingular,
        cohortPlural: cohortPlural.trim() || school.terminology.cohortPlural,
      },
      enrollmentPolicy: {
        ...school.enrollmentPolicy,
        cadence,
        autoRolloverOnNewTerm: autoRollover,
      },
    })

    onComplete(
      `${schoolName.trim() || school.schoolName} configured (${currencyCode} · ${sessionType} · ${selectedPlugin.name}).`
    )
  }

  const stepsMeta = [
    { num: 1 as const, label: 'School & Edition', icon: Building2 },
    { num: 2 as const, label: 'Currency & Period', icon: Coins },
    { num: 3 as const, label: 'Grading Scale', icon: Award },
    { num: 4 as const, label: 'Class Labels', icon: Layers },
  ]

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <SlidersHorizontal className="h-4 w-4 text-[var(--color-accent)]" />
            Global School Setup
          </DialogTitle>
          <DialogDescription>
            {isFirstRun
              ? 'Configure your school name, edition, currency, study period, grading policy, and class labels before getting started.'
              : 'Update core institutional policies across your active school workspace.'}
          </DialogDescription>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {stepsMeta.map((s) => {
            const Icon = s.icon
            const active = step === s.num
            const done = step > s.num
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                className={cn(
                  'flex items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 py-2 text-left text-[11px] font-medium transition-colors',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : done
                      ? 'border-emerald-200 bg-[#DCFCE7]/50 text-[#15803D]'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] text-[var(--color-muted)]'
                )}
              >
                {done ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Icon className="h-3.5 w-3.5 shrink-0" />}
                <span className="truncate">{s.label}</span>
              </button>
            )
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {step === 1 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="sm:col-span-3">
                  <label className="mb-1 block font-semibold">School / Institution Name *</label>
                  <input
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g. Greenhill Academy Kampala"
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Short Code</label>
                  <input
                    maxLength={5}
                    value={shortCode}
                    onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                    placeholder="GHA"
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">School Motto / Tagline</label>
                <input
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  placeholder="e.g. Excellence & Integrity"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-semibold">School Edition</label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {EDITION_CARDS.map((card) => {
                    const selected = editionScope === card.scope
                    return (
                      <button
                        key={card.scope}
                        type="button"
                        onClick={() => handleSelectEdition(card)}
                        className={cn(
                          'rounded-[var(--radius-md)] border p-2.5 text-left transition-colors',
                          selected
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60'
                            : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] hover:bg-[var(--color-surface-muted)]'
                        )}
                      >
                        <p className="font-bold text-[var(--color-ink)]">{card.label}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">{card.subtitle}</p>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Operating Currency</label>
                  <select
                    value={currencyCode}
                    onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3"
                  >
                    {(Object.keys(CURRENCY_CONFIGS) as CurrencyCode[]).map((code) => (
                      <option key={code} value={code}>
                        {CURRENCY_CONFIGS[code].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Period of Study (Academic Cadence)</label>
                  <select
                    value={sessionType}
                    onChange={(e) => {
                      const nextType = e.target.value as SessionType
                      setSessionType(nextType)
                      const nextOpts = getSessionOptions(nextType)
                      if (nextOpts[0]) setCurrentSession(nextOpts[0])
                    }}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3"
                  >
                    <option value="3 Terms">3 Terms per Year (3-month terms)</option>
                    <option value="2 Semesters">2 Semesters per Year</option>
                    <option value="4 Quarters">4 Quarters per Year</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Active Study Period</label>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[var(--color-accent)]" />
                  <select
                    value={currentSession}
                    onChange={(e) => setCurrentSession(e.target.value)}
                    className="h-9 flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3"
                  >
                    {sessionOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={autoRollover}
                  onChange={(e) => setAutoRollover(e.target.checked)}
                />
                <div>
                  <p className="font-semibold text-[var(--color-ink)]">
                    Automatically enroll active learners into the next term
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                    Active/available learners are rolled forward with their consistent core subjects (and prior electives where applicable) when a new term begins.
                  </p>
                </div>
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Grading System</label>
                  <select
                    value={gradingPluginId}
                    onChange={(e) => setGradingPluginId(e.target.value as GradingPluginId)}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3"
                  >
                    {gradingList.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Pass Mark (%)</label>
                  <input
                    type="number"
                    min={20}
                    max={90}
                    value={passMark}
                    onChange={(e) => setPassMark(Number(e.target.value))}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                  />
                </div>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
                <p className="font-semibold text-[var(--color-ink)]">{selectedPlugin.name}</p>
                <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                  {selectedPlugin.description}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selectedPlugin.bands.slice(0, 6).map((b) => (
                    <span
                      key={b.grade}
                      className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--color-body)]"
                    >
                      {b.grade}: {b.min}–{b.max}% ({b.points})
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block font-semibold">Quick Class Labeling Presets</label>
                <div className="flex flex-wrap gap-1.5">
                  {EXTRA_CLASS_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setClassLevelsText(preset.levels.join(', '))}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-ink)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">
                  Class Labels (comma-separated, in progression order)
                </label>
                <input
                  required
                  value={classLevelsText}
                  onChange={(e) => setClassLevelsText(e.target.value)}
                  placeholder="e.g. P.1, P.2, P.3, P.4, P.5, P.6, P.7"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold">Learner Label (Plural)</label>
                  <input
                    value={learnerPlural}
                    onChange={(e) => setLearnerPlural(e.target.value)}
                    placeholder="Pupils / Students"
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Class Label (Singular)</label>
                  <input
                    value={cohortSingular}
                    onChange={(e) => setCohortSingular(e.target.value)}
                    placeholder="Class / Form / Programme"
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Class Label (Plural)</label>
                  <input
                    value={cohortPlural}
                    onChange={(e) => setCohortPlural(e.target.value)}
                    placeholder="Classes / Forms / Programmes"
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between border-t border-[var(--color-border-subtle)] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)]"
            >
              {isFirstRun ? 'Skip for now (Use Defaults)' : 'Cancel'}
            </button>

            <div className="flex items-center gap-2">
              {step > 1 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                >
                  Back
                </Button>
              )}
              {step < 4 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
                >
                  Next
                </Button>
              ) : (
                <Button type="submit" size="sm" variant="primary">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Save Global Setup
                </Button>
              )}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
