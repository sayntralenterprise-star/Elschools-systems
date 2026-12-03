import { useState, type FormEvent } from 'react'
import { BellRing, HeartPulse, Pill, Plus, Search, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  INITIAL_MEDICAL_RECORDS,
  INITIAL_MEDICATION_LOGS,
  type ManagedStudent,
  type MedicationVisitLog,
  type StudentMedicalRecord,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface HealthSickbayModuleProps {
  students: ManagedStudent[]
  onNotice: (message: string) => void
}

export function HealthSickbayModule({ students, onNotice }: HealthSickbayModuleProps) {
  const [records] = useState<StudentMedicalRecord[]>(INITIAL_MEDICAL_RECORDS)
  const [logs, setLogs] = useState<MedicationVisitLog[]>(INITIAL_MEDICATION_LOGS)
  const [searchQuery, setSearchQuery] = useState('')
  const [modalOpen, setModalOpen] = useState(false)

  // Form state for new sickbay visit & medication record
  const [studentId, setStudentId] = useState(students[0]?.id ?? '2150')
  const [symptom, setSymptom] = useState('')
  const [medication, setMedication] = useState('')
  const [dosage, setDosage] = useState('')
  const [outcome, setOutcome] = useState<'Returned to Class' | 'Resting in Sickbay' | 'Sent Home'>(
    'Resting in Sickbay'
  )

  const q = searchQuery.trim().toLowerCase()
  const filteredRecords = records.filter(
    (r) =>
      !q ||
      r.studentName.toLowerCase().includes(q) ||
      r.allergies.toLowerCase().includes(q) ||
      r.conditions.toLowerCase().includes(q)
  )
  const filteredLogs = logs.filter(
    (l) =>
      !q ||
      l.studentName.toLowerCase().includes(q) ||
      l.medication.toLowerCase().includes(q) ||
      l.symptomOrReason.toLowerCase().includes(q)
  )

  const handleAddLog = (e: FormEvent) => {
    e.preventDefault()
    if (!symptom.trim() || !medication.trim()) return
    const targetStudent =
      students.find((s) => s.id === studentId) ??
      records.find((r) => r.studentId === studentId)
    const studentName =
      targetStudent && 'name' in targetStudent
        ? targetStudent.name
        : targetStudent?.studentName ?? 'Student'

    const nextLog: MedicationVisitLog = {
      id: `SB-${101 + logs.length}`,
      studentId,
      studentName,
      dateTime: 'Today, Just now',
      symptomOrReason: symptom.trim(),
      medication: medication.trim(),
      dosage: dosage.trim() || '1 dose',
      administeredBy: 'Nurse Grace Kim',
      outcome,
      parentNotified: outcome === 'Sent Home',
    }

    setLogs((prev) => [nextLog, ...prev])
    setSymptom('')
    setMedication('')
    setDosage('')
    setModalOpen(false)
    onNotice(`Logged sickbay visit and medication (${nextLog.medication}) for ${studentName}.`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Health & Sickbay
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Student medical records, allergy alerts, sickbay clinic visits, and medication administration logs.
          </p>
        </div>

        <Button type="button" variant="primary" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Log Visit / Medication
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div>
            <p className="text-xs text-[var(--color-muted)]">Allergy / Condition Alerts</p>
            <p className="mt-1 text-xl font-bold text-[var(--color-danger)]">
              {records.filter((r) => r.allergies !== 'None' || r.conditions !== 'None').length}
            </p>
          </div>
          <ShieldAlert className="h-5 w-5 text-[var(--color-danger)]" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div>
            <p className="text-xs text-[var(--color-muted)]">Sickbay Visits Logged</p>
            <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">{logs.length}</p>
          </div>
          <HeartPulse className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
          <div>
            <p className="text-xs text-[var(--color-muted)]">Medications Administered</p>
            <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">{logs.length}</p>
          </div>
          <Pill className="h-5 w-5 text-[#16A34A]" aria-hidden="true" />
        </div>
      </div>

      {/* Search + Tabs */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, allergy, or medication..."
              className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        <Tabs defaultValue="medication">
          <TabsList>
            <TabsTrigger value="medication">Medication & Sickbay Log</TabsTrigger>
            <TabsTrigger value="records">Student Medical Records</TabsTrigger>
          </TabsList>

          <TabsContent value="medication">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Visit ID</th>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Symptom / Reason</th>
                    <th className="px-4 py-3 font-semibold">Medication & Dosage</th>
                    <th className="px-4 py-3 font-semibold">Nurse / Time</th>
                    <th className="px-4 py-3 font-semibold">Outcome</th>
                    <th className="px-4 py-3 text-right font-semibold">Parent Alert</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--color-accent)]">{log.id}</td>
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                        {log.studentName}
                        <div className="text-[10px] font-normal text-[var(--color-muted)]">
                          ID: {log.studentId}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{log.symptomOrReason}</td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-[var(--color-ink)]">
                          {log.medication}
                        </span>
                        <div className="text-[10px] text-[var(--color-muted)]">{log.dosage}</div>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-muted)]">
                        <div>{log.administeredBy}</div>
                        <div className="text-[10px]">{log.dateTime}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            log.outcome === 'Returned to Class' && 'bg-[#DCFCE7] text-[#15803D]',
                            log.outcome === 'Resting in Sickbay' && 'bg-[#FEF3C7] text-[#B45309]',
                            log.outcome === 'Sent Home' && 'bg-[#FEE2E2] text-[#B91C1C]'
                          )}
                        >
                          {log.outcome}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={log.parentNotified}
                          onClick={() => {
                            setLogs((prev) =>
                              prev.map((x) =>
                                x.id === log.id ? { ...x, parentNotified: true } : x
                              )
                            )
                            onNotice(
                              `Notified ${log.studentName}'s parent regarding ${log.medication}.`
                            )
                          }}
                        >
                          <BellRing className="h-3.5 w-3.5" />
                          {log.parentNotified ? 'Notified' : 'Notify'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="records">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredRecords.map((rec) => {
                const hasAlert = rec.allergies !== 'None' || rec.conditions !== 'None'
                return (
                  <div
                    key={rec.id}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[var(--color-ink)]">
                          {rec.studentName}
                        </p>
                        <p className="text-[11px] text-[var(--color-muted)]">
                          ID: {rec.studentId} · {rec.classLevel}
                        </p>
                      </div>
                      <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-accent)]">
                        {rec.bloodGroup}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 border-t border-[var(--color-border-subtle)] pt-3">
                      <p>
                        <span className="font-semibold text-[var(--color-body)]">Allergies: </span>
                        <span
                          className={cn(
                            hasAlert && rec.allergies !== 'None'
                              ? 'font-semibold text-[var(--color-danger)]'
                              : 'text-[var(--color-muted)]'
                          )}
                        >
                          {rec.allergies}
                        </span>
                      </p>
                      <p>
                        <span className="font-semibold text-[var(--color-body)]">Conditions: </span>
                        <span className="text-[var(--color-muted)]">{rec.conditions}</span>
                      </p>
                      <p>
                        <span className="font-semibold text-[var(--color-body)]">
                          Immunization:{' '}
                        </span>
                        <span
                          className={cn(
                            'font-medium',
                            rec.immunizationStatus === 'Up to Date'
                              ? 'text-[#15803D]'
                              : 'text-[#B45309]'
                          )}
                        >
                          {rec.immunizationStatus}
                        </span>
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)]">
                        Emergency: {rec.emergencyContact}
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)]">
                        Last Checkup: {rec.lastCheckup}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      {/* Log Visit / Medication Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Sickbay Visit & Medication</DialogTitle>
            <DialogDescription>
              Record a student clinic visit and any medication administered.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddLog} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Student</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.studentNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Symptom / Reason</label>
              <input
                required
                value={symptom}
                onChange={(e) => setSymptom(e.target.value)}
                placeholder="e.g. Fever, mild sprain, headache"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Medication</label>
                <input
                  required
                  value={medication}
                  onChange={(e) => setMedication(e.target.value)}
                  placeholder="e.g. Ibuprofen"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Dosage</label>
                <input
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="e.g. 200mg oral"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Outcome</label>
              <select
                value={outcome}
                onChange={(e) =>
                  setOutcome(
                    e.target.value as 'Returned to Class' | 'Resting in Sickbay' | 'Sent Home'
                  )
                }
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                <option value="Resting in Sickbay">Resting in Sickbay</option>
                <option value="Returned to Class">Returned to Class</option>
                <option value="Sent Home">Sent Home</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Save Record
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
