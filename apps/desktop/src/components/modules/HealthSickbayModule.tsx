import { useState, type FormEvent } from 'react'
import {
  BellRing,
  HeartPulse,
  Pencil,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import {
  SlideOver,
  SlideOverContent,
  SlideOverDescription,
  SlideOverHeader,
  SlideOverTitle,
} from '@/components/ui/slide-over'
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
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
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function HealthSickbayModule({
  students,
  onNavigateHome,
  onNotice,
}: HealthSickbayModuleProps) {
  const [records, setRecords] = useState<StudentMedicalRecord[]>(INITIAL_MEDICAL_RECORDS)
  const [logs, setLogs] = useState<MedicationVisitLog[]>(INITIAL_MEDICATION_LOGS)
  const [searchQuery, setSearchQuery] = useState('')
  const { confirm, confirmDialogProps } = useConfirmDialog()

  // Visit / Medication Log Create & Edit modal state
  const [logModalOpen, setLogModalOpen] = useState(false)
  const [editingLogId, setEditingLogId] = useState<string | null>(null)
  const [studentId, setStudentId] = useState(students[0]?.id ?? '2150')
  const [symptom, setSymptom] = useState('')
  const [medication, setMedication] = useState('')
  const [dosage, setDosage] = useState('')
  const [outcome, setOutcome] = useState<'Returned to Class' | 'Resting in Sickbay' | 'Sent Home'>(
    'Resting in Sickbay'
  )

  // Medical Record Create & Edit modal state
  const [recModalOpen, setRecModalOpen] = useState(false)
  const [editingRecId, setEditingRecId] = useState<string | null>(null)
  const [recStudentId, setRecStudentId] = useState(students[0]?.id ?? '2150')
  const [recBloodGroup, setRecBloodGroup] = useState('O+')
  const [recAllergies, setRecAllergies] = useState('None')
  const [recConditions, setRecConditions] = useState('None')
  const [recImmunization, setRecImmunization] = useState<'Up to Date' | 'Booster Due'>(
    'Up to Date'
  )
  const [recEmergencyContact, setRecEmergencyContact] = useState('')
  const [recLastCheckup, setRecLastCheckup] = useState(new Date().toISOString().slice(0, 10))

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

  const openCreateLog = () => {
    setEditingLogId(null)
    setStudentId(students[0]?.id ?? '2150')
    setSymptom('')
    setMedication('')
    setDosage('')
    setOutcome('Resting in Sickbay')
    setLogModalOpen(true)
  }

  const openEditLog = (log: MedicationVisitLog) => {
    setEditingLogId(log.id)
    setStudentId(log.studentId)
    setSymptom(log.symptomOrReason)
    setMedication(log.medication)
    setDosage(log.dosage)
    setOutcome(log.outcome)
    setLogModalOpen(true)
  }

  const handleSaveLog = (e: FormEvent) => {
    e.preventDefault()
    if (!symptom.trim() || !medication.trim()) {
      onNotice('Cannot save clinic log: enter both Symptom/Complaint and Medication/Action.')
      return
    }

    const targetStudent =
      students.find((s) => s.id === studentId) ??
      records.find((r) => r.studentId === studentId)
    const studentName =
      targetStudent && 'name' in targetStudent
        ? targetStudent.name
        : targetStudent?.studentName ?? 'Student'

    if (editingLogId) {
      setLogs((prev) =>
        prev.map((l) =>
          l.id === editingLogId
            ? {
                ...l,
                studentId,
                studentName,
                symptomOrReason: symptom.trim(),
                medication: medication.trim(),
                dosage: dosage.trim() || '1 dose',
                outcome,
              }
            : l
        )
      )
      onNotice(`Updated sickbay log ${editingLogId} for ${studentName}.`)
    } else {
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
      onNotice(`Logged sickbay visit and medication (${nextLog.medication}) for ${studentName}.`)
    }

    setSymptom('')
    setMedication('')
    setDosage('')
    setEditingLogId(null)
    setLogModalOpen(false)
  }

  const openCreateRecord = () => {
    const firstStu = students[0]
    setEditingRecId(null)
    setRecStudentId(firstStu?.id ?? '2150')
    setRecBloodGroup(firstStu?.bloodGroup || 'O+')
    setRecAllergies(firstStu?.allergies || 'None')
    setRecConditions('None')
    setRecImmunization('Up to Date')
    setRecEmergencyContact(
      firstStu
        ? `${firstStu.emergencyContactName} (${firstStu.emergencyContactPhone})`
        : '+1 (555) 010-9900'
    )
    setRecLastCheckup(new Date().toISOString().slice(0, 10))
    setRecModalOpen(true)
  }

  const openEditRecord = (rec: StudentMedicalRecord) => {
    setEditingRecId(rec.id)
    setRecStudentId(rec.studentId)
    setRecBloodGroup(rec.bloodGroup)
    setRecAllergies(rec.allergies)
    setRecConditions(rec.conditions)
    setRecImmunization(rec.immunizationStatus)
    setRecEmergencyContact(rec.emergencyContact)
    setRecLastCheckup(rec.lastCheckup)
    setRecModalOpen(true)
  }

  const handleSaveRecord = (e: FormEvent) => {
    e.preventDefault()
    const matched = students.find((s) => s.id === recStudentId)
    const studentName = matched?.name ?? 'Student'
    const classLevel = matched ? `${matched.classLevel} · ${matched.stream}` : 'General'

    if (editingRecId) {
      setRecords((prev) =>
        prev.map((rec) =>
          rec.id === editingRecId
            ? {
                ...rec,
                bloodGroup: recBloodGroup.trim() || rec.bloodGroup,
                allergies: recAllergies.trim() || 'None',
                conditions: recConditions.trim() || 'None',
                immunizationStatus: recImmunization,
                emergencyContact: recEmergencyContact.trim() || rec.emergencyContact,
                lastCheckup: recLastCheckup || rec.lastCheckup,
              }
            : rec
        )
      )
      onNotice(`Updated medical profile for ${studentName}.`)
    } else {
      const nextRec: StudentMedicalRecord = {
        id: `MED-${Date.now().toString().slice(-4)}-${records.length + 1}`,
        studentId: recStudentId,
        studentName,
        classLevel,
        bloodGroup: recBloodGroup.trim() || 'O+',
        allergies: recAllergies.trim() || 'None',
        conditions: recConditions.trim() || 'None',
        immunizationStatus: recImmunization,
        emergencyContact: recEmergencyContact.trim() || '+1 (555) 010-9900',
        lastCheckup: recLastCheckup || new Date().toISOString().slice(0, 10),
      }
      setRecords((prev) => [nextRec, ...prev])
      onNotice(`Added medical profile for ${studentName}.`)
    }

    setEditingRecId(null)
    setRecModalOpen(false)
  }

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Health &amp; Sickbay"
        count={logs.length}
        breadcrumb={{ current: 'Health & Sickbay', onHome: onNavigateHome }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9"
              onClick={openCreateRecord}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Medical Record
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-9 rounded-[var(--radius-md)] px-4"
              onClick={openCreateLog}
            >
              <Plus className="h-3.5 w-3.5" />
              Log Visit / Medication
            </Button>
          </div>
        }
      />

      <KpiCardGrid ariaLabel="Health and sickbay metrics">
        <KpiCard
          label="Allergy / Condition Alerts"
          value={records.filter((r) => r.allergies !== 'None' || r.conditions !== 'None').length}
          icon={ShieldAlert}
          tone="rose"
        />
        <KpiCard
          label="Sickbay Visits Logged"
          value={logs.length}
          icon={HeartPulse}
          tone="blue"
        />
        <KpiCard
          label="Medical Profiles"
          value={records.length}
          icon={Pill}
          tone="emerald"
        />
      </KpiCardGrid>

      <Tabs defaultValue="medication">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <TabsList className="border-b-0 pb-0" aria-label="Health and sickbay sections">
            <TabsTrigger value="medication">Medication &amp; Sickbay Log</TabsTrigger>
            <TabsTrigger value="records">Student Medical Records</TabsTrigger>
          </TabsList>

          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, allergy, or medication..."
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        <TabsContent value="medication" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Student &amp; Visit ID</DataTableTh>
                  <DataTableTh>Symptom / Reason</DataTableTh>
                  <DataTableTh>Medication &amp; Dosage</DataTableTh>
                  <DataTableTh>Nurse / Time</DataTableTh>
                  <DataTableTh>Outcome</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {filteredLogs.map((log) => {
                    const logActions: RowActionItem[] = [
                      ...(!log.parentNotified
                        ? [
                            {
                              id: 'notify',
                              label: 'Notify Parent',
                              icon: BellRing,
                              tone: 'primary' as const,
                              onClick: () => {
                                setLogs((prev) =>
                                  prev.map((x) =>
                                    x.id === log.id ? { ...x, parentNotified: true } : x
                                  )
                                )
                                onNotice(
                                  `Notified ${log.studentName}'s parent regarding ${log.medication}.`
                                )
                              },
                            },
                          ]
                        : []),
                      {
                        id: 'edit-log',
                        label: 'Edit Visit Log',
                        icon: Pencil,
                        tone: 'secondary',
                        inMenu: true,
                        onClick: () => openEditLog(log),
                      },
                      {
                        id: 'delete-log',
                        label: 'Delete Visit Log',
                        icon: Trash2,
                        tone: 'danger',
                        inMenu: true,
                        dividerBefore: true,
                        onClick: () => {
                          confirm({
                            title: 'Delete Sickbay Visit Log?',
                            description: `Remove visit log ${log.id} for ${log.studentName}?`,
                            confirmLabel: 'Yes, Delete',
                            onConfirm: () => {
                              setLogs((prev) => prev.filter((x) => x.id !== log.id))
                              onNotice(`Removed sickbay visit log ${log.id}.`)
                            },
                          })
                        },
                      },
                    ]

                    return (
                      <DataTableRow key={log.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{log.studentName}</p>
                          <p className="font-mono text-[11px] font-medium text-[var(--color-accent)]">
                            {log.id} · ID {log.studentId}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{log.symptomOrReason}</td>
                        <td className="px-3 py-3">
                          <span className="font-semibold text-[var(--color-ink)]">
                            {log.medication}
                          </span>
                          <div className="text-[10px] text-[var(--color-muted)]">{log.dosage}</div>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-muted)]">
                          <div>{log.administeredBy}</div>
                          <div className="text-[10px]">{log.dateTime}</div>
                        </td>
                        <td className="px-3 py-3">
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
                          {log.parentNotified && (
                            <p className="mt-0.5 text-[10px] text-[#15803D]">Parent notified</p>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions
                            menuLabel={`Actions for visit ${log.id}`}
                            actions={logActions}
                          />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {filteredLogs.length === 0 && (
                    <DataTableEmpty colSpan={6} message="No sickbay visit logs match this search." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="records" className="mt-4">
          <SurfaceCard as="section">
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
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-accent)]">
                          {rec.bloodGroup}
                        </span>
                        <button
                          type="button"
                          aria-label={`Edit medical record for ${rec.studentName}`}
                          onClick={() => openEditRecord(rec)}
                          className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-accent)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete medical record for ${rec.studentName}`}
                          onClick={() => {
                            confirm({
                              title: 'Delete Medical Record?',
                              description: `Remove health & allergy profile for ${rec.studentName}?`,
                              confirmLabel: 'Yes, Delete',
                              onConfirm: () => {
                                setRecords((prev) => prev.filter((r) => r.id !== rec.id))
                                onNotice(`Removed medical record for ${rec.studentName}.`)
                              },
                            })
                          }}
                          className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
              {filteredRecords.length === 0 && (
                <p className="col-span-full py-8 text-center text-xs text-[var(--color-muted)]">
                  No medical records match this search.
                </p>
              )}
            </div>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Log Visit / Medication Create & Edit Slide-Over */}
      <SlideOver open={logModalOpen} onOpenChange={setLogModalOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>
              {editingLogId ? 'Edit Sickbay Visit Log' : 'Log Sickbay Visit & Medication'}
            </SlideOverTitle>
            <SlideOverDescription>
              Record or update a student clinic visit and any medication administered.
            </SlideOverDescription>
          </SlideOverHeader>
          <form onSubmit={handleSaveLog} className="space-y-3">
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
              <Button type="button" size="sm" variant="outline" onClick={() => setLogModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingLogId ? 'Save Changes' : 'Save Record'}
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      {/* Student Medical Record Create & Edit Slide-Over */}
      <SlideOver open={recModalOpen} onOpenChange={setRecModalOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>
              {editingRecId ? 'Edit Student Medical Profile' : 'Add Student Medical Profile'}
            </SlideOverTitle>
            <SlideOverDescription>
              Maintain allergies, chronic conditions, blood group, and emergency contacts.
            </SlideOverDescription>
          </SlideOverHeader>
          <form onSubmit={handleSaveRecord} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Student</label>
              <select
                disabled={Boolean(editingRecId)}
                value={recStudentId}
                onChange={(e) => setRecStudentId(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs disabled:opacity-65"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.studentNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Blood Group</label>
                <input
                  value={recBloodGroup}
                  onChange={(e) => setRecBloodGroup(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Immunization</label>
                <select
                  value={recImmunization}
                  onChange={(e) =>
                    setRecImmunization(e.target.value as 'Up to Date' | 'Booster Due')
                  }
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Up to Date">Up to Date</option>
                  <option value="Booster Due">Booster Due</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Allergies</label>
              <input
                value={recAllergies}
                onChange={(e) => setRecAllergies(e.target.value)}
                placeholder="None or comma-separated allergens"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Medical Conditions</label>
              <input
                value={recConditions}
                onChange={(e) => setRecConditions(e.target.value)}
                placeholder="None or condition notes"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Emergency Contact</label>
                <input
                  value={recEmergencyContact}
                  onChange={(e) => setRecEmergencyContact(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Last Checkup</label>
                <input
                  type="date"
                  value={recLastCheckup}
                  onChange={(e) => setRecLastCheckup(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setRecModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingRecId ? 'Save Changes' : 'Save Medical Record'}
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  )
}
