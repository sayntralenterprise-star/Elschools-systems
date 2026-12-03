import { useState, type FormEvent } from 'react'
import { AlertTriangle, ArrowRight, FileCheck2, FileText, Plus, Printer, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { Applicant, ApplicantStatus } from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'
import type { CapacityStatus } from '@/services/ipc'

interface AdmissionsModuleProps {
  applicants: Applicant[]
  capacityStatus?: CapacityStatus
  canCreateStudent?: boolean
  capacitySummary?: string
  onOpenLicensing?: () => void
  onAddApplicant: (applicant: Applicant) => void
  onUpdateApplicant: (id: string, updater: (prev: Applicant) => Applicant) => void
  onEnrollApplicant: (applicant: Applicant) => string
  onNotice: (message: string) => void
}

function getStageBadgeClass(status: string): string {
  if (status === 'Enrolled') return 'bg-[#DCFCE7] text-[#15803D]'
  if (status === 'Approved') return 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
  if (status === 'Rejected') return 'bg-[#FEE2E2] text-[#B91C1C]'
  if (status === 'Documents Verified') return 'bg-[#DBEAFE] text-[#1D4ED8]'
  return 'bg-[#FEF3C7] text-[#B45309]'
}

export function AdmissionsModule({
  applicants,
  capacityStatus = 'ok',
  canCreateStudent = true,
  capacitySummary,
  onOpenLicensing,
  onAddApplicant,
  onUpdateApplicant,
  onEnrollApplicant,
  onNotice,
}: AdmissionsModuleProps) {
  const { school, terms } = useSchoolConfig()
  const stages = school.admissionStages
  const applicantCustomFields = school.customFields.filter((f) => f.entity === 'applicant')

  const [statusFilter, setStatusFilter] = useState<'ALL' | ApplicantStatus>('ALL')
  const [newOpen, setNewOpen] = useState(false)
  const [letterApplicant, setLetterApplicant] = useState<Applicant | null>(null)
  const [verifyApplicantId, setVerifyApplicantId] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [gender, setGender] = useState<'Male' | 'Female'>('Female')
  const [dob, setDob] = useState('2010-05-10')
  const [applyingFor, setApplyingFor] = useState(`${school.classLevels[0] ?? 'Grade 10'} - Science`)
  const [guardianName, setGuardianName] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [email, setEmail] = useState('')
  const [transferFrom, setTransferFrom] = useState('')
  const [customValues, setCustomValues] = useState<Record<string, string>>({})

  const filtered =
    statusFilter === 'ALL' ? applicants : applicants.filter((a) => a.status === statusFilter)

  const verifyTarget = applicants.find((a) => a.id === verifyApplicantId) ?? null

  const getNextStage = (currentStatus: string): string | null => {
    const idx = stages.indexOf(currentStatus)
    if (idx === -1) return stages[1] ?? 'Approved'
    if (idx >= stages.length - 1) return null
    const candidate = stages[idx + 1] ?? null
    if (candidate === 'Enrolled') return null // Enrolled is triggered by the dedicated Enroll button
    return candidate
  }

  const handleCreate = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !guardianName.trim()) return
    const nextId = `APP-${101 + applicants.length}`
    onAddApplicant({
      id: nextId,
      name: name.trim(),
      gender,
      dateOfBirth: dob,
      applyingFor,
      guardianName: guardianName.trim(),
      guardianPhone: guardianPhone.trim() || '+1 (555) 000-0000',
      email: email.trim() || 'parent@example.com',
      appliedDate: '2025-04-15',
      status: stages[0] ?? 'Pending Review',
      documents: {
        birthCertificate: true,
        previousTranscript: Boolean(transferFrom.trim()),
        immunizationRecord: false,
        passportPhoto: true,
      },
      transferFrom: transferFrom.trim() || undefined,
      customFields: { ...customValues },
    })
    setName('')
    setGuardianName('')
    setGuardianPhone('')
    setEmail('')
    setTransferFrom('')
    setCustomValues({})
    setNewOpen(false)
    onNotice(`Registered application ${nextId}.`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Admissions & Enrolment
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Workflow pipeline: {stages.join(' → ')} ({terms.learnerPlural}).
          </p>
        </div>

        <Button type="button" variant="primary" onClick={() => setNewOpen(true)}>
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[var(--color-cta)]">
            <Plus className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
          </span>
          New Application
        </Button>
      </div>

      {/* Soft Capacity Enforcement Banner (LIC-005) */}
      {(capacityStatus === 'warn_90' || capacityStatus === 'grace_100_to_110' || capacityStatus === 'blocked_over_110') && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border px-4 py-3 text-xs',
            capacityStatus === 'blocked_over_110'
              ? 'border-red-200 bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
              : 'border-amber-200 bg-[#FEF3C7]/60 text-[#92400E]'
          )}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>Licence Capacity ({capacitySummary ?? capacityStatus}):</strong>{' '}
              {capacityStatus === 'blocked_over_110'
                ? 'Over +10% grace buffer — only new student enrolments are paused. Existing student records, marks, finance & FR-102 exports stay 100% open.'
                : 'Approaching licensed student tier band (+10% soft grace buffer active).'}
            </span>
          </div>
          {onOpenLicensing && (
            <Button type="button" size="sm" variant="outline" onClick={onOpenLicensing}>
              Manage Licence Band
            </Button>
          )}
        </div>
      )}

      {/* Pipeline KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Applications', value: applicants.length },
          {
            label: 'In Review Stages',
            value: applicants.filter((a) => a.status !== 'Approved' && a.status !== 'Enrolled').length,
          },
          { label: 'Approved', value: applicants.filter((a) => a.status === 'Approved').length },
          { label: 'Enrolled', value: applicants.filter((a) => a.status === 'Enrolled').length },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4"
          >
            <p className="text-xs text-[var(--color-muted)]">{kpi.label}</p>
            <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Filter & Applications Table */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', ...stages] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  statusFilter === st
                    ? 'bg-[var(--color-accent)] text-white'
                    : 'bg-[var(--color-surface-muted)] text-[var(--color-body)] hover:bg-[var(--color-border)]'
                )}
              >
                {st === 'ALL' ? 'All Applications' : st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                <th scope="col" className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                  App ID
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                  Applicant
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                  Applying For ({terms.cohortSingular})
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                  {terms.guardianLabel}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                  Docs
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                  Stage
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-[var(--color-ink)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((app) => {
                const docsCount = Object.values(app.documents).filter(Boolean).length
                const nextStage = getNextStage(app.status)
                const customEntries = Object.entries(app.customFields ?? {}).filter(([, v]) => Boolean(v))

                return (
                  <tr
                    key={app.id}
                    className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                  >
                    <td className="px-4 py-3 font-medium text-[var(--color-accent)]">
                      {app.id}
                      {app.studentNumber && (
                        <div className="text-[10px] text-[var(--color-muted)]">
                          {app.studentNumber}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--color-ink)]">{app.name}</p>
                      {app.transferFrom && (
                        <p className="text-[10px] text-[var(--color-muted)]">
                          Transfer: {app.transferFrom}
                        </p>
                      )}
                      {customEntries.length > 0 && (
                        <p className="text-[10px] text-[var(--color-accent)]">
                          {customEntries.map(([, val]) => val).join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-body)]">{app.applyingFor}</td>
                    <td className="px-4 py-3">
                      <p className="text-[var(--color-ink)]">{app.guardianName}</p>
                      <p className="text-[10px] text-[var(--color-muted)]">{app.guardianPhone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setVerifyApplicantId(app.id)}
                        className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-surface-muted)] px-2 py-1 text-[11px] font-medium text-[var(--color-body)] hover:bg-[var(--color-border)]"
                      >
                        <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {docsCount}/4
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                          getStageBadgeClass(app.status)
                        )}
                      >
                        {app.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {nextStage && app.status !== 'Approved' && app.status !== 'Enrolled' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              onUpdateApplicant(app.id, (prev) => ({ ...prev, status: nextStage }))
                              onNotice(`Moved ${app.name} to stage "${nextStage}".`)
                            }}
                          >
                            {nextStage}
                            <ArrowRight className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                          </Button>
                        )}
                        {(app.status === 'Approved' || app.status === 'Enrolled') && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setLetterApplicant(app)}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Letter
                          </Button>
                        )}
                        {app.status === 'Approved' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={!canCreateStudent}
                            className="h-8 px-3 text-xs"
                            onClick={() => {
                              const studentNo = onEnrollApplicant(app)
                              onNotice(`Enrolled ${app.name} as ${studentNo}.`)
                            }}
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            {canCreateStudent ? 'Enroll' : 'Cap Paused'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* New Application Modal */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New {terms.learnerSingular} Application</DialogTitle>
            <DialogDescription>
              Register a new applicant, transfer, or readmission candidate for {school.schoolName}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Applicant Full Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Liam N. Carter"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Applying For ({terms.cohortSingular})
                </label>
                <select
                  value={applyingFor}
                  onChange={(e) => setApplyingFor(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={`${lvl} - Science`}>
                      {lvl} - Science
                    </option>
                  ))}
                  {school.classLevels.map((lvl) => (
                    <option key={`${lvl}-arts`} value={`${lvl} - Arts`}>
                      {lvl} - Arts
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Male' | 'Female')}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  {terms.guardianLabel} Name
                </label>
                <input
                  required
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Parent or sponsor"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  {terms.guardianLabel} Phone
                </label>
                <input
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="+1 (555) 234-5678"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="guardian@example.com"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Previous Institution (if transfer)
                </label>
                <input
                  value={transferFrom}
                  onChange={(e) => setTransferFrom(e.target.value)}
                  placeholder="Optional"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            {/* Metadata-Driven Custom Fields */}
            {applicantCustomFields.length > 0 && (
              <div className="grid grid-cols-1 gap-3 border-t border-[var(--color-border-subtle)] pt-3 sm:grid-cols-2">
                {applicantCustomFields.map((field) => (
                  <div key={field.id}>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                      {field.label} {field.required && '*'}
                    </label>
                    {field.fieldType === 'select' ? (
                      <select
                        required={field.required}
                        value={customValues[field.id] ?? ''}
                        onChange={(e) =>
                          setCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                      >
                        <option value="">Select...</option>
                        {(field.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.fieldType}
                        required={field.required}
                        value={customValues[field.id] ?? ''}
                        onChange={(e) =>
                          setCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setNewOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" className="h-9 px-4">
                Submit Application
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Document Verification Modal */}
      <Dialog open={Boolean(verifyTarget)} onOpenChange={(open) => !open && setVerifyApplicantId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Document Verification</DialogTitle>
            <DialogDescription>
              {verifyTarget?.name} ({verifyTarget?.id})
            </DialogDescription>
          </DialogHeader>
          {verifyTarget && (
            <div className="space-y-2.5">
              {(
                [
                  ['birthCertificate', 'Birth Certificate'],
                  ['previousTranscript', 'Previous Transcript'],
                  ['immunizationRecord', 'Medical & Immunization Record'],
                  ['passportPhoto', 'Passport Photograph'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] px-3 py-2.5 text-xs"
                >
                  <span className="font-medium text-[var(--color-ink)]">{label}</span>
                  <input
                    type="checkbox"
                    checked={verifyTarget.documents[key]}
                    onChange={(e) =>
                      onUpdateApplicant(verifyTarget.id, (prev) => {
                        const updatedDocs = { ...prev.documents, [key]: e.target.checked }
                        const allDone = Object.values(updatedDocs).every(Boolean)
                        return {
                          ...prev,
                          documents: updatedDocs,
                          status:
                            prev.status === (stages[0] ?? 'Pending Review') &&
                            allDone &&
                            stages.includes('Documents Verified')
                              ? 'Documents Verified'
                              : prev.status,
                        }
                      })
                    }
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                </label>
              ))}
              <div className="flex justify-end pt-2">
                <Button type="button" size="sm" variant="primary" onClick={() => setVerifyApplicantId(null)}>
                  Done
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Admission Letter Preview Modal */}
      <Dialog open={Boolean(letterApplicant)} onOpenChange={(open) => !open && setLetterApplicant(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Official Admission Letter</DialogTitle>
            <DialogDescription>
              {school.schoolName} · {school.motto}
            </DialogDescription>
          </DialogHeader>
          {letterApplicant && (
            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] p-4 text-xs leading-relaxed text-[var(--color-body)]">
              <p className="font-semibold text-[var(--color-ink)]">
                Ref: {letterApplicant.id} · Date: {letterApplicant.appliedDate}
              </p>
              <p>Dear {letterApplicant.guardianName},</p>
              <p>
                We are pleased to offer <strong>{letterApplicant.name}</strong> provisional
                admission into <strong>{letterApplicant.applyingFor}</strong> at{' '}
                <strong>{school.schoolName}</strong> ({school.currentSession}).
              </p>
              {letterApplicant.studentNumber && (
                <p className="font-semibold text-[var(--color-accent)]">
                  Assigned {terms.learnerSingular} Number: {letterApplicant.studentNumber}
                </p>
              )}
              <p>
                Please complete orientation registration and fee settlement prior to opening day.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                  Print Letter
                </Button>
                <Button type="button" size="sm" variant="primary" onClick={() => setLetterApplicant(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
