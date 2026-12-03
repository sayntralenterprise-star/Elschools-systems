import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, Baby, CheckCircle2, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'
import { empBridge, type BrowserEcState } from '@/services/empBridge'
import type { GuardianView } from '@/services/ipc'

interface EarlyChildhoodModuleProps {
  students: ManagedStudent[]
  onNotice: (message: string) => void
}

function ratingPercent(rating: string): number {
  const r = rating.toLowerCase()
  if (r === 'exceeding') return 98
  if (r === 'achieved') return 88
  if (r === 'developing' || r === 'in_progress') return 68
  return 45
}

export function EarlyChildhoodModule({ students, onNotice }: EarlyChildhoodModuleProps) {
  const { terms } = useSchoolConfig()
  const [ecData, setEcData] = useState<BrowserEcState | null>(null)
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '')
  const [guardians, setGuardians] = useState<GuardianView[]>([])
  const [selectedGuardianId, setSelectedGuardianId] = useState('')
  const [verificationMode, setVerificationMode] = useState<'authorised_list' | 'temp_code'>('authorised_list')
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
      setSelectedGuardianId(list[0]?.id ?? '')
    })
  }, [selectedStudentId])

  const domainBars = useMemo(() => {
    if (!ecData) return []
    return ecData.domains.map((d) => {
      const matches = ecData.milestones.filter(
        (m) => m.domain_name.toLowerCase() === d.name.toLowerCase()
      )
      const avg =
        matches.length > 0
          ? Math.round(matches.reduce((acc, m) => acc + ratingPercent(m.rating), 0) / matches.length)
          : 72
      return { ...d, avg, count: matches.length }
    })
  }, [ecData])

  const handleRecordPickup = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedStudent) return
    setPickupError('')
    try {
      const chosenGuardian = guardians.find((g) => g.id === selectedGuardianId)
      const pickupPerson =
        verificationMode === 'temp_code'
          ? tempCodeName.trim() || 'Temp Code Escort'
          : chosenGuardian?.full_name ?? selectedStudent.guardianName
      await empBridge.recordEcPickup({
        student_id: selectedStudent.id,
        student_name: selectedStudent.name,
        action: pickupAction,
        guardian_id: verificationMode === 'authorised_list' ? selectedGuardianId || null : null,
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
    const dom = ecData.domains.find((d) => d.id === domainId) ?? ecData.domains[0]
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

  const kpiCards = [
    {
      label: `Enrolled ${terms.learnerPlural}`,
      value: String(students.length),
      icon: Baby,
      bg: 'bg-[#DBEAFE]',
      fg: 'text-[#2563EB]',
    },
    {
      label: 'Verified Pickups Today',
      value: String(ecData?.pickups.length ?? 0),
      icon: ShieldCheck,
      bg: 'bg-[#DCFCE7]',
      fg: 'text-[#16A34A]',
    },
    {
      label: 'Milestone Observations',
      value: String(ecData?.milestones.length ?? 0),
      icon: Sparkles,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#D97706]',
    },
    {
      label: 'Allergy & Care Alerts',
      value: String(ecData?.allergies.length ?? 0),
      icon: AlertCircle,
      bg: 'bg-[#FEE2E2]',
      fg: 'text-[#DC2626]',
    },
  ] as const

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Early Childhood Care &amp; Authorised Pickup
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Nursery / Kindergarten guardian gate verification (FR-022), developmental domains (FR-040), daily care &amp; allergy plans (FR-041).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-[var(--color-muted)]">Active {terms.learnerSingular}:</label>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)]"
          >
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} ({st.studentNumber})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Row matching dashy */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4"
            >
              <div className={cn('flex h-12 w-12 items-center justify-center rounded-full', card.bg, card.fg)}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-[var(--color-muted)]">{card.label}</p>
                <p className="mt-1 text-lg font-bold tracking-tight text-[var(--color-ink)]">{card.value}</p>
              </div>
            </div>
          )
        })}
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs defaultValue="pickup">
          <TabsList>
            <TabsTrigger value="pickup">Authorised Pickup Gate (FR-022)</TabsTrigger>
            <TabsTrigger value="milestones">Developmental Milestones (FR-040)</TabsTrigger>
            <TabsTrigger value="care">Daily Care Logs (FR-041)</TabsTrigger>
            <TabsTrigger value="allergies">Health &amp; Allergies</TabsTrigger>
          </TabsList>

          <TabsContent value="pickup">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <form onSubmit={handleRecordPickup} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 lg:col-span-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" />
                  Gate Check-In / Authorised Release
                </h2>

                {pickupError && (
                  <div className="rounded-[var(--radius-sm)] border border-red-200 bg-[var(--color-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--color-danger)]">
                    {pickupError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">Action</label>
                    <select
                      value={pickupAction}
                      onChange={(e) => setPickupAction(e.target.value as 'check_in' | 'check_out')}
                      className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    >
                      <option value="check_out">Check-Out (Release)</option>
                      <option value="check_in">Morning Check-In</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">Verification</label>
                    <select
                      value={verificationMode}
                      onChange={(e) => setVerificationMode(e.target.value as 'authorised_list' | 'temp_code')}
                      className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    >
                      <option value="authorised_list">Authorised Guardian</option>
                      <option value="temp_code">Admin Temp Code + ID</option>
                    </select>
                  </div>
                </div>

                {verificationMode === 'authorised_list' ? (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">
                      Registered Guardian ({selectedStudent?.name})
                    </label>
                    <select
                      value={selectedGuardianId}
                      onChange={(e) => setSelectedGuardianId(e.target.value)}
                      className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    >
                      {guardians.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.full_name} ({g.relationship}) — {g.is_pickup_authorised ? 'Authorised' : 'BLOCKED'}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">Escort Name &amp; ID Reference</label>
                    <input
                      type="text"
                      required
                      value={tempCodeName}
                      onChange={(e) => setTempCodeName(e.target.value)}
                      placeholder="e.g. Aunt Grace (NID CF99012...)"
                      className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                    />
                  </div>
                )}

                <Button type="submit" variant="primary" size="sm" className="w-full">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verify &amp; Log Gate Event
                </Button>
              </form>

              <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] lg:col-span-7">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                      <th className="px-4 py-3 font-semibold">{terms.learnerSingular}</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Escort / Guardian</th>
                      <th className="px-4 py-3 font-semibold">Verification</th>
                      <th className="px-4 py-3 font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(ecData?.pickups ?? []).map((p) => (
                      <tr key={p.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                        <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">{p.student_name}</td>
                        <td className="px-4 py-3 text-[var(--color-muted)]">{p.log_date}</td>
                        <td className="px-4 py-3 text-[var(--color-body)]">{p.pickup_person_name ?? '—'}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                            {p.verification_method === 'temp_code' ? 'Temp Code + ID' : 'Authorised Roster'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-muted)]">
                          {p.checked_out_at ?? p.checked_in_at ?? 'Logged'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="milestones">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4">
                  <h2 className="text-sm font-semibold text-[var(--color-ink)]">Developmental Domain Mastery</h2>
                  {domainBars.map((d) => (
                    <div key={d.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--color-ink)]">{d.name}</span>
                        <span className="font-semibold text-[var(--color-accent)]">{d.avg}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                        <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${d.avg}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddMilestone} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                    Log Observation for {selectedStudent?.name}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={domainId}
                      onChange={(e) => setDomainId(e.target.value)}
                      className="h-9 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    >
                      {(ecData?.domains ?? []).map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                    <select
                      value={rating}
                      onChange={(e) => setRating(e.target.value)}
                      className="h-9 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                    >
                      <option value="emerging">Emerging</option>
                      <option value="developing">Developing</option>
                      <option value="achieved">Achieved</option>
                      <option value="exceeding">Exceeding</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    value={milestoneText}
                    onChange={(e) => setMilestoneText(e.target.value)}
                    placeholder="Observation note (e.g. Counts blocks accurately)"
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-xs"
                  />
                  <Button type="submit" variant="primary" size="sm" className="w-full">Save Observation</Button>
                </form>
              </div>

              <div className="space-y-2.5 lg:col-span-7">
                {(ecData?.milestones ?? []).map((m) => (
                  <div key={m.id} className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--color-ink)]">
                        {m.student_name} · <span className="text-[var(--color-accent)]">{m.domain_name}</span>
                      </p>
                      <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--color-accent)]">
                        {m.rating}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-body)]">{m.milestone_text}</p>
                    <p className="mt-1 text-[11px] text-[var(--color-muted)]">Observed {m.observed_at}</p>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="care">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <form onSubmit={handleAddCareLog} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 lg:col-span-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
                  <HeartHandshake className="h-4 w-4 text-[var(--color-accent)]" />
                  Daily Care Log ({selectedStudent?.name})
                </h2>
                <input
                  type="text"
                  value={mealsNote}
                  onChange={(e) => setMealsNote(e.target.value)}
                  placeholder="Meals & hydration note"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">Nap Duration (mins)</label>
                    <input
                      type="number"
                      min={0}
                      max={240}
                      value={napMinutes}
                      onChange={(e) => setNapMinutes(Number(e.target.value))}
                      className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">Mood</label>
                    <input
                      type="text"
                      value={mood}
                      onChange={(e) => setMood(e.target.value)}
                      className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={incidentNote}
                  onChange={(e) => setIncidentNote(e.target.value)}
                  placeholder="Optional minor bump / toileting note"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                />
                <Button type="submit" variant="primary" size="sm" className="w-full">Save Daily Care Entry</Button>
              </form>

              <div className="space-y-2.5 lg:col-span-7">
                {(ecData?.careLogs ?? []).map((c) => (
                  <div key={c.id} className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--color-ink)]">{c.student_name}</span>
                      <span className="text-[var(--color-muted)]">{c.log_date}</span>
                    </div>
                    <p className="mt-1 text-[var(--color-body)]">
                      Mood: <strong>{c.mood ?? '—'}</strong> · Nap: <strong>{c.nap_minutes ?? 0} mins</strong> · Meals: {c.meals_json ?? '—'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="allergies">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <form onSubmit={handleAddAllergy} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 lg:col-span-5">
                <h2 className="text-sm font-semibold text-[var(--color-ink)]">Register Child Allergy / Trigger</h2>
                <input
                  type="text"
                  required
                  value={allergyTitle}
                  onChange={(e) => setAllergyTitle(e.target.value)}
                  placeholder="e.g. Groundnuts, Lactose, Asthma trigger"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                />
                <select
                  value={allergySeverity}
                  onChange={(e) => setAllergySeverity(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                >
                  <option value="severe">Severe (Action Plan Required)</option>
                  <option value="moderate">Moderate</option>
                  <option value="mild">Mild</option>
                </select>
                <input
                  type="text"
                  value={allergyPlan}
                  onChange={(e) => setAllergyPlan(e.target.value)}
                  placeholder="Caregiver action plan"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                />
                <Button type="submit" variant="primary" size="sm" className="w-full">Save Allergy Alert</Button>
              </form>

              <div className="space-y-2.5 lg:col-span-7">
                {(ecData?.allergies ?? []).map((a) => (
                  <div key={a.id} className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] p-3.5 text-xs">
                    <div className="flex items-center justify-between font-semibold text-[var(--color-danger)]">
                      <span>{a.student_name} — {a.title}</span>
                      <span className="uppercase">{a.severity}</span>
                    </div>
                    <p className="mt-1 text-[var(--color-body)]">{a.action_plan}</p>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </section>
    </div>
  )
}
