import { useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Download,
  Eye,
  FileText,
  Filter,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings2,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'
import type { StudentRegistrationPayload } from '@/components/modules/RegistrationModule'
import { Button } from '@/components/ui/button'
import { FormFeedbackBanner, type FormFeedbackState } from '@/components/ui/form-feedback'
import {
  SlideOver,
  SlideOverContent,
  SlideOverDescription,
  SlideOverHeader,
  SlideOverTitle,
} from '@/components/ui/slide-over'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { Applicant } from '@/data/mockSchoolCore'
import {
  buildAdmissionLetterHtml,
  downloadAdmissionLetter,
  generateAdmissionLetterRef,
  normalizeAdmissionStage,
  printAdmissionLetter,
  type SimpleAdmissionStage,
} from '@/lib/admissionLetter'
import type { EnrollmentRecord } from '@/lib/studentLifecycle'
import { generateNextApplicantId } from '@/lib/studentLifecycle'
import { exportDocument } from '@/lib/exportEngine'
import { readResizedImageFile } from '@/lib/imageUpload'
import { cn } from '@/lib/utils'
import type { CapacityStatus } from '@/services/ipc'

export type { StudentRegistrationPayload }

interface AdmissionsModuleProps {
  applicants: Applicant[]
  enrollments: EnrollmentRecord[]
  capacityStatus?: CapacityStatus
  canCreateStudent?: boolean
  capacitySummary?: string
  onOpenLicensing?: () => void
  onOpenPolicySettings?: () => void
  onOpenRegistration?: (applicantId?: string) => void
  onNavigateHome?: () => void
  onAddApplicant: (applicant: Applicant) => void
  onUpdateApplicant: (id: string, updater: (prev: Applicant) => Applicant) => void
  onDeleteApplicant?: (id: string) => void
  onViewStudent?: (studentId: string) => void
  onNotice: (message: string) => void
}

function getStageBadgeClass(stage: SimpleAdmissionStage): string {
  if (stage === 'Registered') return 'bg-[#DCFCE7] text-[#15803D]'
  if (stage === 'Admitted') return 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
  if (stage === 'Rejected') return 'bg-[#FEE2E2] text-[#B91C1C]'
  return 'bg-[#FEF3C7] text-[#B45309]'
}

export function AdmissionsModule({
  applicants,
  enrollments,
  capacityStatus = 'ok',
  canCreateStudent = true,
  capacitySummary,
  onOpenLicensing,
  onOpenPolicySettings,
  onOpenRegistration,
  onNavigateHome,
  onAddApplicant,
  onUpdateApplicant,
  onDeleteApplicant,
  onViewStudent,
  onNotice,
}: AdmissionsModuleProps) {
  const { school, terms } = useSchoolConfig()
  const todayIso = new Date().toISOString().slice(0, 10)

  const [stageFilter, setStageFilter] = useState<'ALL' | SimpleAdmissionStage>('ALL')
  const [searchQuery, setSearchQuery] = useState('')

  // Stage 1: New / Edit Basic Application Modal
  const [newOpen, setNewOpen] = useState(false)
  const [formFeedback, setFormFeedback] = useState<FormFeedbackState | null>(null)
  const [editingApplicantId, setEditingApplicantId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [gender, setGender] = useState<'Male' | 'Female'>('Female')
  const [dob, setDob] = useState('')
  const [applyingFor, setApplyingFor] = useState(school.classLevels[0] ?? 'Grade 10')
  const [guardianName, setGuardianName] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [email, setEmail] = useState('')
  const [basicNote, setBasicNote] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [docs, setDocs] = useState({
    birthCertificate: false,
    previousTranscript: false,
    immunizationRecord: false,
    passportPhoto: false,
  })
  const applicantPhotoRef = useRef<HTMLInputElement | null>(null)

  // Stage 2: Decision (Reject reason) & Official Admission Letter Modal
  const [rejectTarget, setRejectTarget] = useState<Applicant | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [letterApplicant, setLetterApplicant] = useState<Applicant | null>(null)

  const counts = {
    pending: applicants.filter((a) => normalizeAdmissionStage(a.status) === 'Pending').length,
    admitted: applicants.filter((a) => normalizeAdmissionStage(a.status) === 'Admitted').length,
    registered: applicants.filter((a) => normalizeAdmissionStage(a.status) === 'Registered').length,
    rejected: applicants.filter((a) => normalizeAdmissionStage(a.status) === 'Rejected').length,
  }

  const qNorm = searchQuery.trim().toLowerCase()
  const filtered = applicants.filter((a) => {
    const st = normalizeAdmissionStage(a.status)
    if (stageFilter !== 'ALL' && st !== stageFilter) return false
    if (!qNorm) return true
    return (
      a.name.toLowerCase().includes(qNorm) ||
      a.id.toLowerCase().includes(qNorm) ||
      a.guardianName.toLowerCase().includes(qNorm) ||
      (a.admissionLetterRef ?? '').toLowerCase().includes(qNorm)
    )
  })

  const openCreateBasic = () => {
    setEditingApplicantId(null)
    setFormFeedback(null)
    setName('')
    setGender('Female')
    setDob('')
    setApplyingFor(school.classLevels[0] ?? 'Grade 10')
    setGuardianName('')
    setGuardianPhone('')
    setEmail('')
    setBasicNote('')
    setPhotoUrl('')
    setDocs({
      birthCertificate: false,
      previousTranscript: false,
      immunizationRecord: false,
      passportPhoto: false,
    })
    setNewOpen(true)
  }

  const openEditApplicant = (app: Applicant) => {
    setEditingApplicantId(app.id)
    setFormFeedback(null)
    setName(app.name)
    setGender(app.gender)
    setDob(app.dateOfBirth || '')
    setApplyingFor(app.applyingFor)
    setGuardianName(app.guardianName)
    setGuardianPhone(app.guardianPhone)
    setEmail(app.email || '')
    setBasicNote(app.notes ?? app.transferFrom ?? '')
    setPhotoUrl('')
    setDocs({ ...app.documents })
    setNewOpen(true)
  }

  const handleGenerateBlankForm = (format: 'pdf' | 'docx' = 'pdf') => {
    const formSerial = `FORM-${new Date().getFullYear()}-${String(applicants.length + 1).padStart(4, '0')}`
    exportDocument(
      {
        filenameBase: `application-form-${school.shortCode.toLowerCase()}-${formSerial}`,
        title: `${school.schoolName} — Official Admission Application Form`,
        subtitle: `Session: ${school.currentSession} · Form Serial: ${formSerial} · Verification: ${school.shortCode}-${formSerial}`,
        sheetName: 'Application Form',
        sections: [
          {
            heading: 'Section A: Applicant Biodata',
            headers: ['Field', 'Applicant Entry'],
            rows: [
              ['Full Name (Surname First)', '______________________________________________'],
              ['Gender', '[  ] Female    [  ] Male'],
              ['Date of Birth (DD/MM/YYYY)', '____ / ____ / ________'],
              [`Class / ${terms.cohortSingular} Applied For`, school.classLevels.join(' / ')],
              ['Previous School Attended', '______________________________________________'],
              ['Email Address (if any)', '______________________________________________'],
            ],
          },
          {
            heading: `Section B: ${terms.guardianLabel} Contact Details`,
            headers: ['Field', 'Guardian Entry'],
            rows: [
              [`${terms.guardianLabel} Full Name`, '______________________________________________'],
              ['Relationship to Applicant', '______________________________________________'],
              ['Primary Phone Number', '______________________________________________'],
              ['Residential Address', '______________________________________________'],
            ],
          },
          {
            heading: 'Section C: Required Documents Checklist (Office Use)',
            headers: ['Document', 'Attached'],
            rows: [
              ['Birth Certificate / Notification Copy', '[  ] Yes   [  ] No'],
              ['Previous School Report / Transcript', '[  ] Yes   [  ] No'],
              ['Immunization / Medical Record', '[  ] Yes   [  ] No'],
              ['2 Passport-Size Photographs', '[  ] Yes   [  ] No'],
            ],
          },
        ],
      },
      format
    )
    onNotice(`Generated blank Admission Application Form (${formSerial}) as ${format.toUpperCase()}.`)
  }

  const handleSaveBasic = (e: FormEvent) => {
    e.preventDefault()
    const missing: string[] = []
    if (!name.trim()) missing.push('Applicant Full Name is required.')
    if (!guardianName.trim()) missing.push('Parent / Guardian Name is required.')
    if (missing.length > 0) {
      setFormFeedback({
        type: 'error',
        title: 'Please complete the required fields before submitting:',
        details: missing,
      })
      return
    }
    setFormFeedback(null)

    if (editingApplicantId) {
      onUpdateApplicant(editingApplicantId, (prev) => ({
        ...prev,
        name: name.trim(),
        gender,
        dateOfBirth: dob || prev.dateOfBirth,
        applyingFor,
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim() || prev.guardianPhone,
        email: email.trim(),
        notes: basicNote.trim() || undefined,
        transferFrom: basicNote.trim() || prev.transferFrom,
        documents: { ...docs },
      }))
      onNotice(`Application ${editingApplicantId} (${name.trim()}) updated and saved successfully.`)
    } else {
      const nextId = generateNextApplicantId(applicants.map((a) => a.id))
      onAddApplicant({
        id: nextId,
        name: name.trim(),
        gender,
        dateOfBirth: dob,
        applyingFor,
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim() || '+256 700 000000',
        email: email.trim(),
        appliedDate: todayIso,
        status: 'Pending',
        notes: basicNote.trim() || undefined,
        transferFrom: basicNote.trim() || undefined,
        documents: { ...docs, passportPhoto: docs.passportPhoto || Boolean(photoUrl) },
      })
      onNotice(`Application ${nextId} for ${name.trim()} submitted successfully and queued for Admissions review.`)
    }

    setName('')
    setGuardianName('')
    setGuardianPhone('')
    setBasicNote('')
    setEditingApplicantId(null)
    setNewOpen(false)
  }

  const handleAdmitDecision = (app: Applicant) => {
    const letterRef =
      app.admissionLetterRef ?? generateAdmissionLetterRef(school.shortCode, app.id)
    const updated: Applicant = {
      ...app,
      status: 'Admitted',
      admissionLetterRef: letterRef,
      decisionDate: todayIso,
    }
    onUpdateApplicant(app.id, () => updated)
    setLetterApplicant(updated)
    onNotice(`${app.name} admitted — Admission Letter ${letterRef} generated.`)
  }

  const handleConfirmReject = (e: FormEvent) => {
    e.preventDefault()
    if (!rejectTarget) return
    const reason = rejectReason.trim()
    onUpdateApplicant(rejectTarget.id, (prev) => ({
      ...prev,
      status: 'Rejected',
      decisionDate: todayIso,
      decisionNote: reason || 'Application declined by Admissions Committee.',
    }))
    onNotice(`Marked ${rejectTarget.name} (${rejectTarget.id}) as Rejected.`)
    setRejectTarget(null)
    setRejectReason('')
  }

  const buildLetterHtmlFor = (app: Applicant) =>
    buildAdmissionLetterHtml({
      letterRef:
        app.admissionLetterRef ?? generateAdmissionLetterRef(school.shortCode, app.id),
      decisionDate: app.decisionDate ?? app.appliedDate,
      schoolName: school.schoolName,
      schoolMotto: school.motto,
      currentSession: school.currentSession,
      applicantName: app.name,
      applicationId: app.id,
      classOrProgramme: app.applyingFor,
      guardianName: app.guardianName,
      guardianPhone: app.guardianPhone,
      learnerTermSingular: terms.learnerSingular,
      studentNumber: app.studentNumber,
      decisionNote: app.decisionNote,
    })

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Admissions"
        count={applicants.length}
        breadcrumb={{ current: 'Admissions', onHome: onNavigateHome }}
        actions={
          <>
            {onOpenPolicySettings && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenPolicySettings}
                className="h-9 rounded-[var(--radius-md)]"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                Configure ID &amp; Policy
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleGenerateBlankForm('pdf')}
              className="h-9 rounded-[var(--radius-md)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Blank Application Form (PDF)
            </Button>
            {onOpenRegistration && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenRegistration()}
                className="h-9 rounded-[var(--radius-md)]"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Registration Queue{counts.admitted > 0 ? ` (${counts.admitted})` : ''}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={openCreateBasic}
              className="h-9 whitespace-nowrap rounded-[var(--radius-md)] px-4 text-xs font-medium shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Application
            </Button>
          </>
        }
      />

      {/* 4 Admissions Pipeline KPIs */}
      <KpiCardGrid ariaLabel="Admissions pipeline stages">
        <KpiCard
          label="Pending Review"
          value={counts.pending}
          helper="Awaiting decision"
          icon={Clock}
          tone="amber"
          onClick={() => setStageFilter((prev) => (prev === 'Pending' ? 'ALL' : 'Pending'))}
        />
        <KpiCard
          label="Admitted"
          value={counts.admitted}
          helper="Ready for registration"
          icon={FileText}
          tone="blue"
          onClick={() => onOpenRegistration?.()}
        />
        <KpiCard
          label={`Registered ${terms.learnerPlural}`}
          value={counts.registered}
          helper="Student ID issued"
          icon={UserPlus}
          tone="emerald"
          onClick={() => setStageFilter((prev) => (prev === 'Registered' ? 'ALL' : 'Registered'))}
        />
        <KpiCard
          label="Rejected"
          value={counts.rejected}
          helper="Declined applications"
          icon={X}
          tone="rose"
          onClick={() => setStageFilter((prev) => (prev === 'Rejected' ? 'ALL' : 'Rejected'))}
        />
      </KpiCardGrid>

      {/* Soft Capacity Enforcement Banner */}
      {(capacityStatus === 'warn_90' ||
        capacityStatus === 'grace_100_to_110' ||
        capacityStatus === 'blocked_over_110') && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border px-4 py-3 text-xs',
            capacityStatus === 'blocked_over_110'
              ? 'border-red-200 bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
              : 'border-amber-200 bg-[#FEF3C7]/60 text-[#92400E]'
          )}
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {capacityStatus === 'blocked_over_110'
              ? `Enrolment capacity exceeded (${capacitySummary ?? '110%+'}). Creating new ${terms.learnerSingular.toLowerCase()} profiles is paused until you upgrade.`
              : `Approaching active licence capacity (${capacitySummary ?? '90%+'}). Plan a perpetual capacity upgrade.`}
          </span>
          {onOpenLicensing && (
            <Button type="button" size="sm" variant="outline" onClick={onOpenLicensing}>
              Open Licensing &amp; Capacity
            </Button>
          )}
        </div>
      )}

      {/* Main Applications Workbench */}
      <SurfaceCard as="section" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, App ID, guardian, or ref..."
              className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-9 pr-3 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={stageFilter}
              onValueChange={(v) => setStageFilter(v as 'ALL' | SimpleAdmissionStage)}
            >
              <SelectTrigger
                aria-label="Filter applications by stage"
                className={cn(
                  'h-9 gap-2 px-3 text-xs font-medium',
                  stageFilter !== 'ALL' &&
                    'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 text-[var(--color-accent)]'
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{stageFilter === 'ALL' ? 'All Applications' : stageFilter}</span>
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Applications ({applicants.length})</SelectItem>
                <SelectItem value="Pending">Pending ({counts.pending})</SelectItem>
                <SelectItem value="Admitted">Admitted ({counts.admitted})</SelectItem>
                <SelectItem value="Registered">Registered ({counts.registered})</SelectItem>
                <SelectItem value="Rejected">Rejected ({counts.rejected})</SelectItem>
              </SelectContent>
            </Select>

            <span className="whitespace-nowrap text-xs text-[var(--color-muted)]">
              Showing{' '}
              <strong className="font-semibold text-[var(--color-ink)]">{filtered.length}</strong> of{' '}
              {applicants.length}
            </span>

            {(stageFilter !== 'ALL' || searchQuery.trim() !== '') && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStageFilter('ALL')
                  setSearchQuery('')
                }}
                className="h-9 gap-1.5 px-2.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </Button>
            )}
          </div>
        </div>

        <DataTableShell>
          <DataTable>
            <DataTableHead>
              <DataTableTh>Applicant &amp; ID</DataTableTh>
              <DataTableTh>{terms.cohortSingular}</DataTableTh>
              <DataTableTh>{terms.guardianLabel}</DataTableTh>
              <DataTableTh>Stage</DataTableTh>
              <DataTableTh align="right">Actions</DataTableTh>
            </DataTableHead>
            <tbody>
              {filtered.map((app) => {
                const stage = normalizeAdmissionStage(app.status)
                const rowActions: RowActionItem[] = []
                if (stage === 'Pending') {
                  rowActions.push(
                    {
                      id: 'admit',
                      label: 'Admit & Generate Letter',
                      icon: Check,
                      tone: 'success',
                      onClick: () => handleAdmitDecision(app),
                    },
                    {
                      id: 'reject',
                      label: 'Reject Application',
                      icon: X,
                      tone: 'danger',
                      onClick: () => {
                        setRejectTarget(app)
                        setRejectReason('')
                      },
                    }
                  )
                } else if (stage === 'Admitted') {
                  rowActions.push(
                    ...(onOpenRegistration
                      ? [
                          {
                            id: 'register',
                            label: canCreateStudent
                              ? `Proceed to ${terms.learnerSingular} Registration`
                              : 'Capacity Paused',
                            icon: ArrowRight,
                            tone: 'primary' as const,
                            disabled: !canCreateStudent,
                            onClick: () => onOpenRegistration(app.id),
                          },
                        ]
                      : []),
                    {
                      id: 'letter',
                      label: 'Preview Admission Letter',
                      icon: FileText,
                      tone: 'secondary',
                      onClick: () => setLetterApplicant(app),
                    },
                    {
                      id: 'print',
                      label: 'Print Admission Letter',
                      icon: Printer,
                      inMenu: true,
                      onClick: () => printAdmissionLetter(buildLetterHtmlFor(app)),
                    },
                    {
                      id: 'download',
                      label: 'Download Letter (.html)',
                      icon: Download,
                      inMenu: true,
                      onClick: () =>
                        downloadAdmissionLetter(
                          buildLetterHtmlFor(app),
                          `admission-letter-${app.id.toLowerCase()}.html`
                        ),
                    }
                  )
                } else if (stage === 'Registered') {
                  if (app.studentId && onViewStudent) {
                    rowActions.push({
                      id: 'view-student',
                      label: `Open ${terms.learnerSingular} Record`,
                      icon: Eye,
                      tone: 'primary',
                      onClick: () => onViewStudent(app.studentId!),
                    })
                  }
                  rowActions.push(
                    {
                      id: 'letter',
                      label: 'Preview Admission Letter',
                      icon: FileText,
                      inMenu: true,
                      onClick: () => setLetterApplicant(app),
                    },
                    {
                      id: 'print',
                      label: 'Print Admission Letter',
                      icon: Printer,
                      inMenu: true,
                      onClick: () => printAdmissionLetter(buildLetterHtmlFor(app)),
                    },
                    {
                      id: 'download',
                      label: 'Download Letter (.html)',
                      icon: Download,
                      inMenu: true,
                      onClick: () =>
                        downloadAdmissionLetter(
                          buildLetterHtmlFor(app),
                          `admission-letter-${app.id.toLowerCase()}.html`
                        ),
                    }
                  )
                } else if (stage === 'Rejected') {
                  rowActions.push({
                    id: 'reopen',
                    label: 'Reopen for Review',
                    icon: RotateCcw,
                    tone: 'secondary',
                    onClick: () => {
                      onUpdateApplicant(app.id, (prev) => ({
                        ...prev,
                        status: 'Pending',
                        decisionNote: undefined,
                      }))
                      onNotice(`Reopened ${app.name} for admission review.`)
                    },
                  })
                }

                rowActions.push({
                  id: 'edit-app',
                  label: 'Edit Application',
                  icon: Pencil,
                  inMenu: true,
                  dividerBefore: rowActions.length > 0,
                  onClick: () => openEditApplicant(app),
                })

                if (onDeleteApplicant) {
                  rowActions.push({
                    id: 'delete-app',
                    label: 'Delete Application',
                    icon: Trash2,
                    tone: 'danger',
                    inMenu: true,
                    onClick: () => {
                      onDeleteApplicant(app.id)
                      onNotice(`Deleted admission application ${app.id} (${app.name}).`)
                    },
                  })
                }

                return (
                  <DataTableRow key={app.id}>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-[var(--color-ink)]">{app.name}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-[var(--color-muted)]">
                        <span className="font-mono font-semibold text-[var(--color-accent)]">
                          {app.id}
                        </span>
                        {app.admissionLetterRef && (
                          <span className="font-mono">· {app.admissionLetterRef}</span>
                        )}
                        {app.studentNumber && (
                          <span className="font-mono font-semibold text-[#15803D]">
                            · {app.studentNumber}
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-[var(--color-muted)]">
                        {app.gender} · Applied {app.appliedDate}
                      </p>
                      {(app.notes || app.transferFrom) && (
                        <p className="text-[10px] text-[var(--color-muted)]">
                          {app.notes ?? app.transferFrom}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[var(--color-body)]">{app.applyingFor}</td>
                    <td className="px-3 py-3">
                      <p className="text-[var(--color-ink)]">{app.guardianName}</p>
                      <p className="text-[10px] text-[var(--color-muted)]">{app.guardianPhone}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                          getStageBadgeClass(stage)
                        )}
                      >
                        {stage}
                      </span>
                      {stage === 'Registered' &&
                        app.studentId &&
                        (() => {
                          const activeEnr = enrollments.find(
                            (e) =>
                              e.studentId === app.studentId &&
                              (e.status === 'Enrolled' || e.status === 'Pending Approval')
                          )
                          return (
                            <div className="mt-1">
                              {activeEnr ? (
                                <span className="inline-flex rounded-full bg-[#DBEAFE] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                  {activeEnr.status} · {activeEnr.period}
                                </span>
                              ) : (
                                <span className="inline-flex rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-medium text-[#B45309]">
                                  Not Enrolled Yet
                                </span>
                              )}
                            </div>
                          )
                        })()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <TableRowActions
                        menuLabel={`Actions for ${app.name}`}
                        actions={rowActions}
                      />
                    </td>
                  </DataTableRow>
                )
              })}
              {filtered.length === 0 && (
                <DataTableEmpty
                  colSpan={5}
                  message="No admission applications match this filter."
                />
              )}
            </tbody>
          </DataTable>
        </DataTableShell>
      </SurfaceCard>

      {/* Step 1: Full Application Slide-Over Workspace */}
      <SlideOver open={newOpen} onOpenChange={setNewOpen}>
        <SlideOverContent size="lg">
          <SlideOverHeader>
            <SlideOverTitle>
              {editingApplicantId ? 'Edit Application' : 'New Admission Application'}
            </SlideOverTitle>
            <SlideOverDescription>
              {editingApplicantId
                ? `Update candidate details for ${editingApplicantId}.`
                : `Collect complete candidate biodata, guardian contacts, and documents at ${school.schoolName}.`}
            </SlideOverDescription>
          </SlideOverHeader>
          <form noValidate onSubmit={handleSaveBasic} className="space-y-3 text-xs">
            <FormFeedbackBanner feedback={formFeedback} />

            <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Applicant portrait"
                  className="h-12 w-12 rounded-[var(--radius-md)] border border-[var(--color-border)] object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] text-[10px] text-[var(--color-muted)]">
                  Photo
                </div>
              )}
              <input
                ref={applicantPhotoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  void readResizedImageFile(file, { maxBytes: 4 * 1024 * 1024, maxDimension: 512 })
                    .then((url) => {
                      setPhotoUrl(url)
                      setDocs((d) => ({ ...d, passportPhoto: true }))
                    })
                    .catch((err) =>
                      setFormFeedback({
                        type: 'error',
                        title: 'Could not import applicant photo:',
                        details: [err instanceof Error ? err.message : 'Please try another image.'],
                      })
                    )
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-[11px]"
                onClick={() => applicantPhotoRef.current?.click()}
              >
                Import Applicant Photo
              </Button>
            </div>

            <div>
              <label className="mb-1 block font-medium text-[var(--color-body)]">
                Applicant Full Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Grace N. Namukasa"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Male' | 'Female')}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Applying For ({terms.cohortSingular})
                </label>
                <select
                  value={applyingFor}
                  onChange={(e) => setApplyingFor(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                >
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  {terms.guardianLabel} Name *
                </label>
                <input
                  required
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Parent / Guardian"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Contact Phone *
                </label>
                <input
                  required
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="+256 772 000000"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="guardian@example.com"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-medium text-[var(--color-body)]">
                Previous School / Notes
              </label>
              <input
                value={basicNote}
                onChange={(e) => setBasicNote(e.target.value)}
                placeholder="Previous school name and admission notes"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>

            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
              <p className="font-semibold text-[var(--color-ink)]">Submitted Documents Checklist</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    ['birthCertificate', 'Birth Certificate'],
                    ['previousTranscript', 'Previous Transcript / Report'],
                    ['immunizationRecord', 'Medical / Immunization Record'],
                    ['passportPhoto', 'Passport Photo'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={docs[key]}
                      onChange={(e) => setDocs((prev) => ({ ...prev, [key]: e.target.checked }))}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setNewOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" className="h-9 px-4">
                Save Application
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      {/* Step 2A: Reject Decision Confirmation Modal */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Decline Admission Application</DialogTitle>
            <DialogDescription>
              Record rejection decision for {rejectTarget?.name} ({rejectTarget?.id}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmReject} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                Reason / Decision Note (Optional)
              </label>
              <input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Class capacity reached or missing entry requirements"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="h-9 bg-rose-600 px-4 text-white hover:bg-rose-700"
              >
                Confirm Reject
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Step 2B: Official Admission Letter Modal */}
      <Dialog
        open={Boolean(letterApplicant)}
        onOpenChange={(open) => !open && setLetterApplicant(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Official Admission Letter</DialogTitle>
            <DialogDescription>
              {school.schoolName} · {school.currentSession}
            </DialogDescription>
          </DialogHeader>
          {letterApplicant && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] p-5 text-xs leading-relaxed text-[var(--color-body)]">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                  <div>
                    <p className="text-sm font-bold text-[var(--color-ink)]">
                      {school.schoolName}
                    </p>
                    <p className="text-[11px] text-[var(--color-muted)]">{school.motto}</p>
                  </div>
                  <div className="text-right text-[11px]">
                    <p className="font-semibold text-[var(--color-ink)]">
                      Ref:{' '}
                      {letterApplicant.admissionLetterRef ??
                        generateAdmissionLetterRef(school.shortCode, letterApplicant.id)}
                    </p>
                    <p className="text-[var(--color-muted)]">
                      Decision Date: {letterApplicant.decisionDate ?? letterApplicant.appliedDate}
                    </p>
                  </div>
                </div>

                <p>
                  <strong>To:</strong> {letterApplicant.guardianName} ({letterApplicant.guardianPhone})
                </p>

                <p className="font-bold uppercase text-[var(--color-ink)] underline">
                  RE: Offer of Admission into {letterApplicant.applyingFor}
                </p>

                <p>
                  We are pleased to offer <strong>{letterApplicant.name}</strong> admission into{' '}
                  <strong>{letterApplicant.applyingFor}</strong> at{' '}
                  <strong>{school.schoolName}</strong> for <strong>{school.currentSession}</strong>.
                </p>

                {letterApplicant.studentNumber && (
                  <p className="font-semibold text-[#15803D]">
                    Assigned {terms.learnerSingular} Registration No: {letterApplicant.studentNumber}
                  </p>
                )}

                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3 text-[11px]">
                  <p className="font-semibold text-[var(--color-ink)]">
                    Next Step — Complete {terms.learnerSingular} Registration:
                  </p>
                  <p className="mt-1 text-[var(--color-muted)]">
                    Proceed to the {terms.learnerSingular} Registration page to capture full biodata, stream placement, emergency contacts, and opening fee setup.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => printAdmissionLetter(buildLetterHtmlFor(letterApplicant))}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Letter
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadAdmissionLetter(
                        buildLetterHtmlFor(letterApplicant),
                        `admission-letter-${letterApplicant.id.toLowerCase()}.html`
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                </div>

                {normalizeAdmissionStage(letterApplicant.status) === 'Admitted' &&
                  onOpenRegistration && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={!canCreateStudent}
                      onClick={() => {
                        const target = letterApplicant
                        setLetterApplicant(null)
                        onOpenRegistration(target.id)
                      }}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Proceed to Registration
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
