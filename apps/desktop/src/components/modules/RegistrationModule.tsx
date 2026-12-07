import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  Clock,
  Eye,
  FileText,
  Plus,
  Search,
  Settings2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import type { DirectStudentRegistrationPayload } from '@/components/modules/StudentsModule'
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { Applicant, ManagedStudent } from '@/data/mockSchoolCore'
import { normalizeAdmissionStage } from '@/lib/admissionLetter'
import {
  evaluateEnrollmentEligibility,
  generateStudentId,
  type CreateEnrollmentInput,
  type EnrollmentRecord,
} from '@/lib/studentLifecycle'
import { cn } from '@/lib/utils'
import type { CapacityStatus } from '@/services/ipc'

export interface StudentRegistrationPayload {
  dateOfBirth: string
  department: string
  classLevel: string
  stream: string
  guardianRelation: string
  guardianPhone: string
  email: string
  address: string
  bloodGroup: string
  allergies: string
  emergencyContactName: string
  emergencyContactPhone: string
  admissionDate: string
  customStudentNumber?: string
  customFields?: Record<string, string>
  enrollImmediately: boolean
  enrollmentPeriod?: string
  enrollmentType?: string
}

interface RegistrationModuleProps {
  applicants: Applicant[]
  students: ManagedStudent[]
  enrollments: EnrollmentRecord[]
  selectedApplicantId?: string | null
  capacityStatus?: CapacityStatus
  canCreateStudent?: boolean
  capacitySummary?: string
  onClearSelectedApplicant?: () => void
  onOpenLicensing?: () => void
  onOpenPolicySettings?: () => void
  onOpenAdmissions?: () => void
  onNavigateHome?: () => void
  onRegisterApplicant: (
    applicant: Applicant,
    registration: StudentRegistrationPayload
  ) => { studentId: string; studentNumber: string }
  onDirectRegisterStudent: (
    payload: DirectStudentRegistrationPayload
  ) => { studentId: string; studentNumber: string }
  onEnrollStudent: (payload: CreateEnrollmentInput) => void
  onViewStudent?: (studentId: string) => void
  onNotice: (message: string) => void
}

export function RegistrationModule({
  applicants,
  students,
  enrollments,
  selectedApplicantId,
  capacityStatus = 'ok',
  canCreateStudent = true,
  capacitySummary,
  onClearSelectedApplicant,
  onOpenLicensing,
  onOpenPolicySettings,
  onOpenAdmissions,
  onNavigateHome,
  onRegisterApplicant,
  onDirectRegisterStudent,
  onEnrollStudent,
  onViewStudent,
  onNotice,
}: RegistrationModuleProps) {
  const { school, terms, enrollmentPeriods } = useSchoolConfig()
  const taxonomy = school.erpTaxonomy
  const studentCustomFields = school.customFields.filter((f) => f.entity === 'student')
  const todayIso = new Date().toISOString().slice(0, 10)
  const defaultPeriod = enrollmentPeriods[0] ?? school.currentSession
  const defaultEnrollType = school.enrollmentPolicy.enrollmentTypes[0] ?? 'Day'
  const defaultStream = taxonomy.streams[0] ?? 'Section A'
  const defaultDept = taxonomy.departments[0] ?? 'General'

  const [activeTab, setActiveTab] = useState<'queue' | 'registered'>('queue')
  const [searchQuery, setSearchQuery] = useState('')

  // Applicant registration dialog state
  const [regTarget, setRegTarget] = useState<Applicant | null>(null)
  const [directOpen, setDirectOpen] = useState(false)

  // Shared registration form state (used for both admitted applicant & direct registration)
  const [regName, setRegName] = useState('')
  const [regGender, setRegGender] = useState<'Male' | 'Female'>('Female')
  const [regDob, setRegDob] = useState('2010-05-10')
  const [regClassLevel, setRegClassLevel] = useState(school.classLevels[0] ?? 'Grade 10')
  const [regStream, setRegStream] = useState(defaultStream)
  const [regDepartment, setRegDepartment] = useState(defaultDept)
  const [regGuardianName, setRegGuardianName] = useState('')
  const [regRelation, setRegRelation] = useState('Parent')
  const [regPhone, setRegPhone] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regAddress, setRegAddress] = useState('')
  const [regBloodGroup, setRegBloodGroup] = useState('O+')
  const [regAllergies, setRegAllergies] = useState('None')
  const [regEmergencyName, setRegEmergencyName] = useState('')
  const [regEmergencyPhone, setRegEmergencyPhone] = useState('')
  const [regDate, setRegDate] = useState(todayIso)
  const [regUseCustomId, setRegUseCustomId] = useState(false)
  const [regCustomId, setRegCustomId] = useState('')
  const [regCustomFields, setRegCustomFields] = useState<Record<string, string>>({})
  const [regEnrollNow, setRegEnrollNow] = useState(
    school.enrollmentPolicy.mode === 'auto_on_registration'
  )
  const [regEnrollPeriod, setRegEnrollPeriod] = useState(defaultPeriod)
  const [regEnrollType, setRegEnrollType] = useState(defaultEnrollType)

  // Quick period enrollment modal for registered students not yet enrolled
  const [enrollStudentTarget, setEnrollStudentTarget] = useState<ManagedStudent | null>(null)
  const [enrollPeriod, setEnrollPeriod] = useState(defaultPeriod)
  const [enrollType, setEnrollType] = useState(defaultEnrollType)
  const [overrideReason, setOverrideReason] = useState('')

  const admittedQueue = useMemo(
    () => applicants.filter((a) => normalizeAdmissionStage(a.status) === 'Admitted'),
    [applicants]
  )
  const registeredApplicants = useMemo(
    () => applicants.filter((a) => normalizeAdmissionStage(a.status) === 'Registered'),
    [applicants]
  )

  const getActiveEnrollmentFor = (studentId: string) =>
    enrollments.find(
      (e) =>
        e.studentId === studentId &&
        e.period === defaultPeriod &&
        (e.status === 'Enrolled' || e.status === 'Pending Approval')
    )

  const awaitingEnrollmentCount = useMemo(
    () =>
      students.filter((s) => s.status === 'Active' && !getActiveEnrollmentFor(s.id)).length,
    [students, enrollments, defaultPeriod]
  )

  const openApplicantRegistration = (app: Applicant) => {
    const [lvlPart, trackPart] = app.applyingFor.split(' - ')
    setDirectOpen(false)
    setRegTarget(app)
    setRegName(app.name)
    setRegGender(app.gender)
    setRegDob(app.dateOfBirth || '2010-05-10')
    setRegClassLevel(lvlPart?.trim() || school.classLevels[0] || 'Grade 10')
    setRegDepartment(trackPart?.trim() || defaultDept)
    setRegStream(defaultStream)
    setRegGuardianName(app.guardianName)
    setRegRelation('Parent')
    setRegPhone(app.guardianPhone || '')
    setRegEmail(app.email || '')
    setRegAddress(`${school.schoolName} Catchment`)
    setRegBloodGroup('O+')
    setRegAllergies('None')
    setRegEmergencyName(app.guardianName || '')
    setRegEmergencyPhone(app.guardianPhone || '')
    setRegDate(todayIso)
    setRegUseCustomId(false)
    setRegCustomId('')
    setRegCustomFields(app.customFields ? { ...app.customFields } : {})
    setRegEnrollNow(school.enrollmentPolicy.mode === 'auto_on_registration')
    setRegEnrollPeriod(defaultPeriod)
    setRegEnrollType(defaultEnrollType)
  }

  const openDirectRegistrationModal = () => {
    setRegTarget(null)
    setRegName('')
    setRegGender('Female')
    setRegDob('2010-05-10')
    setRegClassLevel(school.classLevels[0] ?? 'Grade 10')
    setRegStream(defaultStream)
    setRegDepartment(defaultDept)
    setRegGuardianName('')
    setRegRelation('Parent')
    setRegPhone('')
    setRegEmail('')
    setRegAddress(`${school.schoolName} Catchment`)
    setRegBloodGroup('O+')
    setRegAllergies('None')
    setRegEmergencyName('')
    setRegEmergencyPhone('')
    setRegDate(todayIso)
    setRegUseCustomId(false)
    setRegCustomId('')
    setRegCustomFields({})
    setRegEnrollNow(school.enrollmentPolicy.mode === 'auto_on_registration')
    setRegEnrollPeriod(defaultPeriod)
    setRegEnrollType(defaultEnrollType)
    setDirectOpen(true)
  }

  // Deep-link from Admissions ("Proceed to Registration")
  useEffect(() => {
    if (!selectedApplicantId) return
    const target = applicants.find(
      (a) => a.id === selectedApplicantId && normalizeAdmissionStage(a.status) === 'Admitted'
    )
    if (target) {
      setActiveTab('queue')
      openApplicantRegistration(target)
    }
    onClearSelectedApplicant?.()
  }, [selectedApplicantId, applicants])

  const computedPreviewId = generateStudentId(
    school.studentIdPolicy,
    {
      schoolShortCode: school.shortCode,
      admissionDate: regDate,
      classLevel: regClassLevel || school.classLevels[0],
      department: regDepartment || defaultDept,
      gender: regTarget ? regTarget.gender : regGender,
      period: regEnrollPeriod || school.currentSession,
    },
    students
  )

  const handleCompleteRegistration = (e: FormEvent) => {
    e.preventDefault()
    if (!canCreateStudent) {
      onNotice('Active student capacity reached. Upgrade licence before registering new profiles.')
      return
    }

    if (regTarget) {
      const result = onRegisterApplicant(regTarget, {
        dateOfBirth: regDob,
        department: regDepartment.trim() || defaultDept,
        classLevel: regClassLevel.trim() || school.classLevels[0] || 'Grade 10',
        stream: regStream,
        guardianRelation: regRelation.trim() || 'Guardian',
        guardianPhone: regPhone.trim() || regTarget.guardianPhone,
        email: regEmail.trim(),
        address: regAddress.trim() || `${school.schoolName} Catchment`,
        bloodGroup: regBloodGroup.trim() || 'O+',
        allergies: regAllergies.trim() || 'None',
        emergencyContactName: regEmergencyName.trim() || regTarget.guardianName,
        emergencyContactPhone: regEmergencyPhone.trim() || regPhone.trim() || regTarget.guardianPhone,
        admissionDate: regDate,
        customStudentNumber:
          regUseCustomId && regCustomId.trim() ? regCustomId.trim() : undefined,
        customFields: Object.keys(regCustomFields).length > 0 ? regCustomFields : undefined,
        enrollImmediately:
          regEnrollNow || school.enrollmentPolicy.mode === 'auto_on_registration',
        enrollmentPeriod: regEnrollPeriod,
        enrollmentType: regEnrollType,
      })
      setRegTarget(null)
      onNotice(
        `Registered ${regTarget.name} — assigned ${terms.learnerSingular} ID ${result.studentNumber}.`
      )
      return
    }

    if (!regName.trim() || !regGuardianName.trim()) return
    const result = onDirectRegisterStudent({
      name: regName.trim(),
      gender: regGender,
      dateOfBirth: regDob,
      classLevel: regClassLevel.trim() || school.classLevels[0] || 'Grade 10',
      stream: regStream,
      department: regDepartment.trim() || defaultDept,
      guardianName: regGuardianName.trim(),
      guardianRelation: regRelation.trim() || 'Parent',
      guardianPhone: regPhone.trim() || '+256 700 000000',
      email: regEmail.trim(),
      address: regAddress.trim() || `${school.schoolName} Catchment`,
      bloodGroup: regBloodGroup.trim() || 'O+',
      allergies: regAllergies.trim() || 'None',
      emergencyContactName: regEmergencyName.trim() || regGuardianName.trim(),
      emergencyContactPhone: regEmergencyPhone.trim() || regPhone.trim() || '+256 700 000000',
      admissionDate: regDate,
      customStudentNumber:
        regUseCustomId && regCustomId.trim() ? regCustomId.trim() : undefined,
      customFields: Object.keys(regCustomFields).length > 0 ? regCustomFields : undefined,
      enrollImmediately:
        regEnrollNow || school.enrollmentPolicy.mode === 'auto_on_registration',
      enrollmentPeriod: regEnrollPeriod,
      enrollmentType: regEnrollType,
    })
    setDirectOpen(false)
    onNotice(
      `Registered ${regName.trim()} directly — assigned ${terms.learnerSingular} ID ${result.studentNumber}.`
    )
  }

  const qNorm = searchQuery.trim().toLowerCase()
  const filteredQueue = admittedQueue.filter(
    (a) =>
      !qNorm ||
      a.name.toLowerCase().includes(qNorm) ||
      a.id.toLowerCase().includes(qNorm) ||
      (a.admissionLetterRef ?? '').toLowerCase().includes(qNorm) ||
      a.applyingFor.toLowerCase().includes(qNorm)
  )

  const filteredRegisteredStudents = students.filter(
    (s) =>
      !qNorm ||
      s.name.toLowerCase().includes(qNorm) ||
      s.studentNumber.toLowerCase().includes(qNorm) ||
      s.classLevel.toLowerCase().includes(qNorm) ||
      s.department.toLowerCase().includes(qNorm)
  )

  const registrationModalOpen = Boolean(regTarget) || directOpen

  return (
    <div className="space-y-4">
      <ModuleHeader
        title={`${terms.learnerSingular} Registration`}
        count={admittedQueue.length}
        breadcrumb={{ current: `${terms.learnerSingular} Registration`, onHome: onNavigateHome }}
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
                ID &amp; Policy Rules
              </Button>
            )}
            {onOpenAdmissions && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenAdmissions}
                className="h-9 rounded-[var(--radius-md)]"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Admissions
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={!canCreateStudent}
              onClick={openDirectRegistrationModal}
              className="h-9 whitespace-nowrap rounded-[var(--radius-md)] px-4 text-xs font-medium shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Direct Registration
            </Button>
          </>
        }
      />

      {/* 4 Registration Summary KPIs */}
      <KpiCardGrid ariaLabel="Student registration summary">
        <KpiCard
          label="Ready to Register"
          value={admittedQueue.length}
          helper="Admitted applicants"
          icon={Clock}
          tone="blue"
          onClick={() => setActiveTab('queue')}
        />
        <KpiCard
          label="Registered from Intake"
          value={registeredApplicants.length}
          helper="Admission letter converted"
          icon={UserCheck}
          tone="emerald"
          onClick={() => setActiveTab('registered')}
        />
        <KpiCard
          label="Awaiting Period Enroll"
          value={awaitingEnrollmentCount}
          helper={defaultPeriod}
          icon={CalendarPlus}
          tone="amber"
          onClick={() => setActiveTab('registered')}
        />
        <KpiCard
          label={`Total ${terms.learnerPlural}`}
          value={students.length}
          helper={`ID format: ${school.studentIdPolicy.pattern}`}
          icon={Users}
          tone="violet"
          onClick={() => setActiveTab('registered')}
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
              ? `Enrolment capacity exceeded (${capacitySummary ?? '110%+'}). New ${terms.learnerSingular.toLowerCase()} registration is paused.`
              : `Approaching active licence capacity (${capacitySummary ?? '90%+'}).`}
          </span>
          {onOpenLicensing && (
            <Button type="button" size="sm" variant="outline" onClick={onOpenLicensing}>
              Open Licensing
            </Button>
          )}
        </div>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'queue' | 'registered')}
      >
        <TabsList className="border-b-0 pb-0" aria-label="Registration views">
          <TabsTrigger value="queue">Admitted Queue ({admittedQueue.length})</TabsTrigger>
          <TabsTrigger value="registered">
            Registered {terms.learnerPlural} ({students.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="mt-4">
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
                  placeholder="Search admitted applicant, letter ref..."
                  className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-9 pr-3 text-xs"
                />
              </div>

              <span className="text-xs text-[var(--color-muted)]">
                Showing <strong className="text-[var(--color-ink)]">{filteredQueue.length}</strong>{' '}
                admitted candidate(s) ready for ID issuance
              </span>
            </div>

            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Applicant &amp; Letter Ref</DataTableTh>
                  <DataTableTh>{terms.cohortSingular}</DataTableTh>
                  <DataTableTh>{terms.guardianLabel}</DataTableTh>
                  <DataTableTh>Decision Date</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {filteredQueue.map((app) => {
                    const actions: RowActionItem[] = [
                      {
                        id: 'register',
                        label: canCreateStudent
                          ? `Complete ${terms.learnerSingular} Registration`
                          : 'Capacity Paused',
                        icon: UserPlus,
                        tone: 'primary',
                        disabled: !canCreateStudent,
                        onClick: () => openApplicantRegistration(app),
                      },
                    ]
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
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{app.applyingFor}</td>
                        <td className="px-3 py-3">
                          <p className="text-[var(--color-ink)]">{app.guardianName}</p>
                          <p className="text-[10px] text-[var(--color-muted)]">
                            {app.guardianPhone}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-xs text-[var(--color-muted)]">
                          {app.decisionDate ?? app.appliedDate}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions
                            menuLabel={`Registration actions for ${app.name}`}
                            actions={actions}
                          />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {filteredQueue.length === 0 && (
                    <DataTableEmpty
                      colSpan={5}
                      message="No admitted candidates waiting for registration. Admit applicants from Admissions or click Direct Registration."
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="registered" className="mt-4">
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
                  placeholder={`Search registered ${terms.learnerPlural.toLowerCase()} or ID...`}
                  className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-9 pr-3 text-xs"
                />
              </div>

              <span className="text-xs text-[var(--color-muted)]">
                Showing{' '}
                <strong className="text-[var(--color-ink)]">
                  {filteredRegisteredStudents.length}
                </strong>{' '}
                registered record(s)
              </span>
            </div>

            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>{terms.learnerSingular} &amp; ID</DataTableTh>
                  <DataTableTh>
                    {terms.cohortSingular} &amp; {terms.departmentLabel}
                  </DataTableTh>
                  <DataTableTh>{terms.guardianLabel}</DataTableTh>
                  <DataTableTh>Enrollment ({defaultPeriod})</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {filteredRegisteredStudents.map((stu) => {
                    const activeEnr = getActiveEnrollmentFor(stu.id)
                    const actions: RowActionItem[] = [
                      ...(onViewStudent
                        ? [
                            {
                              id: 'open',
                              label: `Open ${terms.learnerSingular} Record`,
                              icon: Eye,
                              tone: 'primary' as const,
                              onClick: () => onViewStudent(stu.id),
                            },
                          ]
                        : []),
                      ...(!activeEnr
                        ? [
                            {
                              id: 'enroll',
                              label: `Enroll for ${defaultPeriod}`,
                              icon: CalendarPlus,
                              tone: 'secondary' as const,
                              onClick: () => {
                                setEnrollStudentTarget(stu)
                                setEnrollPeriod(defaultPeriod)
                                setEnrollType(defaultEnrollType)
                                setOverrideReason('')
                              },
                            },
                          ]
                        : []),
                    ]
                    return (
                      <DataTableRow key={stu.id}>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{stu.name}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-[var(--color-muted)]">
                            <span className="font-mono font-semibold text-[var(--color-accent)]">
                              {stu.studentNumber}
                            </span>
                            {stu.admissionLetterRef && (
                              <span className="font-mono">· {stu.admissionLetterRef}</span>
                            )}
                            <span>· Reg {stu.admissionDate}</span>
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-medium text-[var(--color-ink)]">
                            {stu.classLevel} · {stu.stream}
                          </p>
                          <p className="text-[11px] text-[var(--color-muted)]">{stu.department}</p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="text-[var(--color-ink)]">
                            {stu.guardianName} ({stu.guardianRelation})
                          </p>
                          <p className="text-[10px] text-[var(--color-muted)]">
                            {stu.guardianPhone}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          {activeEnr ? (
                            <span className="inline-flex rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                              {activeEnr.status} · {activeEnr.enrollmentType}
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-semibold text-[#B45309]">
                              Not Enrolled Yet
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions
                            menuLabel={`Actions for ${stu.name}`}
                            actions={actions}
                          />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {filteredRegisteredStudents.length === 0 && (
                    <DataTableEmpty
                      colSpan={5}
                      message={`No registered ${terms.learnerPlural.toLowerCase()} match your search.`}
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Complete Registration Modal (Admitted Applicant OR Direct Walk-In) */}
      <Dialog
        open={registrationModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setRegTarget(null)
            setDirectOpen(false)
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {regTarget
                ? `Complete ${terms.learnerSingular} Registration`
                : `Direct ${terms.learnerSingular} Registration`}
            </DialogTitle>
            <DialogDescription>
              {regTarget
                ? `Register ${regTarget.name} (${regTarget.id}${regTarget.admissionLetterRef ? ` · ${regTarget.admissionLetterRef}` : ''}) and generate an institutional ${terms.learnerSingular.toLowerCase()} ID.`
                : `Capture biodata, placement, guardian contacts, and issue a ${terms.learnerSingular.toLowerCase()} ID directly.`}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleCompleteRegistration}
            className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-xs"
          >
            {/* Generated ID Policy Preview */}
            <div className="rounded-[var(--radius-md)] border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-accent)]">
                    Generated {terms.learnerSingular} ID Preview
                  </p>
                  <p className="font-mono text-sm font-bold text-[var(--color-ink)]">
                    {regUseCustomId && regCustomId.trim()
                      ? regCustomId.trim()
                      : computedPreviewId}
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-body)]">
                  <input
                    type="checkbox"
                    checked={regUseCustomId}
                    onChange={(e) => setRegUseCustomId(e.target.checked)}
                  />
                  Override manual ID
                </label>
              </div>
              {regUseCustomId && (
                <input
                  required
                  value={regCustomId}
                  onChange={(e) => setRegCustomId(e.target.value)}
                  placeholder="Enter custom student number..."
                  className="mt-2 h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 font-mono text-xs"
                />
              )}
            </div>

            {!regTarget && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium text-[var(--color-body)]">
                    {terms.learnerSingular} Full Name *
                  </label>
                  <input
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Samuel K. Okoth"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[var(--color-body)]">Gender</label>
                  <select
                    value={regGender}
                    onChange={(e) => setRegGender(e.target.value as 'Male' | 'Female')}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
              </div>
            )}

            {/* Placement */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  {terms.cohortSingular} *
                </label>
                <select
                  value={regClassLevel}
                  onChange={(e) => setRegClassLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                >
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Stream / Section
                </label>
                <select
                  value={regStream}
                  onChange={(e) => setRegStream(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                >
                  {taxonomy.streams.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  {terms.departmentLabel}
                </label>
                <select
                  value={regDepartment}
                  onChange={(e) => setRegDepartment(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 text-xs"
                >
                  {taxonomy.departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Biodata & Dates */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Date of Birth *
                </label>
                <input
                  type="date"
                  required
                  value={regDob}
                  onChange={(e) => setRegDob(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Registration Date *
                </label>
                <input
                  type="date"
                  required
                  value={regDate}
                  onChange={(e) => setRegDate(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Student / Parent Email
                </label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="student@school.edu"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            {/* Guardian & Emergency */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {!regTarget && (
                <div>
                  <label className="mb-1 block font-medium text-[var(--color-body)]">
                    {terms.guardianLabel} Name *
                  </label>
                  <input
                    required
                    value={regGuardianName}
                    onChange={(e) => setRegGuardianName(e.target.value)}
                    placeholder="Parent / Guardian"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Guardian Relationship
                </label>
                <input
                  value={regRelation}
                  onChange={(e) => setRegRelation(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Guardian Phone *
                </label>
                <input
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+256 772 000000"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              {regTarget && (
                <div>
                  <label className="mb-1 block font-medium text-[var(--color-body)]">
                    Home Address
                  </label>
                  <input
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>
              )}
            </div>

            {!regTarget && (
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Home Address
                </label>
                <input
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            )}

            {/* Medical & Emergency Backup */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Blood Group
                </label>
                <input
                  value={regBloodGroup}
                  onChange={(e) => setRegBloodGroup(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Allergies / Notes
                </label>
                <input
                  value={regAllergies}
                  onChange={(e) => setRegAllergies(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Emergency Contact
                </label>
                <input
                  value={regEmergencyName}
                  onChange={(e) => setRegEmergencyName(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">
                  Emergency Phone
                </label>
                <input
                  value={regEmergencyPhone}
                  onChange={(e) => setRegEmergencyPhone(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            {/* Dynamic Custom Registration Fields */}
            {studentCustomFields.length > 0 && (
              <div className="grid grid-cols-1 gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3 sm:grid-cols-2">
                {studentCustomFields.map((field) => (
                  <div key={field.id}>
                    <label className="mb-1 block font-medium text-[var(--color-body)]">
                      {field.label} {field.required ? '*' : ''}
                    </label>
                    {field.fieldType === 'select' ? (
                      <select
                        required={field.required}
                        value={regCustomFields[field.id] ?? ''}
                        onChange={(e) =>
                          setRegCustomFields((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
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
                        value={regCustomFields[field.id] ?? ''}
                        onChange={(e) =>
                          setRegCustomFields((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Period Enrollment Option */}
            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
              <label className="flex items-center gap-2 font-semibold text-[var(--color-ink)]">
                <input
                  type="checkbox"
                  checked={
                    regEnrollNow || school.enrollmentPolicy.mode === 'auto_on_registration'
                  }
                  disabled={school.enrollmentPolicy.mode === 'auto_on_registration'}
                  onChange={(e) => setRegEnrollNow(e.target.checked)}
                />
                Enroll into an academic period right after registration
              </label>

              {(regEnrollNow || school.enrollmentPolicy.mode === 'auto_on_registration') && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <select
                    aria-label="Initial enrollment period"
                    value={regEnrollPeriod}
                    onChange={(e) => setRegEnrollPeriod(e.target.value)}
                    className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                  >
                    {enrollmentPeriods.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Enrollment type"
                    value={regEnrollType}
                    onChange={(e) => setRegEnrollType(e.target.value)}
                    className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                  >
                    {school.enrollmentPolicy.enrollmentTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setRegTarget(null)
                  setDirectOpen(false)
                }}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" className="h-9 px-4">
                Complete Registration &amp; Issue ID
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Period Enrollment Modal */}
      <Dialog
        open={Boolean(enrollStudentTarget)}
        onOpenChange={(open) => !open && setEnrollStudentTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Enroll Registered {terms.learnerSingular}</DialogTitle>
            <DialogDescription>
              {enrollStudentTarget?.name} ({enrollStudentTarget?.studentNumber})
            </DialogDescription>
          </DialogHeader>

          {enrollStudentTarget &&
            (() => {
              const check = evaluateEnrollmentEligibility(
                enrollStudentTarget,
                enrollPeriod,
                enrollments,
                school.enrollmentPolicy
              )
              const canSubmit =
                check.eligible || (check.canOverride && overrideReason.trim().length > 0)
              return (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!canSubmit) return
                    onEnrollStudent({
                      studentId: enrollStudentTarget.id,
                      period: enrollPeriod,
                      classLevel: enrollStudentTarget.classLevel,
                      stream: enrollStudentTarget.stream,
                      department: enrollStudentTarget.department,
                      enrollmentType: enrollType,
                      overrideReason: !check.eligible ? overrideReason.trim() : undefined,
                      notes: 'Enrolled via Student Registration workbench',
                    })
                    setEnrollStudentTarget(null)
                    onNotice(`Enrolled ${enrollStudentTarget.name} into ${enrollPeriod}.`)
                  }}
                  className="space-y-3 text-xs"
                >
                  <div>
                    <label className="mb-1 block font-medium text-[var(--color-body)]">
                      Academic Period
                    </label>
                    <select
                      value={enrollPeriod}
                      onChange={(e) => setEnrollPeriod(e.target.value)}
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      {enrollmentPeriods.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[var(--color-body)]">
                      Enrollment Mode
                    </label>
                    <select
                      value={enrollType}
                      onChange={(e) => setEnrollType(e.target.value)}
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      {school.enrollmentPolicy.enrollmentTypes.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  {!check.eligible && (
                    <div className="space-y-2 rounded-[var(--radius-md)] border border-amber-200 bg-[#FEF3C7]/60 p-3 text-[#92400E]">
                      <p className="font-semibold">Policy Notice</p>
                      <ul className="list-disc pl-4">
                        {check.blockers.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                      {check.canOverride && (
                        <input
                          required
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                          placeholder="Mandatory policy override reason..."
                          className="h-8 w-full rounded-[var(--radius-sm)] border border-amber-300 bg-white px-2.5 text-xs text-[var(--color-ink)]"
                        />
                      )}
                    </div>
                  )}
                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEnrollStudentTarget(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      variant="primary"
                      disabled={!canSubmit}
                      className="h-9 px-4"
                    >
                      Confirm Enrollment
                    </Button>
                  </div>
                </form>
              )
            })()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
