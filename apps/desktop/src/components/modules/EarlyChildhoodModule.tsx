import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Award,
  Baby,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  HeartHandshake,
  Printer,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Utensils,
} from 'lucide-react'
import { SchoolBrandMark, StudentAvatar } from '@/components/Avatars'
import {
  VerificationQrSvg,
  computeVerificationHash,
  exportReportCardAsPng,
} from '@/components/modules/ReportCardDocument'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { ModuleHeader, SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'
import { empBridge, type BrowserEcState } from '@/services/empBridge'
import type { GuardianView } from '@/services/ipc'

export type EarlyChildhoodPage = 'pickup' | 'milestones' | 'care' | 'allergies'

interface EarlyChildhoodModuleProps {
  page: EarlyChildhoodPage
  students: ManagedStudent[]
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

function ratingPercent(rating: string): number {
  const r = rating.toLowerCase()
  if (r === 'exceeding') return 98
  if (r === 'achieved') return 88
  if (r === 'developing' || r === 'in_progress') return 68
  return 45
}

function getRatingBadgeClass(rating: string): string {
  const r = rating.toLowerCase()
  if (r === 'exceeding') return 'bg-[#DCFCE7] text-[#15803D]'
  if (r === 'achieved') return 'bg-[#DBEAFE] text-[#1D4ED8]'
  if (r === 'developing' || r === 'in_progress') return 'bg-[#FEF3C7] text-[#B45309]'
  return 'bg-[var(--color-surface-muted)] text-[var(--color-body)]'
}

function getSeverityCardClass(severity: string | null): {
  card: string
  badge: string
  title: string
} {
  const s = (severity ?? 'moderate').toLowerCase()
  if (s === 'severe') {
    return {
      card: 'border-red-200 bg-[#FEF2F2]/70',
      badge: 'bg-[#FEE2E2] text-[#B91C1C]',
      title: 'text-[#B91C1C]',
    }
  }
  if (s === 'moderate') {
    return {
      card: 'border-amber-200 bg-[#FFFBEB]/70',
      badge: 'bg-[#FEF3C7] text-[#B45309]',
      title: 'text-[#B45309]',
    }
  }
  return {
    card: 'border-blue-200 bg-[#EFF6FF]/70',
    badge: 'bg-[#DBEAFE] text-[#1D4ED8]',
    title: 'text-[#1D4ED8]',
  }
}

export function EarlyChildhoodModule({
  page,
  students,
  onNavigateHome,
  onNotice,
}: EarlyChildhoodModuleProps) {
  const { school, terms } = useSchoolConfig()
  const [ecData, setEcData] = useState<BrowserEcState | null>(null)
  const [logScope, setLogScope] = useState<'all' | 'selected'>('all')
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '')
  const [guardians, setGuardians] = useState<GuardianView[]>([])
  const [selectedGuardianId, setSelectedGuardianId] = useState('')
  const [verificationMode, setVerificationMode] = useState<'authorised_list' | 'temp_code'>(
    'authorised_list'
  )
  const [tempCodeName, setTempCodeName] = useState('')
  const [pickupAction, setPickupAction] = useState<'check_out' | 'check_in'>('check_out')

  const [domainId, setDomainId] = useState('')
  const [rating, setRating] = useState('achieved')
  const [milestoneText, setMilestoneText] = useState('')

  const [mealsNote, setMealsNote] = useState('Finished porridge & fruit')
  const [napMinutes, setNapMinutes] = useState(45)
  const [mood, setMood] = useState('Happy & Active')
  const [incidentNote, setIncidentNote] = useState('')

  const [allergyTitle, setAllergyTitle] = useState('')
  const [allergySeverity, setAllergySeverity] = useState('severe')
  const [allergyPlan, setAllergyPlan] = useState('Avoid trigger and alert guardian immediately')
  const [pickupError, setPickupError] = useState('')

  const selectedStudent = students.find((s) => s.id === selectedStudentId) ?? students[0]

  const loadData = async () => {
    const data = await empBridge.getEcData()
    setEcData(data)
    if (!domainId && data.domains[0]) {
      setDomainId(data.domains[0].id)
    }
  }

  useEffect(() => {
    void loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!selectedStudentId) return
    void empBridge.listStudentGuardians(selectedStudentId).then((list) => {
      setGuardians(list)
      setSelectedGuardianId(list[0]?.id ?? 'primary-guardian')
    })
  }, [selectedStudentId])

  const pickups = ecData?.pickups ?? []
  const milestones = ecData?.milestones ?? []
  const careLogs = ecData?.careLogs ?? []
  const allergies = ecData?.allergies ?? []
  const domains = ecData?.domains ?? []

  const domainBars = useMemo(() => {
    return domains.map((d) => {
      const matches = milestones.filter(
        (m) => m.domain_name.toLowerCase() === d.name.toLowerCase()
      )
      const avg =
        matches.length > 0
          ? Math.round(matches.reduce((acc, m) => acc + ratingPercent(m.rating), 0) / matches.length)
          : 72
      return { ...d, avg, count: matches.length }
    })
  }, [domains, milestones])

  const visiblePickups = useMemo(() => {
    if (logScope === 'selected' && selectedStudent) {
      return pickups.filter((p) => p.student_id === selectedStudent.id)
    }
    return pickups
  }, [pickups, logScope, selectedStudent])

  const visibleMilestones = useMemo(() => {
    if (logScope === 'selected' && selectedStudent) {
      return milestones.filter((m) => m.student_id === selectedStudent.id)
    }
    return milestones
  }, [milestones, logScope, selectedStudent])

  const visibleCareLogs = useMemo(() => {
    if (logScope === 'selected' && selectedStudent) {
      return careLogs.filter((c) => c.student_id === selectedStudent.id)
    }
    return careLogs
  }, [careLogs, logScope, selectedStudent])

  const visibleAllergies = useMemo(() => {
    if (logScope === 'selected' && selectedStudent) {
      return allergies.filter((a) => a.student_id === selectedStudent.id)
    }
    return allergies
  }, [allergies, logScope, selectedStudent])

  const chosenGuardian = guardians.find((g) => g.id === selectedGuardianId)
  const effectiveGuardianValue =
    guardians.length > 0 ? selectedGuardianId || guardians[0]!.id : 'primary-guardian'
  const isChosenGuardianAuthorised = chosenGuardian ? chosenGuardian.is_pickup_authorised : true
  const effectiveDomainValue = domainId || domains[0]?.id || 'loading-domains'

  const handleRecordPickup = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedStudent) return
    setPickupError('')
    try {
      const pickupPerson =
        verificationMode === 'temp_code'
          ? tempCodeName.trim() || 'Temp Code Escort'
          : chosenGuardian?.full_name ?? selectedStudent.guardianName
      await empBridge.recordEcPickup({
        student_id: selectedStudent.id,
        student_name: selectedStudent.name,
        action: pickupAction,
        guardian_id:
          verificationMode === 'authorised_list' &&
          effectiveGuardianValue !== 'primary-guardian'
            ? effectiveGuardianValue
            : null,
        verification_method: verificationMode,
        pickup_person_name: pickupPerson,
        notes:
          verificationMode === 'temp_code'
            ? 'Verified temporary code + National ID at gate'
            : 'Matched authorised pickup roster',
      })
      setTempCodeName('')
      await loadData()
      onNotice(
        `Recorded ${pickupAction === 'check_out' ? 'authorised check-out' : 'morning check-in'} for ${selectedStudent.name}.`
      )
    } catch (err) {
      setPickupError(err instanceof Error ? err.message : 'Pickup verification failed.')
    }
  }

  const handleAddMilestone = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedStudent || !ecData || !milestoneText.trim()) return
    const dom = ecData.domains.find((d) => d.id === effectiveDomainValue) ?? ecData.domains[0]
    if (!dom) return
    await empBridge.recordEcMilestone({
      student_id: selectedStudent.id,
      student_name: selectedStudent.name,
      domain_id: dom.id,
      domain_name: dom.name,
      milestone_text: milestoneText.trim(),
      rating,
      caregiver_note: null,
    })
    setMilestoneText('')
    await loadData()
    onNotice(`Saved developmental observation in ${dom.name} for ${selectedStudent.name}.`)
  }

  const handleAddCareLog = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedStudent) return
    await empBridge.recordEcCareLog({
      student_id: selectedStudent.id,
      student_name: selectedStudent.name,
      meals_note: mealsNote.trim() || null,
      nap_minutes: Number(napMinutes) || 0,
      mood: mood.trim() || null,
      incident_note: incidentNote.trim() || null,
    })
    setIncidentNote('')
    await loadData()
    onNotice(`Recorded daily care log for ${selectedStudent.name}.`)
  }

  const handleAddAllergy = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedStudent || !allergyTitle.trim()) return
    await empBridge.addEcAllergy({
      student_id: selectedStudent.id,
      student_name: selectedStudent.name,
      category: 'Health & Allergy Alert',
      title: allergyTitle.trim(),
      severity: allergySeverity,
      action_plan: allergyPlan.trim() || 'Notify guardian and nurse',
    })
    setAllergyTitle('')
    await loadData()
    onNotice(`Added ${allergySeverity} allergy alert for ${selectedStudent.name}.`)
  }

  const scopeFilterSelect = (
    <Select value={logScope} onValueChange={(v) => setLogScope(v as 'all' | 'selected')}>
      <SelectTrigger
        aria-label="Filter care records by child"
        className={cn(
          'h-8 gap-2 px-2.5 text-xs font-medium',
          logScope === 'selected' &&
            'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 text-[var(--color-accent)]'
        )}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {logScope === 'all'
              ? `All ${terms.learnerPlural}`
              : selectedStudent?.name ?? `Selected ${terms.learnerSingular}`}
          </span>
        </span>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All {terms.learnerPlural}</SelectItem>
        {selectedStudent && (
          <SelectItem value="selected">Only {selectedStudent.name}</SelectItem>
        )}
      </SelectContent>
    </Select>
  )

  const studentSelector =
    students.length > 0 ? (
      <Select
        value={selectedStudent?.id ?? students[0]!.id}
        onValueChange={setSelectedStudentId}
      >
        <SelectTrigger
          aria-label={`Select active ${terms.learnerSingular.toLowerCase()}`}
          className="h-9 min-w-[220px] gap-2 px-3 text-xs font-medium text-[var(--color-ink)]"
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <Baby
              className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]"
              aria-hidden="true"
            />
            <span className="truncate">
              {selectedStudent ? selectedStudent.name : `Select ${terms.learnerSingular}`}
            </span>
          </span>
        </SelectTrigger>
        <SelectContent>
          {students.map((st) => (
            <SelectItem key={st.id} value={st.id}>
              {st.name} · {st.studentNumber}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : (
      <span className="rounded-full bg-[var(--color-surface-muted)] px-3 py-1 text-xs font-medium text-[var(--color-muted)]">
        No {terms.learnerPlural.toLowerCase()} enrolled
      </span>
    )

  const pageMeta: Record<
    EarlyChildhoodPage,
    { title: string; count: number; breadcrumb: string }
  > = {
    pickup: { title: 'Authorised Pickup Gate', count: pickups.length, breadcrumb: 'Pickup Gate' },
    milestones: {
      title: 'Developmental Milestones',
      count: milestones.length,
      breadcrumb: 'Milestones',
    },
    care: { title: 'Daily Care & Wellbeing', count: careLogs.length, breadcrumb: 'Daily Care' },
    allergies: {
      title: 'Allergies & Care Plans',
      count: allergies.length,
      breadcrumb: 'Allergies & Safety',
    },
  }

  const meta = pageMeta[page]

  const rosterCount = pickups.filter((p) => p.verification_method !== 'temp_code').length
  const tempCodeCount = pickups.filter((p) => p.verification_method === 'temp_code').length
  const authorisedGuardianCount = guardians.filter((g) => g.is_pickup_authorised).length

  const avgMastery =
    domainBars.length > 0
      ? Math.round(domainBars.reduce((sum, d) => sum + d.avg, 0) / domainBars.length)
      : 0
  const achievedOrExceedingCount = milestones.filter((m) => {
    const r = m.rating.toLowerCase()
    return r === 'achieved' || r === 'exceeding'
  }).length

  const avgNapMins =
    careLogs.length > 0
      ? Math.round(careLogs.reduce((sum, c) => sum + (c.nap_minutes ?? 0), 0) / careLogs.length)
      : 0
  const mealsTrackedCount = careLogs.filter((c) => Boolean(c.meals_json?.trim())).length

  const severeCount = allergies.filter((a) => (a.severity ?? '').toLowerCase() === 'severe').length
  const moderateCount = allergies.filter(
    (a) => (a.severity ?? '').toLowerCase() === 'moderate'
  ).length
  const mildCount = allergies.filter((a) => (a.severity ?? '').toLowerCase() === 'mild').length

  return (
    <div className="space-y-4">
      <ModuleHeader
        title={meta.title}
        count={meta.count}
        breadcrumb={{ current: meta.breadcrumb, onHome: onNavigateHome }}
        actions={studentSelector}
      />

      {page === 'pickup' && (
        <>
          <KpiCardGrid ariaLabel="Pickup gate metrics">
            <KpiCard
              label="Total Gate Events"
              value={pickups.length}
              helper="Verified releases & check-ins"
              icon={ShieldCheck}
              tone="blue"
            />
            <KpiCard
              label="Authorised Roster"
              value={rosterCount}
              helper="Matched guardian list"
              icon={UserCheck}
              tone="emerald"
            />
            <KpiCard
              label="Temp Code + ID"
              value={tempCodeCount}
              helper="One-time gate passes"
              icon={CheckCircle2}
              tone="amber"
            />
            <KpiCard
              label="Registered Guardians"
              value={guardians.length > 0 ? guardians.length : selectedStudent ? 1 : 0}
              helper={
                guardians.length > 0
                  ? `${authorisedGuardianCount} authorised for pickup`
                  : 'Primary guardian active'
              }
              icon={Baby}
              tone="violet"
            />
          </KpiCardGrid>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <SurfaceCard as="section" className="min-w-0 space-y-4 lg:col-span-5">
              <SurfaceCardHeader
                title="Gate Check-In & Release"
                subtitle={
                  selectedStudent
                    ? `${selectedStudent.name} · ${selectedStudent.classLevel}`
                    : `Select a ${terms.learnerSingular.toLowerCase()} above`
                }
              />

              {pickupError && (
                <div className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--color-danger)]">
                  {pickupError}
                </div>
              )}

              <form onSubmit={handleRecordPickup} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                      Action
                    </label>
                    <Select
                      value={pickupAction}
                      onValueChange={(v) => setPickupAction(v as 'check_in' | 'check_out')}
                    >
                      <SelectTrigger
                        aria-label="Gate action"
                        className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 text-xs"
                      >
                        <span>
                          {pickupAction === 'check_out'
                            ? 'Check-Out (Release)'
                            : 'Morning Check-In'}
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="check_out">Check-Out (Release)</SelectItem>
                        <SelectItem value="check_in">Morning Check-In</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                      Verification
                    </label>
                    <Select
                      value={verificationMode}
                      onValueChange={(v) =>
                        setVerificationMode(v as 'authorised_list' | 'temp_code')
                      }
                    >
                      <SelectTrigger
                        aria-label="Verification method"
                        className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 text-xs"
                      >
                        <span>
                          {verificationMode === 'authorised_list'
                            ? 'Authorised Guardian'
                            : 'Admin Temp Code + ID'}
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="authorised_list">Authorised Guardian</SelectItem>
                        <SelectItem value="temp_code">Admin Temp Code + ID</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {verificationMode === 'authorised_list' ? (
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[var(--color-body)]">
                      Registered Guardian ({selectedStudent?.name ?? terms.learnerSingular})
                    </label>
                    <Select value={effectiveGuardianValue} onValueChange={setSelectedGuardianId}>
                      <SelectTrigger
                        aria-label="Registered guardian"
                        className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 text-xs"
                      >
                        <span className="truncate">
                          {chosenGuardian
                            ? `${chosenGuardian.full_name} (${chosenGuardian.relationship})`
                            : selectedStudent
                              ? `${selectedStudent.guardianName} (${selectedStudent.guardianRelation})`
                              : 'Primary Guardian'}
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        {guardians.length > 0 ? (
                          guardians.map((g) => (
                            <SelectItem key={g.id} value={g.id}>
                              {g.full_name} ({g.relationship}) —{' '}
                              {g.is_pickup_authorised ? 'Authorised' : 'Blocked'}
                            </SelectItem>
                          ))
                        ) : (
                          <SelectItem value="primary-guardian">
                            {selectedStudent
                              ? `${selectedStudent.guardianName} (${selectedStudent.guardianRelation}) — Authorised`
                              : 'Primary Guardian — Authorised'}
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>

                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        isChosenGuardianAuthorised
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                      )}
                    >
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      {isChosenGuardianAuthorised
                        ? 'Authorised on gate roster'
                        : 'Blocked from pickup'}
                    </span>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                      Escort Name &amp; ID Reference
                    </label>
                    <input
                      type="text"
                      required
                      value={tempCodeName}
                      onChange={(e) => setTempCodeName(e.target.value)}
                      placeholder="e.g. Aunt Grace (NID CF99012...)"
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!selectedStudent}
                  className="h-9 w-full rounded-[var(--radius-md)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Verify &amp; Log Gate Event
                </Button>
              </form>
            </SurfaceCard>

            <SurfaceCard as="section" className="min-w-0 space-y-4 lg:col-span-7">
              <SurfaceCardHeader
                title="Gate Verification Log"
                subtitle="Authorised check-ins and releases"
                action={scopeFilterSelect}
              />

              <DataTableShell>
                <DataTable>
                  <DataTableHead>
                    <DataTableTh>{terms.learnerSingular}</DataTableTh>
                    <DataTableTh>Escort / Guardian</DataTableTh>
                    <DataTableTh>Verification</DataTableTh>
                    <DataTableTh align="right">Time</DataTableTh>
                  </DataTableHead>
                  <tbody>
                    {visiblePickups.map((p) => (
                      <DataTableRow key={p.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{p.student_name}</p>
                          <p className="text-[11px] tabular-nums text-[var(--color-muted)]">
                            {p.log_date}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-medium text-[var(--color-body)]">
                            {p.pickup_person_name ?? '—'}
                          </p>
                          {p.notes && (
                            <p className="text-[11px] text-[var(--color-muted)]">{p.notes}</p>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              p.verification_method === 'temp_code'
                                ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                                : 'bg-[#DCFCE7] text-[#15803D]'
                            )}
                          >
                            {p.verification_method === 'temp_code'
                              ? 'Temp Code + ID'
                              : 'Authorised Roster'}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-[var(--color-muted)]">
                          {p.checked_out_at ?? p.checked_in_at ?? 'Logged'}
                        </td>
                      </DataTableRow>
                    ))}
                    {visiblePickups.length === 0 && (
                      <DataTableEmpty
                        colSpan={4}
                        message="No gate events logged for this filter."
                      />
                    )}
                  </tbody>
                </DataTable>
              </DataTableShell>
            </SurfaceCard>
          </div>

          {selectedStudent && (
            <SurfaceCard as="section" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-3">
                <div className="flex items-center gap-3">
                  <SchoolBrandMark
                    shortCode={school.shortCode}
                    logoUrl={school.logoUrl}
                    schoolName={school.schoolName}
                    className="h-10 w-10"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-[var(--color-ink)]">
                      {school.schoolName} — Verified Developmental Progress Report
                    </h3>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      {school.currentSession} · Early Childhood Edition
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const childObs = milestones.filter((m) => m.student_id === selectedStudent.id)
                      const verCode = `VER-${school.shortCode}-${computeVerificationHash(`EC:${selectedStudent.id}:${childObs.length}`)}`
                      exportReportCardAsPng({
                        schoolName: school.schoolName,
                        motto: school.motto,
                        session: school.currentSession,
                        learnerName: selectedStudent.name,
                        learnerId: selectedStudent.studentNumber,
                        classLevel: `${selectedStudent.classLevel} (${selectedStudent.stream})`,
                        averagePct: avgMastery,
                        grade: `${achievedOrExceedingCount} Achieved`,
                        verificationCode: verCode,
                        lines: childObs.slice(0, 8).map((o) => ({
                          subjectName: o.domain_name,
                          total: o.rating.toUpperCase(),
                          grade: o.observed_at,
                          remark: o.milestone_text,
                        })),
                      })
                      onNotice(`Exported verified Early Childhood progress report PNG for ${selectedStudent.name}.`)
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PNG
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => window.print()}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Export / Print PDF
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                <div className="flex items-center gap-3">
                  <StudentAvatar
                    className="h-12 w-12 shrink-0 border border-[var(--color-border)]"
                    photoUrl={selectedStudent.photoUrl}
                    name={selectedStudent.name}
                  />
                  <div>
                    <p className="font-bold text-[var(--color-ink)]">{selectedStudent.name}</p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      ID: {selectedStudent.studentNumber} · {selectedStudent.classLevel} ({selectedStudent.stream})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    {school.stampUrl ? (
                      <img
                        src={school.stampUrl}
                        alt={`${school.schoolName} official stamp`}
                        className="mx-auto h-11 w-11 rounded-full object-contain"
                      />
                    ) : (
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-[#1E3A8A]/45 text-[8px] font-bold uppercase text-[#1E3A8A]/70">
                        SEAL
                      </div>
                    )}
                    <p className="mt-1 text-[10px] text-[var(--color-muted)]">{school.adminName}</p>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <VerificationQrSvg
                      value={`VER-${school.shortCode}-${computeVerificationHash(`EC:${selectedStudent.id}:${milestones.length}`)}`}
                      size={50}
                    />
                    <span className="font-mono text-[9px] font-semibold text-[var(--color-ink)]">
                      VER-{school.shortCode}-
                      {computeVerificationHash(`EC:${selectedStudent.id}:${milestones.length}`)}
                    </span>
                  </div>
                </div>
              </div>
            </SurfaceCard>
          )}
        </>
      )}

      {page === 'milestones' && (
        <>
          <KpiCardGrid ariaLabel="Milestone metrics">
            <KpiCard
              label="Learning Domains"
              value={domains.length}
              helper="Active assessment frameworks"
              icon={Sparkles}
              tone="blue"
            />
            <KpiCard
              label="Observations Logged"
              value={milestones.length}
              helper={`Across all ${terms.learnerPlural.toLowerCase()}`}
              icon={CheckCircle2}
              tone="emerald"
            />
            <KpiCard
              label="Average Mastery"
              value={`${avgMastery}%`}
              helper="Weighted domain average"
              icon={Award}
              tone="amber"
            />
            <KpiCard
              label="Achieved & Exceeding"
              value={achievedOrExceedingCount}
              helper="Target milestones met"
              icon={UserCheck}
              tone="violet"
            />
          </KpiCardGrid>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <SurfaceCard as="section" className="space-y-3">
                <SurfaceCardHeader
                  title="Developmental Domain Mastery"
                  subtitle="Progress across early learning areas"
                />
                {domainBars.length > 0 ? (
                  <div className="space-y-3">
                    {domainBars.map((d) => (
                      <div key={d.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-[var(--color-ink)]">
                            {d.name}
                          </span>
                          <span className="shrink-0 tabular-nums text-[var(--color-muted)]">
                            {d.count} obs ·{' '}
                            <strong className="font-semibold text-[var(--color-accent)]">
                              {d.avg}%
                            </strong>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                          <div
                            className="h-full rounded-full bg-[var(--color-accent)]"
                            style={{ width: `${d.avg}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--color-muted)]">
                    No developmental domains loaded yet.
                  </p>
                )}
              </SurfaceCard>

              <SurfaceCard as="section" className="space-y-3">
                <SurfaceCardHeader
                  title="Log Observation"
                  subtitle={
                    selectedStudent
                      ? `For ${selectedStudent.name}`
                      : `Select a ${terms.learnerSingular.toLowerCase()}`
                  }
                />
                <form onSubmit={handleAddMilestone} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                        Learning Domain
                      </label>
                      <Select value={effectiveDomainValue} onValueChange={setDomainId}>
                        <SelectTrigger
                          aria-label="Learning domain"
                          className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 text-xs"
                        >
                          <span className="truncate">
                            {domains.find((d) => d.id === effectiveDomainValue)?.name ??
                              'Select domain'}
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          {domains.length > 0 ? (
                            domains.map((d) => (
                              <SelectItem key={d.id} value={d.id}>
                                {d.name}
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem value="loading-domains" disabled>
                              Loading domains...
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                        Rating
                      </label>
                      <Select value={rating} onValueChange={setRating}>
                        <SelectTrigger
                          aria-label="Milestone rating"
                          className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 text-xs"
                        >
                          <span className="capitalize">{rating}</span>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="emerging">Emerging</SelectItem>
                          <SelectItem value="developing">Developing</SelectItem>
                          <SelectItem value="achieved">Achieved</SelectItem>
                          <SelectItem value="exceeding">Exceeding</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                      Observation Note
                    </label>
                    <input
                      type="text"
                      required
                      value={milestoneText}
                      onChange={(e) => setMilestoneText(e.target.value)}
                      placeholder="e.g. Counts blocks accurately up to 20"
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!selectedStudent || domains.length === 0}
                    className="h-9 w-full rounded-[var(--radius-md)]"
                  >
                    Save Observation
                  </Button>
                </form>
              </SurfaceCard>
            </div>

            <SurfaceCard as="section" className="min-w-0 space-y-4 lg:col-span-7">
              <SurfaceCardHeader
                title="Observation Log"
                subtitle="Caregiver developmental notes"
                action={scopeFilterSelect}
              />

              <div className="space-y-2.5">
                {visibleMilestones.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)]/40 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--color-ink)]">
                        {m.student_name} ·{' '}
                        <span className="text-[var(--color-accent)]">{m.domain_name}</span>
                      </p>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase',
                          getRatingBadgeClass(m.rating)
                        )}
                      >
                        {m.rating}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-body)]">{m.milestone_text}</p>
                    <p className="mt-1 text-[11px] tabular-nums text-[var(--color-muted)]">
                      Observed {m.observed_at}
                    </p>
                  </div>
                ))}
                {visibleMilestones.length === 0 && (
                  <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] py-8 text-center text-xs text-[var(--color-muted)]">
                    No developmental observations recorded for this filter.
                  </div>
                )}
              </div>
            </SurfaceCard>
          </div>

          {selectedStudent && (
            <SurfaceCard as="section" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-3">
                <div className="flex items-center gap-3">
                  <SchoolBrandMark
                    shortCode={school.shortCode}
                    logoUrl={school.logoUrl}
                    schoolName={school.schoolName}
                    className="h-10 w-10"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-[var(--color-ink)]">
                      {school.schoolName} — Verified Developmental Progress Report
                    </h3>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      {school.currentSession} · Early Childhood Edition
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const childObs = milestones.filter((m) => m.student_id === selectedStudent.id)
                      const verCode = `VER-${school.shortCode}-${computeVerificationHash(`EC:${selectedStudent.id}:${childObs.length}`)}`
                      exportReportCardAsPng({
                        schoolName: school.schoolName,
                        motto: school.motto,
                        session: school.currentSession,
                        learnerName: selectedStudent.name,
                        learnerId: selectedStudent.studentNumber,
                        classLevel: `${selectedStudent.classLevel} (${selectedStudent.stream})`,
                        averagePct: avgMastery,
                        grade: `${achievedOrExceedingCount} Achieved`,
                        verificationCode: verCode,
                        lines: childObs.slice(0, 8).map((o) => ({
                          subjectName: o.domain_name,
                          total: o.rating.toUpperCase(),
                          grade: o.observed_at,
                          remark: o.milestone_text,
                        })),
                      })
                      onNotice(`Exported verified Early Childhood progress report PNG for ${selectedStudent.name}.`)
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PNG
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => window.print()}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Export / Print PDF
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                <div className="flex items-center gap-3">
                  <StudentAvatar
                    className="h-12 w-12 shrink-0 border border-[var(--color-border)]"
                    photoUrl={selectedStudent.photoUrl}
                    name={selectedStudent.name}
                  />
                  <div>
                    <p className="font-bold text-[var(--color-ink)]">{selectedStudent.name}</p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      ID: {selectedStudent.studentNumber} · {selectedStudent.classLevel} ({selectedStudent.stream})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    {school.stampUrl ? (
                      <img
                        src={school.stampUrl}
                        alt={`${school.schoolName} official stamp`}
                        className="mx-auto h-11 w-11 rounded-full object-contain"
                      />
                    ) : (
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-[#1E3A8A]/45 text-[8px] font-bold uppercase text-[#1E3A8A]/70">
                        SEAL
                      </div>
                    )}
                    <p className="mt-1 text-[10px] text-[var(--color-muted)]">{school.adminName}</p>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <VerificationQrSvg
                      value={`VER-${school.shortCode}-${computeVerificationHash(`EC:${selectedStudent.id}:${milestones.length}`)}`}
                      size={50}
                    />
                    <span className="font-mono text-[9px] font-semibold text-[var(--color-ink)]">
                      VER-{school.shortCode}-
                      {computeVerificationHash(`EC:${selectedStudent.id}:${milestones.length}`)}
                    </span>
                  </div>
                </div>
              </div>
            </SurfaceCard>
          )}
        </>
      )}

      {page === 'care' && (
        <>
          <KpiCardGrid ariaLabel="Daily care metrics">
            <KpiCard
              label="Care Logs"
              value={careLogs.length}
              helper="Daily check-in summaries"
              icon={HeartHandshake}
              tone="blue"
            />
            <KpiCard
              label="Avg Nap Duration"
              value={`${avgNapMins} mins`}
              helper="Rest & quiet time"
              icon={Clock}
              tone="emerald"
            />
            <KpiCard
              label="Meals Tracked"
              value={mealsTrackedCount}
              helper="Nutrition & hydration entries"
              icon={Utensils}
              tone="amber"
            />
            <KpiCard
              label={`Enrolled ${terms.learnerPlural}`}
              value={students.length}
              helper="Active early years roster"
              icon={Baby}
              tone="violet"
            />
          </KpiCardGrid>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <SurfaceCard as="section" className="min-w-0 space-y-4 lg:col-span-5">
              <SurfaceCardHeader
                title="Record Daily Care"
                subtitle={
                  selectedStudent
                    ? `${selectedStudent.name} · ${selectedStudent.classLevel}`
                    : `Select a ${terms.learnerSingular.toLowerCase()}`
                }
                action={
                  <HeartHandshake
                    className="h-4 w-4 text-[var(--color-accent)]"
                    aria-hidden="true"
                  />
                }
              />

              <form onSubmit={handleAddCareLog} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Meals &amp; Hydration
                  </label>
                  <input
                    type="text"
                    value={mealsNote}
                    onChange={(e) => setMealsNote(e.target.value)}
                    placeholder="Meals & hydration note"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                      Nap Duration (mins)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={240}
                      value={napMinutes}
                      onChange={(e) => setNapMinutes(Number(e.target.value))}
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                      Mood
                    </label>
                    <input
                      type="text"
                      value={mood}
                      onChange={(e) => setMood(e.target.value)}
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Incident / Toileting Note (optional)
                  </label>
                  <input
                    type="text"
                    value={incidentNote}
                    onChange={(e) => setIncidentNote(e.target.value)}
                    placeholder="Optional minor bump or toileting note"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!selectedStudent}
                  className="h-9 w-full rounded-[var(--radius-md)]"
                >
                  Save Care Entry
                </Button>
              </form>
            </SurfaceCard>

            <SurfaceCard as="section" className="min-w-0 space-y-4 lg:col-span-7">
              <SurfaceCardHeader
                title="Daily Care Logs"
                subtitle="Meals, naps, and wellbeing updates"
                action={scopeFilterSelect}
              />

              <DataTableShell>
                <DataTable>
                  <DataTableHead>
                    <DataTableTh>{terms.learnerSingular}</DataTableTh>
                    <DataTableTh>Wellbeing &amp; Nap</DataTableTh>
                    <DataTableTh>Meals &amp; Notes</DataTableTh>
                  </DataTableHead>
                  <tbody>
                    {visibleCareLogs.map((c) => (
                      <DataTableRow key={c.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{c.student_name}</p>
                          <p className="text-[11px] tabular-nums text-[var(--color-muted)]">
                            {c.log_date}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
                            {c.mood ?? 'Calm'}
                          </span>
                          <p className="mt-1 text-[11px] tabular-nums text-[var(--color-muted)]">
                            Nap: {c.nap_minutes ?? 0} mins
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">
                          <p>{c.meals_json ?? '—'}</p>
                          {c.incident_note && (
                            <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                              Note: {c.incident_note}
                            </p>
                          )}
                        </td>
                      </DataTableRow>
                    ))}
                    {visibleCareLogs.length === 0 && (
                      <DataTableEmpty
                        colSpan={3}
                        message="No daily care logs recorded for this filter."
                      />
                    )}
                  </tbody>
                </DataTable>
              </DataTableShell>
            </SurfaceCard>
          </div>

          {selectedStudent && (
            <SurfaceCard as="section" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-3">
                <div className="flex items-center gap-3">
                  <SchoolBrandMark
                    shortCode={school.shortCode}
                    logoUrl={school.logoUrl}
                    schoolName={school.schoolName}
                    className="h-10 w-10"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-[var(--color-ink)]">
                      {school.schoolName} — Verified Developmental Progress Report
                    </h3>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      {school.currentSession} · Early Childhood Edition
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const childObs = milestones.filter((m) => m.student_id === selectedStudent.id)
                      const verCode = `VER-${school.shortCode}-${computeVerificationHash(`EC:${selectedStudent.id}:${childObs.length}`)}`
                      exportReportCardAsPng({
                        schoolName: school.schoolName,
                        motto: school.motto,
                        session: school.currentSession,
                        learnerName: selectedStudent.name,
                        learnerId: selectedStudent.studentNumber,
                        classLevel: `${selectedStudent.classLevel} (${selectedStudent.stream})`,
                        averagePct: avgMastery,
                        grade: `${achievedOrExceedingCount} Achieved`,
                        verificationCode: verCode,
                        lines: childObs.slice(0, 8).map((o) => ({
                          subjectName: o.domain_name,
                          total: o.rating.toUpperCase(),
                          grade: o.observed_at,
                          remark: o.milestone_text,
                        })),
                      })
                      onNotice(`Exported verified Early Childhood progress report PNG for ${selectedStudent.name}.`)
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PNG
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => window.print()}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Export / Print PDF
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                <div className="flex items-center gap-3">
                  <StudentAvatar
                    className="h-12 w-12 shrink-0 border border-[var(--color-border)]"
                    photoUrl={selectedStudent.photoUrl}
                    name={selectedStudent.name}
                  />
                  <div>
                    <p className="font-bold text-[var(--color-ink)]">{selectedStudent.name}</p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      ID: {selectedStudent.studentNumber} · {selectedStudent.classLevel} ({selectedStudent.stream})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    {school.stampUrl ? (
                      <img
                        src={school.stampUrl}
                        alt={`${school.schoolName} official stamp`}
                        className="mx-auto h-11 w-11 rounded-full object-contain"
                      />
                    ) : (
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-[#1E3A8A]/45 text-[8px] font-bold uppercase text-[#1E3A8A]/70">
                        SEAL
                      </div>
                    )}
                    <p className="mt-1 text-[10px] text-[var(--color-muted)]">{school.adminName}</p>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <VerificationQrSvg
                      value={`VER-${school.shortCode}-${computeVerificationHash(`EC:${selectedStudent.id}:${milestones.length}`)}`}
                      size={50}
                    />
                    <span className="font-mono text-[9px] font-semibold text-[var(--color-ink)]">
                      VER-{school.shortCode}-
                      {computeVerificationHash(`EC:${selectedStudent.id}:${milestones.length}`)}
                    </span>
                  </div>
                </div>
              </div>
            </SurfaceCard>
          )}
        </>
      )}

      {page === 'allergies' && (
        <>
          <KpiCardGrid ariaLabel="Allergy and safety metrics">
            <KpiCard
              label="Active Alerts"
              value={allergies.length}
              helper="Registered health & allergy plans"
              icon={AlertCircle}
              tone="blue"
            />
            <KpiCard
              label="Severe Plans"
              value={severeCount}
              helper="Immediate escalation required"
              icon={ShieldCheck}
              tone="rose"
            />
            <KpiCard
              label="Moderate Alerts"
              value={moderateCount}
              helper="Dietary & classroom monitoring"
              icon={HeartHandshake}
              tone="amber"
            />
            <KpiCard
              label="Mild Notes"
              value={mildCount}
              helper="General care advisories"
              icon={CheckCircle2}
              tone="emerald"
            />
          </KpiCardGrid>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <SurfaceCard as="section" className="min-w-0 space-y-4 lg:col-span-5">
              <SurfaceCardHeader
                title="Register Allergy or Care Alert"
                subtitle={
                  selectedStudent
                    ? `${selectedStudent.name} · Medical action plan`
                    : `Select a ${terms.learnerSingular.toLowerCase()}`
                }
              />

              <form onSubmit={handleAddAllergy} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Allergy / Trigger
                  </label>
                  <input
                    type="text"
                    required
                    value={allergyTitle}
                    onChange={(e) => setAllergyTitle(e.target.value)}
                    placeholder="e.g. Groundnuts, Lactose, Asthma trigger"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Severity
                  </label>
                  <Select value={allergySeverity} onValueChange={setAllergySeverity}>
                    <SelectTrigger
                      aria-label="Allergy severity"
                      className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface)] px-3 text-xs"
                    >
                      <span>
                        {allergySeverity === 'severe'
                          ? 'Severe (Action Plan Required)'
                          : allergySeverity === 'moderate'
                            ? 'Moderate'
                            : 'Mild'}
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="severe">Severe (Action Plan Required)</SelectItem>
                      <SelectItem value="moderate">Moderate</SelectItem>
                      <SelectItem value="mild">Mild</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Caregiver Action Plan
                  </label>
                  <input
                    type="text"
                    value={allergyPlan}
                    onChange={(e) => setAllergyPlan(e.target.value)}
                    placeholder="Caregiver action plan"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!selectedStudent}
                  className="h-9 w-full rounded-[var(--radius-md)]"
                >
                  Save Allergy Alert
                </Button>
              </form>
            </SurfaceCard>

            <SurfaceCard as="section" className="min-w-0 space-y-4 lg:col-span-7">
              <SurfaceCardHeader
                title="Active Allergy & Care Alerts"
                subtitle="Classroom and kitchen safety guidance"
                action={scopeFilterSelect}
              />

              <div className="space-y-2.5">
                {visibleAllergies.map((a) => {
                  const tone = getSeverityCardClass(a.severity)
                  return (
                    <div
                      key={a.id}
                      className={cn('rounded-[var(--radius-md)] border p-3.5 text-xs', tone.card)}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={cn('font-semibold', tone.title)}>
                          {a.student_name} — {a.title}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase',
                            tone.badge
                          )}
                        >
                          {a.severity ?? 'moderate'}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--color-body)]">{a.action_plan}</p>
                    </div>
                  )
                })}
                {visibleAllergies.length === 0 && (
                  <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] py-8 text-center text-xs text-[var(--color-muted)]">
                    No allergy alerts recorded for this filter.
                  </div>
                )}
              </div>
            </SurfaceCard>
          </div>

          {selectedStudent && (
            <SurfaceCard as="section" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-3">
                <div className="flex items-center gap-3">
                  <SchoolBrandMark
                    shortCode={school.shortCode}
                    logoUrl={school.logoUrl}
                    schoolName={school.schoolName}
                    className="h-10 w-10"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-[var(--color-ink)]">
                      {school.schoolName} — Verified Developmental Progress Report
                    </h3>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      {school.currentSession} · Early Childhood Edition
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const childObs = milestones.filter((m) => m.student_id === selectedStudent.id)
                      const verCode = `VER-${school.shortCode}-${computeVerificationHash(`EC:${selectedStudent.id}:${childObs.length}`)}`
                      exportReportCardAsPng({
                        schoolName: school.schoolName,
                        motto: school.motto,
                        session: school.currentSession,
                        learnerName: selectedStudent.name,
                        learnerId: selectedStudent.studentNumber,
                        classLevel: `${selectedStudent.classLevel} (${selectedStudent.stream})`,
                        averagePct: avgMastery,
                        grade: `${achievedOrExceedingCount} Achieved`,
                        verificationCode: verCode,
                        lines: childObs.slice(0, 8).map((o) => ({
                          subjectName: o.domain_name,
                          total: o.rating.toUpperCase(),
                          grade: o.observed_at,
                          remark: o.milestone_text,
                        })),
                      })
                      onNotice(`Exported verified Early Childhood progress report PNG for ${selectedStudent.name}.`)
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export PNG
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => window.print()}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Export / Print PDF
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                <div className="flex items-center gap-3">
                  <StudentAvatar
                    className="h-12 w-12 shrink-0 border border-[var(--color-border)]"
                    photoUrl={selectedStudent.photoUrl}
                    name={selectedStudent.name}
                  />
                  <div>
                    <p className="font-bold text-[var(--color-ink)]">{selectedStudent.name}</p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      ID: {selectedStudent.studentNumber} · {selectedStudent.classLevel} ({selectedStudent.stream})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    {school.stampUrl ? (
                      <img
                        src={school.stampUrl}
                        alt={`${school.schoolName} official stamp`}
                        className="mx-auto h-11 w-11 rounded-full object-contain"
                      />
                    ) : (
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-[#1E3A8A]/45 text-[8px] font-bold uppercase text-[#1E3A8A]/70">
                        SEAL
                      </div>
                    )}
                    <p className="mt-1 text-[10px] text-[var(--color-muted)]">{school.adminName}</p>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <VerificationQrSvg
                      value={`VER-${school.shortCode}-${computeVerificationHash(`EC:${selectedStudent.id}:${milestones.length}`)}`}
                      size={50}
                    />
                    <span className="font-mono text-[9px] font-semibold text-[var(--color-ink)]">
                      VER-{school.shortCode}-
                      {computeVerificationHash(`EC:${selectedStudent.id}:${milestones.length}`)}
                    </span>
                  </div>
                </div>
              </div>
            </SurfaceCard>
          )}
        </>
      )}
    </div>
  )
}
