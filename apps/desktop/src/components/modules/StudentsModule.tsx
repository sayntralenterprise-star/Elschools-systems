import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  BookOpen,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Filter,
  HeartPulse,
  IdCard,
  Layers,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  Undo2,
  UserCheck,
  UserPlus,
} from 'lucide-react'
import { StudentAvatar } from '@/components/Avatars'
import { readResizedImageFile } from '@/lib/imageUpload'
import {
  InstitutionalIdCardDrawer,
  type IdCardPersonData,
} from '@/components/InstitutionalIdCardDrawer'
import { StudentAnalyticsView } from '@/components/StudentAnalyticsView'
import { StudentBulkEditPanel } from '@/components/StudentBulkEditPanel'
import { Button } from '@/components/ui/button'
import { FormFeedbackBanner, type FormFeedbackState } from '@/components/ui/form-feedback'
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
import {
  SlideOver,
  SlideOverContent,
  SlideOverDescription,
  SlideOverHeader,
  SlideOverTitle,
} from '@/components/ui/slide-over'
import { EmptyState } from '@/components/ui/empty-state'
import { IconActionTooltipButton, TableRowActions } from '@/components/ui/row-actions'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  getEffectiveFieldValue,
  isFieldChanged,
  revertFieldChange,
  revertRowChanges,
  stageFieldEditForRows,
  summarizeStagedChanges,
  validateStagedStudentEdits,
  type EditableStudentFieldKey,
  type StagedStudentChangesMap,
} from '@/lib/bulkEditEngine'
import type {
  AcademicTermRecord,
  ManagedStudent,
  StudentActivityEvent,
  StudentBehaviourItem,
  StudentStatus,
  SubjectCourse,
} from '@/data/mockSchoolCore'
import {
  buildAdmissionLetterHtml,
  downloadAdmissionLetter,
  generateAdmissionLetterRef,
  printAdmissionLetter,
} from '@/lib/admissionLetter'
import { getNextProgressionLevel } from '@/lib/erpTaxonomy'
import {
  buildStudentDossierReportHtml,
  computeStudentDossierAnalytics,
  downloadDossierHtml,
  printDossierHtml,
} from '@/lib/studentAnalytics'
import {
  evaluateEnrollmentEligibility,
  generateStudentId,
  type CreateEnrollmentInput,
  type EnrollmentRecord,
  type EnrollmentStatus,
} from '@/lib/studentLifecycle'
import { cn } from '@/lib/utils'

export interface DirectStudentRegistrationPayload {
  name: string
  gender: 'Male' | 'Female'
  dateOfBirth: string
  classLevel: string
  stream: string
  department: string
  guardianName: string
  guardianRelation: string
  guardianPhone: string
  email: string
  address: string
  bloodGroup: string
  allergies: string
  emergencyContactName: string
  emergencyContactPhone: string
  admissionDate: string
  photoUrl?: string
  customStudentNumber?: string
  customFields?: Record<string, string>
  enrollImmediately: boolean
  enrollmentPeriod?: string
  enrollmentType?: string
  enrolledCourses?: string[]
}

interface StudentsModuleProps {
  students: ManagedStudent[]
  courses: SubjectCourse[]
  academicRecords: AcademicTermRecord[]
  enrollments: EnrollmentRecord[]
  behaviourRecords: StudentBehaviourItem[]
  activityLog: StudentActivityEvent[]
  selectedStudentId?: string
  openRecordSignal?: number
  onSelectStudentId?: (id: string) => void
  onUpdateStatus: (id: string, status: StudentStatus) => void
  onUpdateStudentCustomField: (id: string, fieldId: string, value: string) => void
  onDirectRegisterStudent: (
    payload: DirectStudentRegistrationPayload
  ) => { studentId: string; studentNumber: string }
  onEnrollStudent: (payload: CreateEnrollmentInput) => void
  onUpdateEnrollmentStatus: (enrollmentId: string, status: EnrollmentStatus) => void
  onBulkEnroll: (
    studentIds: string[],
    period: string,
    enrollmentType: string,
    overrideReason?: string
  ) => number
  onAddAcademicRecord: (record: AcademicTermRecord) => void
  onAddBehaviourNote: (item: StudentBehaviourItem) => void
  onPromoteStudent: (studentId: string, nextClass: string, nextStream?: string) => void
  onBulkUpdateStudents: (staged: StagedStudentChangesMap) => number
  onUpdateStudentProfile?: (id: string, updates: Partial<ManagedStudent>) => void
  onDeleteStudent?: (id: string) => void
  onOpenPolicySettings?: () => void
  onOpenAttendance: () => void
  onOpenFees: () => void
  onOpenHealth: () => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

function getStudentStatusStyle(status: string): string {
  const s = status.toLowerCase()
  if (s === 'active') return 'bg-[#DCFCE7] text-[#15803D]'
  if (s === 'graduated' || s === 'alumni') return 'bg-[#DBEAFE] text-[#1D4ED8]'
  if (s === 'transferred' || s === 'academic leave' || s === 'on leave') {
    return 'bg-[#FEF3C7] text-[#B45309]'
  }
  if (s === 'suspended' || s === 'withdrawn') return 'bg-[#FEE2E2] text-[#B91C1C]'
  return 'bg-[var(--color-surface-muted)] text-[var(--color-ink)]'
}

function getEnrollmentStatusStyle(status: string): string {
  const s = status.toLowerCase()
  if (s === 'enrolled') return 'bg-[#DBEAFE] text-[#1D4ED8]'
  if (s === 'pending approval' || s === 'pending') return 'bg-[#FEF3C7] text-[#B45309]'
  if (s === 'completed') return 'bg-[#DCFCE7] text-[#15803D]'
  if (s === 'withdrawn') return 'bg-[#FEE2E2] text-[#B91C1C]'
  return 'bg-[#E5E7EB] text-[#374151]'
}

function getActivityCategoryStyle(category: StudentActivityEvent['category']): string {
  if (category === 'enrollment') return 'bg-[#DBEAFE] text-[#1D4ED8]'
  if (category === 'registration' || category === 'admission') return 'bg-[#DCFCE7] text-[#15803D]'
  if (category === 'promotion') return 'bg-[#EDE9FE] text-[#6D28D9]'
  if (category === 'status') return 'bg-[#FEF3C7] text-[#B45309]'
  if (category === 'conduct') return 'bg-[#FCE7F3] text-[#BE185D]'
  return 'bg-[var(--color-surface-muted)] text-[var(--color-ink)]'
}

type RecordTabId = 'overview' | 'enrollments' | 'profile' | 'medical' | 'audit'

export function StudentsModule({
  students,
  courses,
  academicRecords,
  enrollments,
  behaviourRecords,
  activityLog,
  selectedStudentId,
  openRecordSignal = 0,
  onSelectStudentId,
  onUpdateStatus,
  onUpdateStudentCustomField,
  onDirectRegisterStudent,
  onEnrollStudent,
  onUpdateEnrollmentStatus,
  onBulkEnroll,
  onAddAcademicRecord,
  onAddBehaviourNote,
  onPromoteStudent,
  onBulkUpdateStudents,
  onUpdateStudentProfile,
  onDeleteStudent,
  onOpenPolicySettings,
  onOpenAttendance,
  onOpenFees,
  onOpenHealth,
  onNavigateHome,
  onNotice,
}: StudentsModuleProps) {
  const { school, terms, gradingPlugin, formatCurrency, enrollmentPeriods } = useSchoolConfig()
  const taxonomy = school.erpTaxonomy
  const studentCustomFields = school.customFields.filter((f) => f.entity === 'student')
  const todayIso = new Date().toISOString().slice(0, 10)
  const defaultPeriod = enrollmentPeriods[0] ?? school.currentSession
  const defaultEnrollType = school.enrollmentPolicy.enrollmentTypes[0] ?? 'Day'
  const defaultStream = taxonomy.streams[0] ?? 'Section A'
  const defaultDept = taxonomy.departments[0] ?? 'General'

  const [viewMode, setViewMode] = useState<'list' | 'record'>('list')
  const [recordTab, setRecordTab] = useState<RecordTabId>('overview')

  // List filters & selection
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [classFilter, setClassFilter] = useState<string>('ALL')
  const [periodView, setPeriodView] = useState<string>(defaultPeriod)
  const [enrollFilter, setEnrollFilter] = useState<'ALL' | 'ENROLLED' | 'UNENROLLED'>('ALL')
  const [listCheckedIds, setListCheckedIds] = useState<string[]>([])
  const [expandedRowIds, setExpandedRowIds] = useState<string[]>([])
  const [stagedChanges, setStagedChanges] = useState<StagedStudentChangesMap>({})
  const [panelState, setPanelState] = useState<{
    open: boolean
    mode: 'bulk' | 'single'
    singleStudentId?: string
    focusedField?: EditableStudentFieldKey | null
  }>({ open: false, mode: 'bulk' })
  const selectAllRef = useRef<HTMLInputElement | null>(null)
  const [internalId, setInternalId] = useState<string>(selectedStudentId ?? students[0]?.id ?? '')

  // Behaviour inline form state
  const [newBehCategory, setNewBehCategory] = useState(
    taxonomy.behaviourCategories[0] ?? 'Commendation'
  )
  const [newBehNote, setNewBehNote] = useState('')
  const [newBehPoints, setNewBehPoints] = useState('+3')

  // Modals
  const [letterOpen, setLetterOpen] = useState(false)
  const [directoryViewMode, setDirectoryViewMode] = useState<'list' | 'grid'>('list')
  const [idCardPerson, setIdCardPerson] = useState<IdCardPersonData | null>(null)
  const [dossierOpen, setDossierOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ManagedStudent | null>(null)
  const [promoteOpen, setPromoteOpen] = useState(false)
  const [promoteNextClass, setPromoteNextClass] = useState('')
  const [promoteNextStream, setPromoteNextStream] = useState(defaultStream)

  // Direct Registration Full-Page State
  const [registerOpen, setRegisterOpen] = useState(false)
  const [regFeedback, setRegFeedback] = useState<FormFeedbackState | null>(null)
  const [regFieldErrors, setRegFieldErrors] = useState<Record<string, string>>({})
  const [regName, setRegName] = useState('')
  const [regPhotoUrl, setRegPhotoUrl] = useState('')
  const [regGender, setRegGender] = useState<'Male' | 'Female'>('Female')
  const [regDob, setRegDob] = useState('2010-05-10')
  const [regClassLevel, setRegClassLevel] = useState(school.classLevels[0] ?? 'Grade 10')
  const [regStream, setRegStream] = useState(defaultStream)
  const [regDept, setRegDept] = useState(defaultDept)
  const [regGuardianName, setRegGuardianName] = useState('')
  const [regGuardianRelation, setRegGuardianRelation] = useState('Parent')
  const [regGuardianPhone, setRegGuardianPhone] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regAddress, setRegAddress] = useState('')
  const [regBloodGroup, setRegBloodGroup] = useState('O+')
  const [regAllergies, setRegAllergies] = useState('None')
  const [regEmergencyName, setRegEmergencyName] = useState('')
  const [regEmergencyPhone, setRegEmergencyPhone] = useState('')
  const [regDate, setRegDate] = useState(todayIso)
  const [regUseCustomId, setRegUseCustomId] = useState(false)
  const [regCustomId, setRegCustomId] = useState('')
  const regPhotoInputRef = useRef<HTMLInputElement | null>(null)

  // Edit Student Profile Slide-Over State
  const [editProfileOpen, setEditProfileOpen] = useState(false)
  const [editFeedback, setEditFeedback] = useState<FormFeedbackState | null>(null)
  const [editName, setEditName] = useState('')
  const [editPhotoUrl, setEditPhotoUrl] = useState('')
  const [editGender, setEditGender] = useState<'Male' | 'Female'>('Female')
  const [editDob, setEditDob] = useState('')
  const [editClassLevel, setEditClassLevel] = useState('')
  const [editStream, setEditStream] = useState('')
  const [editDept, setEditDept] = useState('')
  const [editGuardianName, setEditGuardianName] = useState('')
  const [editGuardianRelation, setEditGuardianRelation] = useState('Parent')
  const [editGuardianPhone, setEditGuardianPhone] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editAddress, setEditAddress] = useState('')
  const [editBloodGroup, setEditBloodGroup] = useState('O+')
  const [editAllergies, setEditAllergies] = useState('None')
  const [editEmergencyName, setEditEmergencyName] = useState('')
  const [editEmergencyPhone, setEditEmergencyPhone] = useState('')
  const editPhotoInputRef = useRef<HTMLInputElement | null>(null)
  const [regCustomFields, setRegCustomFields] = useState<Record<string, string>>({})
  const [regEnrollNow, setRegEnrollNow] = useState(
    school.enrollmentPolicy.mode === 'auto_on_registration'
  )
  const [regEnrollPeriod, setRegEnrollPeriod] = useState(defaultPeriod)
  const [regEnrollType, setRegEnrollType] = useState(defaultEnrollType)
  const [regCourseCodes, setRegCourseCodes] = useState<string[]>([])

  // Single-Student Period & Course Enrollment Modal
  const [enrollModalOpen, setEnrollModalOpen] = useState(false)
  const [targetPeriod, setTargetPeriod] = useState(defaultPeriod)
  const [enrollClassLevel, setEnrollClassLevel] = useState('')
  const [enrollStream, setEnrollStream] = useState(defaultStream)
  const [enrollDept, setEnrollDept] = useState(defaultDept)
  const [enrollType, setEnrollType] = useState(defaultEnrollType)
  const [enrollCourseCodes, setEnrollCourseCodes] = useState<string[]>([])
  const [enrollNotes, setEnrollNotes] = useState('')
  const [allowOverrideChecked, setAllowOverrideChecked] = useState(false)
  const [overrideReason, setOverrideReason] = useState('')

  // Bulk Period Enrollment Modal
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkPeriod, setBulkPeriod] = useState(defaultPeriod)
  const [bulkType, setBulkType] = useState(defaultEnrollType)
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([])
  const [bulkOverrideReason, setBulkOverrideReason] = useState('')

  useEffect(() => {
    if (selectedStudentId) {
      setInternalId(selectedStudentId)
    }
  }, [selectedStudentId])

  useEffect(() => {
    if (openRecordSignal > 0 && selectedStudentId) {
      setInternalId(selectedStudentId)
      setViewMode('record')
      setRecordTab('overview')
    }
  }, [openRecordSignal, selectedStudentId])

  useEffect(() => {
    if (enrollmentPeriods.length > 0 && !enrollmentPeriods.includes(periodView)) {
      setPeriodView(enrollmentPeriods[0]!)
    }
    if (enrollmentPeriods.length > 0 && !enrollmentPeriods.includes(regEnrollPeriod)) {
      setRegEnrollPeriod(enrollmentPeriods[0]!)
    }
    if (enrollmentPeriods.length > 0 && !enrollmentPeriods.includes(targetPeriod)) {
      setTargetPeriod(enrollmentPeriods[0]!)
    }
    if (enrollmentPeriods.length > 0 && !enrollmentPeriods.includes(bulkPeriod)) {
      setBulkPeriod(enrollmentPeriods[0]!)
    }
  }, [enrollmentPeriods, periodView, regEnrollPeriod, targetPeriod, bulkPeriod])

  const activeId = selectedStudentId ?? internalId

  const openStudentRecord = (id: string, tab: RecordTabId = 'overview') => {
    setInternalId(id)
    onSelectStudentId?.(id)
    setRecordTab(tab)
    setViewMode('record')
  }

  const openEditProfileModal = (stu?: ManagedStudent) => {
    const target = stu ?? selected
    if (!target) return
    setEditFeedback(null)
    setEditName(target.name)
    setEditPhotoUrl(target.photoUrl ?? '')
    setEditGender(target.gender === 'Male' ? 'Male' : 'Female')
    setEditDob(target.dateOfBirth)
    setEditClassLevel(target.classLevel)
    setEditStream(target.stream)
    setEditDept(target.department)
    setEditGuardianName(target.guardianName)
    setEditGuardianRelation(target.guardianRelation)
    setEditGuardianPhone(target.guardianPhone)
    setEditEmail(target.email)
    setEditAddress(target.address)
    setEditBloodGroup(target.bloodGroup || 'O+')
    setEditAllergies(target.allergies || 'None')
    setEditEmergencyName(target.emergencyContactName)
    setEditEmergencyPhone(target.emergencyContactPhone)
    setEditProfileOpen(true)
  }

  const handleSaveProfileEdit = (e: FormEvent) => {
    e.preventDefault()
    if (!selected) return
    const missing: string[] = []
    if (!editName.trim()) missing.push(`${terms.learnerSingular} full name is required.`)
    if (!editGuardianName.trim()) missing.push(`${terms.guardianLabel} name is required.`)
    if (missing.length > 0) {
      setEditFeedback({
        type: 'error',
        title: 'Please fix the highlighted fields before saving:',
        details: missing,
      })
      return
    }
    onUpdateStudentProfile?.(selected.id, {
      name: editName.trim(),
      photoUrl: editPhotoUrl || undefined,
      gender: editGender,
      dateOfBirth: editDob,
      classLevel: editClassLevel,
      stream: editStream,
      department: editDept.trim() || defaultDept,
      guardianName: editGuardianName.trim(),
      guardianRelation: editGuardianRelation.trim() || 'Parent',
      guardianPhone: editGuardianPhone.trim(),
      email: editEmail.trim(),
      address: editAddress.trim(),
      bloodGroup: editBloodGroup,
      allergies: editAllergies.trim() || 'None',
      emergencyContactName: editEmergencyName.trim() || editGuardianName.trim(),
      emergencyContactPhone: editEmergencyPhone.trim() || editGuardianPhone.trim(),
    })
    setEditProfileOpen(false)
    onNotice(`Updated profile for ${editName.trim()} (${selected.studentNumber}).`)
  }

  const getPeriodEnrollmentForStudent = (studentId: string, period: string) =>
    enrollments.find(
      (e) =>
        e.studentId === studentId &&
        e.period === period &&
        (e.status === 'Enrolled' || e.status === 'Pending Approval')
    )

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false
      if (classFilter !== 'ALL' && s.classLevel !== classFilter) return false
      const activeInPeriod = Boolean(getPeriodEnrollmentForStudent(s.id, periodView))
      if (enrollFilter === 'ENROLLED' && !activeInPeriod) return false
      if (enrollFilter === 'UNENROLLED' && activeInPeriod) return false
      const q = query.trim().toLowerCase()
      if (!q) return true
      return (
        s.name.toLowerCase().includes(q) ||
        s.studentNumber.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.classLevel.toLowerCase().includes(q)
      )
    })
  }, [students, statusFilter, classFilter, enrollFilter, periodView, query, enrollments])

  const enrolledInPeriodCount = useMemo(
    () => students.filter((s) => Boolean(getPeriodEnrollmentForStudent(s.id, periodView))).length,
    [students, enrollments, periodView]
  )

  const allFilteredChecked =
    filtered.length > 0 && filtered.every((s) => listCheckedIds.includes(s.id))
  const someFilteredChecked = filtered.some((s) => listCheckedIds.includes(s.id))

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someFilteredChecked && !allFilteredChecked
    }
  }, [someFilteredChecked, allFilteredChecked])

  const stagedSummary = useMemo(
    () => summarizeStagedChanges(students, stagedChanges),
    [students, stagedChanges]
  )

  const validationErrors = useMemo(
    () =>
      validateStagedStudentEdits(students, stagedChanges, {
        classLevels: school.classLevels,
        streams: taxonomy.streams,
        departments: taxonomy.departments,
        statuses: taxonomy.studentStatuses,
      }),
    [students, stagedChanges, school.classLevels, taxonomy]
  )

  const toggleExpandRow = (id: string) => {
    setExpandedRowIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const openBulkPanel = () => {
    setPanelState({ open: true, mode: 'bulk', focusedField: null })
  }

  const openQuickEditPanel = (studentId: string, focusedField?: EditableStudentFieldKey) => {
    setPanelState({
      open: true,
      mode: 'single',
      singleStudentId: studentId,
      focusedField: focusedField ?? null,
    })
  }

  const handleStageField = (
    rowIds: string[],
    field: EditableStudentFieldKey,
    value: string
  ) => {
    setStagedChanges((prev) => stageFieldEditForRows(students, prev, rowIds, field, value))
  }

  const handleApplyStagedChanges = () => {
    if (stagedSummary.totalFieldChanges === 0 || validationErrors.length > 0) return
    const updatedCount = onBulkUpdateStudents(stagedChanges)
    setStagedChanges({})
    setPanelState((prev) => ({ ...prev, open: false, focusedField: null }))
    if (updatedCount > 0) {
      onNotice(
        `Applied ${stagedSummary.totalFieldChanges} change(s) across ${updatedCount} ${terms.learnerSingular.toLowerCase()} record(s).`
      )
    }
  }

  const panelScopedStudents = useMemo(() => {
    if (panelState.mode === 'single' && panelState.singleStudentId) {
      const target = students.find((s) => s.id === panelState.singleStudentId)
      return target ? [target] : []
    }
    const checkedSet = new Set(listCheckedIds)
    return students.filter((s) => checkedSet.has(s.id))
  }, [panelState.mode, panelState.singleStudentId, students, listCheckedIds])

  const selected = students.find((s) => s.id === activeId) ?? filtered[0] ?? null
  const selectedEnrollments = selected
    ? enrollments.filter((e) => e.studentId === selected.id)
    : []
  const selectedBehaviour = selected
    ? behaviourRecords.filter((b) => b.studentId === selected.id)
    : []
  const selectedActivity = selected
    ? activityLog.filter((a) => a.studentId === selected.id)
    : []

  const getSuggestedCourses = (classLevel: string, department: string) =>
    courses
      .filter((c) => c.classes.includes(classLevel) || c.department === department)
      .map((c) => c.code)

  const previewGeneratedId = generateStudentId(
    school.studentIdPolicy,
    {
      schoolShortCode: school.shortCode,
      admissionDate: regDate,
      classLevel: regClassLevel,
      department: regDept,
      gender: regGender,
      period: regEnrollPeriod,
    },
    students
  )

  const openDirectRegister = () => {
    const firstClass = school.classLevels[0] ?? 'Grade 10'
    const firstDept = taxonomy.departments[0] ?? 'General'
    setRegName('')
    setRegGender('Female')
    setRegDob('2010-05-10')
    setRegClassLevel(firstClass)
    setRegStream(taxonomy.streams[0] ?? 'Section A')
    setRegDept(firstDept)
    setRegGuardianName('')
    setRegGuardianRelation('Parent')
    setRegGuardianPhone('')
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
    setRegEnrollPeriod(enrollmentPeriods[0] ?? school.currentSession)
    setRegEnrollType(school.enrollmentPolicy.enrollmentTypes[0] ?? 'Day')
    setRegCourseCodes(getSuggestedCourses(firstClass, firstDept))
    setRegPhotoUrl('')
    setRegFeedback(null)
    setRegFieldErrors({})
    setRegisterOpen(true)
  }

  const handleDirectRegisterSubmit = (e: FormEvent) => {
    e.preventDefault()
    const errors: Record<string, string> = {}
    if (!regName.trim()) {
      errors.regName = `${terms.learnerSingular} full name is required.`
    }
    if (!regDob.trim()) {
      errors.regDob = 'Date of birth is required.'
    }
    if (!regDate.trim()) {
      errors.regDate = 'Registration date is required.'
    }
    if (!regGuardianName.trim()) {
      errors.regGuardianName = `${terms.guardianLabel} full name is required.`
    }
    if (!regGuardianPhone.trim()) {
      errors.regGuardianPhone = `${terms.guardianLabel} phone number is required.`
    }
    if (regUseCustomId && !regCustomId.trim()) {
      errors.regCustomId = 'Enter a custom ID or uncheck "Override ID manually".'
    }
    if (Object.keys(errors).length > 0) {
      setRegFieldErrors(errors)
      setRegFeedback({
        type: 'error',
        title: 'Please review the highlighted fields before submitting:',
        details: Object.values(errors),
      })
      return
    }
    setRegFieldErrors({})
    setRegFeedback(null)
    const res = onDirectRegisterStudent({
      name: regName.trim(),
      gender: regGender,
      dateOfBirth: regDob,
      classLevel: regClassLevel,
      stream: regStream,
      department: regDept.trim() || defaultDept,
      guardianName: regGuardianName.trim(),
      guardianRelation: regGuardianRelation.trim() || 'Parent',
      guardianPhone: regGuardianPhone.trim() || '+256 700 000000',
      email: regEmail.trim(),
      address: regAddress.trim() || `${school.schoolName} Campus`,
      bloodGroup: regBloodGroup,
      allergies: regAllergies.trim() || 'None',
      emergencyContactName: regEmergencyName.trim() || regGuardianName.trim(),
      emergencyContactPhone: regEmergencyPhone.trim() || regGuardianPhone.trim(),
      admissionDate: regDate,
      photoUrl: regPhotoUrl || undefined,
      customStudentNumber:
        regUseCustomId && regCustomId.trim() ? regCustomId.trim() : undefined,
      customFields: Object.keys(regCustomFields).length > 0 ? regCustomFields : undefined,
      enrollImmediately:
        regEnrollNow || school.enrollmentPolicy.mode === 'auto_on_registration',
      enrollmentPeriod: regEnrollPeriod,
      enrollmentType: regEnrollType,
      enrolledCourses: regCourseCodes,
    })
    setRegisterOpen(false)
    openStudentRecord(res.studentId, 'overview')
    onNotice(
      `Registration submitted successfully: ${regName.trim()} was assigned ID ${res.studentNumber} and saved to the ${terms.learnerPlural} directory.`
    )
  }

  const openSingleEnrollModal = (targetStudent?: ManagedStudent) => {
    const stu = targetStudent ?? selected
    if (!stu) return
    setInternalId(stu.id)
    onSelectStudentId?.(stu.id)
    setTargetPeriod(periodView || enrollmentPeriods[0] || school.currentSession)
    setEnrollClassLevel(stu.classLevel)
    setEnrollStream(stu.stream)
    setEnrollDept(stu.department)
    setEnrollType(school.enrollmentPolicy.enrollmentTypes[0] ?? 'Day')
    setEnrollCourseCodes(getSuggestedCourses(stu.classLevel, stu.department))
    setEnrollNotes('')
    setAllowOverrideChecked(false)
    setOverrideReason('')
    setEnrollModalOpen(true)
  }

  const singleEligibility =
    selected && enrollModalOpen
      ? evaluateEnrollmentEligibility(
          selected,
          targetPeriod,
          enrollments,
          school.enrollmentPolicy
        )
      : null

  const handleSingleEnrollSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!selected || !singleEligibility) return
    if (
      !singleEligibility.eligible &&
      !(singleEligibility.canOverride && allowOverrideChecked && overrideReason.trim())
    ) {
      return
    }
    onEnrollStudent({
      studentId: selected.id,
      period: targetPeriod,
      classLevel: enrollClassLevel || selected.classLevel,
      stream: enrollStream || selected.stream,
      department: enrollDept || selected.department,
      enrollmentType: enrollType,
      enrolledCourses: enrollCourseCodes,
      notes: enrollNotes.trim() || undefined,
      overrideReason:
        !singleEligibility.eligible && allowOverrideChecked ? overrideReason.trim() : undefined,
    })
    setEnrollModalOpen(false)
  }

  const openBulkEnrollModal = (explicitIds?: string[]) => {
    const target = periodView || enrollmentPeriods[0] || school.currentSession
    setBulkPeriod(target)
    setBulkType(school.enrollmentPolicy.enrollmentTypes[0] ?? 'Day')
    setBulkOverrideReason('')
    const baseIds =
      explicitIds && explicitIds.length > 0
        ? explicitIds
        : students
            .filter(
              (s) =>
                evaluateEnrollmentEligibility(s, target, enrollments, school.enrollmentPolicy)
                  .eligible
            )
            .map((s) => s.id)
    setBulkSelectedIds(baseIds)
    setBulkOpen(true)
  }

  const handleBulkEnrollSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (bulkSelectedIds.length === 0) return
    const count = onBulkEnroll(
      bulkSelectedIds,
      bulkPeriod,
      bulkType,
      bulkOverrideReason.trim() || undefined
    )
    setBulkOpen(false)
    setListCheckedIds([])
    if (count > 0) {
      onNotice(`Enrolled ${count} ${terms.learnerPlural.toLowerCase()} into ${bulkPeriod}.`)
    }
  }

  const openPromoteModal = (targetStudent?: ManagedStudent) => {
    const stu = targetStudent ?? selected
    if (!stu) return
    setInternalId(stu.id)
    onSelectStudentId?.(stu.id)
    setPromoteNextClass(getNextProgressionLevel(stu.classLevel, school.classLevels))
    setPromoteNextStream(stu.stream)
    setPromoteOpen(true)
  }

  const handlePromoteSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!selected || !promoteNextClass) return
    onPromoteStudent(selected.id, promoteNextClass, promoteNextStream)
    setPromoteOpen(false)
    onNotice(`Progressed ${selected.name} to ${promoteNextClass}.`)
  }

  return (
    <div className="space-y-4">
      {/* VIEW 1: ERP FILTERABLE LIST VIEW */}
      {!registerOpen && (viewMode === 'list' || !selected) && (
        <>
          <ModuleHeader
            title={terms.learnerPlural}
            count={students.length}
            breadcrumb={{ current: terms.learnerPlural, onHome: onNavigateHome }}
            subtitle={
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>{periodView}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {enrolledInPeriodCount} of {students.length} enrolled
                </span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{school.enrollmentPolicy.cadence} policy</span>
              </p>
            }
            actions={
              <>
                {onOpenPolicySettings && (
                  <>
                    <div className="group relative">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        onClick={onOpenPolicySettings}
                        aria-label="Enrollment and policy settings"
                        className="h-9 w-9 border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                      >
                        <Settings2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <span className="pointer-events-none absolute right-0 top-full z-30 mt-1.5 whitespace-nowrap rounded-[var(--radius-sm)] bg-[var(--color-ink)] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        Enrollment &amp; policy settings
                      </span>
                    </div>
                    <span
                      className="mx-0.5 hidden h-5 w-px bg-[var(--color-border-subtle)] sm:block"
                      aria-hidden="true"
                    />
                  </>
                )}
                <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setDirectoryViewMode('list')}
                    aria-label="List view"
                    title="List view"
                    className={cn(
                      'inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1.5 text-xs font-medium transition-colors',
                      directoryViewMode === 'list'
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    )}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectoryViewMode('grid')}
                    aria-label="Grid card view"
                    title="Grid card view"
                    className={cn(
                      'inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1.5 text-xs font-medium transition-colors',
                      directoryViewMode === 'grid'
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openBulkEnrollModal(listCheckedIds)}
                  className="h-9 whitespace-nowrap rounded-[var(--radius-md)] border-[var(--color-border)] px-3.5 text-xs font-medium text-[var(--color-ink)]"
                >
                  <Layers className="h-3.5 w-3.5 text-[var(--color-muted)]" aria-hidden="true" />
                  {listCheckedIds.length > 0 ? `Bulk Enroll (${listCheckedIds.length})` : 'Bulk Enroll'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={openDirectRegister}
                  className="h-9 whitespace-nowrap rounded-[var(--radius-md)] px-4 text-xs font-medium shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add {terms.learnerSingular}
                </Button>
              </>
            }
          />

          {/* ERP Filter Toolbar */}
          <SurfaceCard padding="sm">
            {/* Row 1: Search & Primary Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ID, name, department..."
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] pl-9 pr-3 text-xs outline-none focus:border-[var(--color-accent)] focus:bg-[var(--color-surface)]"
                />
              </div>

              <select
                aria-label="Period view"
                value={periodView}
                onChange={(e) => setPeriodView(e.target.value)}
                className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium"
              >
                {enrollmentPeriods.map((p) => (
                  <option key={p} value={p}>
                    Period: {p}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by class level"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium"
              >
                <option value="ALL">All {terms.cohortPlural}</option>
                {school.classLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger
                  aria-label="Filter by student status"
                  className={cn(
                    'h-9 gap-2 px-3 text-xs font-medium',
                    statusFilter !== 'ALL' &&
                      'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 text-[var(--color-accent)]'
                  )}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{statusFilter === 'ALL' ? 'Status: All' : statusFilter}</span>
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  {taxonomy.studentStatuses.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={enrollFilter}
                onValueChange={(v) => setEnrollFilter(v as 'ALL' | 'ENROLLED' | 'UNENROLLED')}
              >
                <SelectTrigger
                  aria-label="Filter by period enrollment"
                  className={cn(
                    'h-9 gap-2 px-3 text-xs font-medium',
                    enrollFilter !== 'ALL' &&
                      'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 text-[var(--color-accent)]'
                  )}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {enrollFilter === 'ALL'
                        ? 'Enrollment: All'
                        : enrollFilter === 'ENROLLED'
                          ? 'Enrolled'
                          : 'Not Enrolled'}
                    </span>
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="ENROLLED">Enrolled</SelectItem>
                  <SelectItem value="UNENROLLED">Not Enrolled</SelectItem>
                </SelectContent>
              </Select>

              <div className="ml-auto flex items-center gap-2">
                <span className="whitespace-nowrap text-xs text-[var(--color-muted)]">
                  Showing{' '}
                  <strong className="font-semibold text-[var(--color-ink)]">{filtered.length}</strong>{' '}
                  of {students.length}
                </span>
                {(query.trim() !== '' ||
                  classFilter !== 'ALL' ||
                  enrollFilter !== 'ALL' ||
                  statusFilter !== 'ALL') && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setQuery('')
                      setClassFilter('ALL')
                      setEnrollFilter('ALL')
                      setStatusFilter('ALL')
                    }}
                    className="h-8 gap-1.5 px-2.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </Button>
                )}
              </div>
            </div>
          </SurfaceCard>

          {/* Contextual Live Bulk Selection & Staged Changes Bar */}
          {(listCheckedIds.length > 0 || stagedSummary.totalFieldChanges > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/70 px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {listCheckedIds.length > 0 && (
                  <>
                    <span className="rounded-full bg-[var(--color-accent)] px-2.5 py-0.5 font-bold text-white">
                      {listCheckedIds.length} selected
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={openBulkPanel}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Bulk Edit ({listCheckedIds.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openBulkEnrollModal(listCheckedIds)}
                    >
                      <Layers className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                      Bulk Enroll ({listCheckedIds.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setListCheckedIds([])}
                    >
                      Clear
                    </Button>
                  </>
                )}

                {stagedSummary.totalFieldChanges > 0 && (
                  <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 font-semibold text-[#B45309]">
                    {stagedSummary.totalFieldChanges} staged change(s) across{' '}
                    {stagedSummary.affectedRowCount} row(s)
                  </span>
                )}

                {validationErrors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const first = validationErrors[0]!
                      openQuickEditPanel(first.rowId, first.field)
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 font-semibold text-[#B91C1C] hover:underline"
                  >
                    <AlertCircle className="h-3.5 w-3.5" />
                    {validationErrors.length} error(s) — fix
                  </button>
                )}
              </div>

              {stagedSummary.totalFieldChanges > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {!panelState.open && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const firstChanged = students.find(
                          (s) => (stagedSummary.perRowChangeCount[s.id] ?? 0) > 0
                        )
                        if (listCheckedIds.length > 0) {
                          openBulkPanel()
                        } else if (firstChanged) {
                          openQuickEditPanel(firstChanged.id)
                        }
                      }}
                    >
                      Open Edit Panel
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setStagedChanges({})
                      onNotice('Discarded all staged changes.')
                    }}
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Discard All
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={validationErrors.length > 0}
                    onClick={handleApplyStagedChanges}
                  >
                    Apply {stagedSummary.totalFieldChanges}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Live Table + Optional Sticky Side-Panel Split */}
          <div
            className={cn(
              panelState.open && 'grid grid-cols-1 items-start gap-4 @3xl:grid-cols-12'
            )}
          >
            <div className={cn(panelState.open && 'min-w-0 @3xl:col-span-8')}>
              {directoryViewMode === 'grid' && !panelState.open ? (
                filtered.length === 0 ? (
                  <SurfaceCard className="p-8 text-center text-xs text-[var(--color-muted)]">
                    No {terms.learnerPlural.toLowerCase()} match the active filters.
                  </SurfaceCard>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filtered.map((student) => (
                      <div
                        key={student.id}
                        className="flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 shadow-xs transition-colors hover:border-[var(--color-accent)]/40"
                      >
                        <div className="flex items-start gap-3">
                          <StudentAvatar
                            className="h-11 w-11 shrink-0"
                            photoUrl={student.photoUrl}
                            name={student.name}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openStudentRecord(student.id, 'overview')}
                                className="truncate text-left text-sm font-bold text-[var(--color-ink)] hover:text-[var(--color-accent)] hover:underline"
                              >
                                {student.name}
                              </button>
                              <span
                                className={cn(
                                  'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                  getStudentStatusStyle(student.status)
                                )}
                              >
                                {student.status}
                              </span>
                            </div>
                            <p className="font-mono text-[11px] font-medium text-[var(--color-accent)]">
                              {student.studentNumber}
                            </p>
                            <p className="mt-1 text-xs text-[var(--color-body)]">
                              {student.classLevel} · {student.stream} · {student.department}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-[var(--color-border-subtle)] pt-2.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() =>
                              setIdCardPerson({
                                kind: 'student',
                                fullName: student.name,
                                idNumber: student.studentNumber,
                                primarySubtitle: `${student.classLevel} · ${student.stream}`,
                                secondarySubtitle: `${student.department} Department`,
                                status: student.status,
                                photoUrl: student.photoUrl,
                                phone: student.guardianPhone,
                                bloodGroup: student.bloodGroup,
                              })
                            }
                          >
                            <IdCard className="h-3 w-3" />
                            ID Card
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => openStudentRecord(student.id, 'overview')}
                          >
                            <Eye className="h-3 w-3" />
                            Dossier
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
              /* Full-Width ERP Data Table */
              <DataTableShell>
                <DataTable>
                  <DataTableHead>
                    <DataTableTh className="w-[62px] pl-3 pr-1">
                      <div className="flex items-center justify-end pr-0.5">
                        <input
                          ref={selectAllRef}
                          type="checkbox"
                          aria-label="Select all filtered students"
                          checked={allFilteredChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setListCheckedIds(filtered.map((s) => s.id))
                            } else {
                              setListCheckedIds([])
                            }
                          }}
                        />
                      </div>
                    </DataTableTh>
                    <DataTableTh>{terms.learnerSingular}</DataTableTh>
                    <DataTableTh>
                      {terms.cohortSingular} &amp; {terms.departmentLabel}
                    </DataTableTh>
                    <DataTableTh>Status &amp; Period</DataTableTh>
                    {!panelState.open && (
                      <DataTableTh className="hidden md:table-cell">Performance &amp; Balance</DataTableTh>
                    )}
                    <DataTableTh align="right">Actions</DataTableTh>
                  </DataTableHead>
                  <tbody>
                    {filtered.map((student) => {
                      const periodEnr = getPeriodEnrollmentForStudent(student.id, periodView)
                      const quickAnalytics = computeStudentDossierAnalytics(
                        student,
                        academicRecords,
                        enrollments,
                        school.passMark,
                        periodView,
                        gradingPlugin
                      )
                      const checked = listCheckedIds.includes(student.id)
                      const expanded = expandedRowIds.includes(student.id)
                      const rowChangeCount = stagedSummary.perRowChangeCount[student.id] ?? 0
                      const rowErrors = validationErrors.filter((e) => e.rowId === student.id)
                      const courseCount = periodEnr?.enrolledCourses?.length ?? 0

                      const effName = getEffectiveFieldValue(student, stagedChanges, 'name')
                      const effEmail = getEffectiveFieldValue(student, stagedChanges, 'email')
                      const effClass = getEffectiveFieldValue(student, stagedChanges, 'classLevel')
                      const effStream = getEffectiveFieldValue(student, stagedChanges, 'stream')
                      const effDept = getEffectiveFieldValue(student, stagedChanges, 'department')
                      const effStatus = getEffectiveFieldValue(student, stagedChanges, 'status')

                      const nameChanged = isFieldChanged(student, stagedChanges, 'name')
                      const emailChanged = isFieldChanged(student, stagedChanges, 'email')
                      const placementChanged =
                        isFieldChanged(student, stagedChanges, 'classLevel') ||
                        isFieldChanged(student, stagedChanges, 'stream') ||
                        isFieldChanged(student, stagedChanges, 'department')
                      const statusChanged = isFieldChanged(student, stagedChanges, 'status')

                      const tableColSpan = panelState.open ? 5 : 6

                      return (
                        <Fragment key={student.id}>
                          <DataTableRow
                            interactive
                            onClick={() => openStudentRecord(student.id)}
                            className={cn(
                              rowErrors.length > 0
                                ? 'border-l-2 border-l-red-500 bg-[#FEF2F2]/75'
                                : rowChangeCount > 0
                                  ? 'border-l-2 border-l-amber-500 bg-[#FFFBEB]/80'
                                  : checked
                                    ? 'bg-[var(--color-accent-soft)]/35'
                                    : ''
                            )}
                          >
                            <td
                              className="w-[62px] py-3 pl-3 pr-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center gap-1.5">
                                <IconActionTooltipButton
                                  label={expanded ? 'Collapse row details' : 'Expand row details'}
                                  icon={expanded ? ChevronDown : ChevronRight}
                                  tone="secondary"
                                  onClick={() => toggleExpandRow(student.id)}
                                />
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${student.name}`}
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setListCheckedIds((prev) => [...prev, student.id])
                                    } else {
                                      setListCheckedIds((prev) =>
                                        prev.filter((id) => id !== student.id)
                                      )
                                    }
                                  }}
                                />
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2.5">
                                <StudentAvatar className="h-8 w-8 shrink-0" photoUrl={student.photoUrl} name={effName} />
                                <div
                                  className={cn(
                                    'min-w-0 rounded px-1.5 py-0.5',
                                    (nameChanged || emailChanged) && 'bg-[#FEF3C7]/80',
                                    rowErrors.some(
                                      (er) => er.field === 'name' || er.field === 'email'
                                    ) && 'ring-1 ring-red-400 bg-[#FEE2E2]/60'
                                  )}
                                >
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="truncate font-semibold text-[var(--color-ink)]">
                                      {effName}
                                    </p>
                                    {rowChangeCount > 0 && (
                                      <span className="inline-flex rounded-full bg-[#FEF3C7] px-1.5 py-0.5 font-sans text-[10px] font-bold text-[#B45309]">
                                        {rowChangeCount} edit{rowChangeCount > 1 ? 's' : ''}
                                      </span>
                                    )}
                                    {rowErrors.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          openQuickEditPanel(student.id, rowErrors[0]!.field)
                                        }}
                                        className="inline-flex items-center gap-0.5 rounded-full bg-[#FEE2E2] px-1.5 py-0.5 font-sans text-[10px] font-bold text-[#B91C1C]"
                                        title={`${rowErrors[0]!.problem} Fix: ${rowErrors[0]!.howToFix}`}
                                      >
                                        <AlertCircle className="h-2.5 w-2.5" />
                                        {rowErrors.length} err
                                      </button>
                                    )}
                                  </div>
                                  <p className="mt-0.5 font-mono text-[11px] font-medium text-[var(--color-accent)]">
                                    {student.studentNumber}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div
                                className={cn(
                                  'rounded px-1.5 py-0.5',
                                  placementChanged && 'bg-[#FEF3C7]/80',
                                  rowErrors.some(
                                    (er) =>
                                      er.field === 'classLevel' ||
                                      er.field === 'stream' ||
                                      er.field === 'department'
                                  ) && 'ring-1 ring-red-400 bg-[#FEE2E2]/60'
                                )}
                              >
                                <p className="font-medium text-[var(--color-ink)]">
                                  {effClass} · {effStream}
                                </p>
                                <p className="text-[11px] text-[var(--color-muted)]">{effDept}</p>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex flex-col items-start gap-1">
                                <span
                                  className={cn(
                                    'rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                                    getStudentStatusStyle(effStatus),
                                    statusChanged && 'ring-2 ring-amber-400'
                                  )}
                                >
                                  {effStatus}
                                </span>
                                <span
                                  className={cn(
                                    'text-[11px]',
                                    periodEnr
                                      ? 'font-medium text-[var(--color-muted)]'
                                      : 'font-medium text-[#B45309]'
                                  )}
                                >
                                  {periodEnr
                                    ? `${periodEnr.status} · ${courseCount} ${terms.unitPlural.toLowerCase()}`
                                    : 'Not enrolled'}
                                </span>
                              </div>
                            </td>
                            {!panelState.open && (
                              <td className="hidden px-3 py-3 md:table-cell">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold tabular-nums text-[var(--color-ink)]">
                                    {quickAnalytics.latestAverage !== null
                                      ? `${quickAnalytics.latestAverage}% (${quickAnalytics.latestGrade})`
                                      : 'No scores'}
                                  </span>
                                  {student.feeBalance > 0 ? (
                                    <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#B45309]">
                                      {formatCurrency(student.feeBalance)} due
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-medium text-[#15803D]">
                                      Cleared
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                                  {quickAnalytics.academicStanding}
                                </p>
                              </td>
                            )}
                            <td className="px-3 py-3 text-right">
                              <TableRowActions
                                menuLabel={`More actions for ${student.name}`}
                                actions={[
                                  {
                                    id: 'open',
                                    label: `Open ${terms.learnerSingular} Record`,
                                    icon: Eye,
                                    tone: 'primary',
                                    onClick: () => openStudentRecord(student.id),
                                  },
                                  {
                                    id: 'quick-edit',
                                    label: 'Quick Edit in Panel',
                                    icon: Pencil,
                                    tone: 'secondary',
                                    onClick: () => openQuickEditPanel(student.id),
                                  },
                                  ...(rowChangeCount > 0
                                    ? [
                                        {
                                          id: 'revert-row',
                                          label: `Revert ${rowChangeCount} edit(s)`,
                                          icon: Undo2,
                                          tone: 'danger' as const,
                                          onClick: () =>
                                            setStagedChanges((prev) =>
                                              revertRowChanges(prev, student.id)
                                            ),
                                        },
                                      ]
                                    : []),
                                  {
                                    id: 'enroll',
                                    label: `Enroll in Period & ${terms.unitPlural}`,
                                    icon: CalendarPlus,
                                    inMenu: true,
                                    onClick: () => openSingleEnrollModal(student),
                                  },
                                  {
                                    id: 'promote',
                                    label: `Promote / Change ${terms.cohortSingular}`,
                                    icon: ArrowUpRight,
                                    inMenu: true,
                                    onClick: () => openPromoteModal(student),
                                  },
                                  {
                                    id: 'letter',
                                    label: 'View Admission Letter',
                                    icon: FileText,
                                    inMenu: true,
                                    onClick: () => {
                                      setInternalId(student.id)
                                      onSelectStudentId?.(student.id)
                                      setLetterOpen(true)
                                    },
                                  },
                                  {
                                    id: 'dossier',
                                    label: 'Export 360° Dossier',
                                    icon: Printer,
                                    inMenu: true,
                                    onClick: () => {
                                      setInternalId(student.id)
                                      onSelectStudentId?.(student.id)
                                      setDossierOpen(true)
                                    },
                                  },
                                  {
                                    id: 'attendance',
                                    label: 'View Attendance Log',
                                    icon: CalendarCheck2,
                                    inMenu: true,
                                    dividerBefore: true,
                                    onClick: () => {
                                      setInternalId(student.id)
                                      onSelectStudentId?.(student.id)
                                      onOpenAttendance()
                                    },
                                  },
                                  {
                                    id: 'fees',
                                    label: 'View Fees & Ledger',
                                    icon: ShieldAlert,
                                    inMenu: true,
                                    onClick: () => {
                                      setInternalId(student.id)
                                      onSelectStudentId?.(student.id)
                                      onOpenFees()
                                    },
                                  },
                                  ...(onDeleteStudent
                                    ? [
                                        {
                                          id: 'delete-student',
                                          label: `Delete ${terms.learnerSingular}`,
                                          icon: Trash2,
                                          tone: 'danger' as const,
                                          inMenu: true,
                                          dividerBefore: true,
                                          onClick: () => setDeleteTarget(student),
                                        },
                                      ]
                                    : []),
                                ]}
                              />
                            </td>
                          </DataTableRow>

                          {/* Expandable Inline Preview Drawer (Never Changes Selection) */}
                          {expanded && (
                            <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)]/75">
                              <td colSpan={tableColSpan} className="px-5 py-3.5 text-xs">
                                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                                  <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <div>
                                      <span className="text-[10px] font-semibold uppercase text-[var(--color-muted)]">
                                        Contact &amp; ID
                                      </span>
                                      <p className="font-mono font-medium text-[var(--color-ink)]">
                                        {student.studentNumber}
                                      </p>
                                      <p className="truncate text-[11px] text-[var(--color-muted)]">
                                        {effEmail}
                                      </p>
                                    </div>
                                    <div>
                                      <span className="text-[10px] font-semibold uppercase text-[var(--color-muted)]">
                                        {terms.guardianLabel}
                                      </span>
                                      <p className="font-medium text-[var(--color-ink)]">
                                        {getEffectiveFieldValue(
                                          student,
                                          stagedChanges,
                                          'guardianName'
                                        )}{' '}
                                        (
                                        {getEffectiveFieldValue(
                                          student,
                                          stagedChanges,
                                          'guardianRelation'
                                        )}
                                        )
                                      </p>
                                      <p className="text-[11px] text-[var(--color-muted)]">
                                        {getEffectiveFieldValue(
                                          student,
                                          stagedChanges,
                                          'guardianPhone'
                                        )}
                                      </p>
                                    </div>
                                    <div>
                                      <span className="text-[10px] font-semibold uppercase text-[var(--color-muted)]">
                                        Academic, Fees &amp; Address
                                      </span>
                                      <p className="font-medium text-[var(--color-ink)]">
                                        {quickAnalytics.latestAverage !== null
                                          ? `${quickAnalytics.latestAverage}% (${quickAnalytics.latestGrade})`
                                          : 'No scores'}{' '}
                                        · {formatCurrency(student.feeBalance)} balance
                                      </p>
                                      <p className="text-[11px] text-[var(--color-muted)]">
                                        DOB {student.dateOfBirth} ·{' '}
                                        {getEffectiveFieldValue(
                                          student,
                                          stagedChanges,
                                          'address'
                                        )}
                                      </p>
                                    </div>
                                    <div>
                                      <span className="text-[10px] font-semibold uppercase text-[var(--color-muted)]">
                                        Assigned {terms.unitPlural} ({periodView})
                                      </span>
                                      <div className="mt-1 flex flex-wrap gap-1">
                                        {periodEnr?.enrolledCourses &&
                                        periodEnr.enrolledCourses.length > 0 ? (
                                          periodEnr.enrolledCourses.map((c) => (
                                            <span
                                              key={c}
                                              className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[10px]"
                                            >
                                              {c}
                                            </span>
                                          ))
                                        ) : (
                                          <span className="text-[11px] text-[var(--color-muted)]">
                                            None for {periodView}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => openSingleEnrollModal(student)}
                                    >
                                      <CalendarPlus className="h-3.5 w-3.5" />
                                      Enroll
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => openQuickEditPanel(student.id)}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                      Quick Edit
                                    </Button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                    {filtered.length === 0 && (
                      <DataTableEmpty
                        colSpan={panelState.open ? 5 : 6}
                        icon={UserPlus}
                        message={`No ${terms.learnerPlural.toLowerCase()} match your current filters.`}
                        description={`Try clearing the search or filter selections, or register a new ${terms.learnerSingular.toLowerCase()}.`}
                        action={
                          <Button type="button" size="sm" variant="primary" onClick={openDirectRegister}>
                            <Plus className="h-3.5 w-3.5" />
                            Add {terms.learnerSingular}
                          </Button>
                        }
                      />
                    )}
                  </tbody>
                </DataTable>
              </DataTableShell>
              )}
            </div>

            {/* Sticky Side-Panel Editor (Table Remains Visible) */}
            {panelState.open && (
              <div className="@3xl:col-span-4">
                <StudentBulkEditPanel
                  mode={panelState.mode}
                  scopedStudents={panelScopedStudents}
                  allStudents={students}
                  stagedChanges={stagedChanges}
                  summary={stagedSummary}
                  errors={validationErrors}
                  focusedField={panelState.focusedField}
                  hasBulkSelection={listCheckedIds.length > 0}
                  onStageField={handleStageField}
                  onRevertField={(rowId, field) =>
                    setStagedChanges((prev) => revertFieldChange(prev, rowId, field))
                  }
                  onRevertRow={(rowId) =>
                    setStagedChanges((prev) => revertRowChanges(prev, rowId))
                  }
                  onDiscardAll={() => setStagedChanges({})}
                  onApplyAll={handleApplyStagedChanges}
                  onInspectSingleRow={(rowId, field) => openQuickEditPanel(rowId, field)}
                  onSwitchToBulkMode={() =>
                    setPanelState({ open: true, mode: 'bulk', focusedField: null })
                  }
                  onClose={() =>
                    setPanelState((prev) => ({ ...prev, open: false, focusedField: null }))
                  }
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* VIEW 2: FULL-PAGE ERP STUDENT DOCUMENT RECORD */}
      {!registerOpen && viewMode === 'record' && selected && (
        <div className="space-y-4">
          {/* Top ERP Breadcrumb + Record Stepper */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setViewMode('list')}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All {terms.learnerPlural}
              </Button>
              <span className="text-[var(--color-muted)]">/</span>
              <span className="font-mono font-semibold text-[var(--color-accent)]">
                {selected.studentNumber}
              </span>
              <span className="text-[var(--color-muted)]">/</span>
              <span className="font-bold text-[var(--color-ink)]">{selected.name}</span>
            </div>

            {filtered.length > 1 && (() => {
              const idx = Math.max(
                0,
                filtered.findIndex((s) => s.id === selected.id)
              )
              const prevStu = filtered[(idx - 1 + filtered.length) % filtered.length]
              const nextStu = filtered[(idx + 1) % filtered.length]
              return (
                <div className="flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs">
                  <button
                    type="button"
                    aria-label="Previous student record"
                    onClick={() => prevStu && openStudentRecord(prevStu.id, recordTab)}
                    className="p-1 hover:text-[var(--color-accent)]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="px-1.5 font-medium text-[var(--color-muted)]">
                    Record {idx + 1} of {filtered.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next student record"
                    onClick={() => nextStu && openStudentRecord(nextStu.id, recordTab)}
                    className="p-1 hover:text-[var(--color-accent)]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )
            })()}
          </div>

          {/* Student Identity Card */}
          <SurfaceCard as="section" padding="sm">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div className="flex items-center gap-3.5">
                <StudentAvatar className="h-14 w-14 shrink-0" photoUrl={selected.photoUrl} name={selected.name} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-bold text-[var(--color-ink)]">{selected.name}</h1>
                    <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--color-accent)]">
                      {selected.studentNumber}
                    </span>
                    <select
                      aria-label="Registration status"
                      value={selected.status}
                      onChange={(e) => {
                        const next = e.target.value
                        onUpdateStatus(selected.id, next)
                        onNotice(`${selected.name} status updated to ${next}.`)
                      }}
                      className={cn(
                        'h-6 rounded-full border border-transparent px-2.5 text-[11px] font-semibold',
                        getStudentStatusStyle(selected.status)
                      )}
                    >
                      {taxonomy.studentStatuses.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    {selected.classLevel} · {selected.stream} · {selected.department} ·{' '}
                    {gradingPlugin.pointsLabel} <strong className="text-[var(--color-ink)]">{selected.gpa}</strong>
                  </p>
                </div>
              </div>

              {/* Focused Action Cluster */}
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  className="h-9 rounded-[var(--radius-md)] px-4"
                  onClick={() => openSingleEnrollModal()}
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Enroll
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9"
                  onClick={() =>
                    setIdCardPerson({
                      kind: 'student',
                      fullName: selected.name,
                      idNumber: selected.studentNumber,
                      primarySubtitle: `${selected.classLevel} · ${selected.stream}`,
                      secondarySubtitle: `${selected.department} Department`,
                      status: selected.status,
                      photoUrl: selected.photoUrl,
                      phone: selected.guardianPhone,
                      bloodGroup: selected.bloodGroup,
                    })
                  }
                >
                  <IdCard className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                  ID Card
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9"
                  onClick={() => openEditProfileModal(selected)}
                >
                  <Pencil className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                  Edit Profile
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9"
                  onClick={() => openPromoteModal()}
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                  Promote
                </Button>
                <TableRowActions
                  menuLabel={`More actions for ${selected.name}`}
                  actions={[
                    {
                      id: 'dossier',
                      label: 'Export 360° Dossier',
                      icon: Printer,
                      inMenu: true,
                      onClick: () => setDossierOpen(true),
                    },
                    {
                      id: 'letter',
                      label: 'Admission Letter',
                      icon: FileText,
                      inMenu: true,
                      onClick: () => setLetterOpen(true),
                    },
                    {
                      id: 'attendance',
                      label: 'Attendance Log',
                      icon: CalendarCheck2,
                      inMenu: true,
                      dividerBefore: true,
                      onClick: onOpenAttendance,
                    },
                    {
                      id: 'fees',
                      label: 'Fees & Ledger',
                      icon: ShieldAlert,
                      inMenu: true,
                      onClick: onOpenFees,
                    },
                    ...(onDeleteStudent
                      ? [
                          {
                            id: 'delete-student',
                            label: `Delete ${terms.learnerSingular}`,
                            icon: Trash2,
                            tone: 'danger' as const,
                            inMenu: true,
                            dividerBefore: true,
                            onClick: () => setDeleteTarget(selected),
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            </div>
          </SurfaceCard>

          {/* Page-Level Record Tabs */}
          <Tabs value={recordTab} onValueChange={(v) => setRecordTab(v as RecordTabId)}>
            <TabsList className="border-b-0 pb-0" aria-label="Student record sections">
              <TabsTrigger value="overview">Academic &amp; Analytics</TabsTrigger>
              <TabsTrigger value="enrollments">
                Enrollments ({selectedEnrollments.length})
              </TabsTrigger>
              <TabsTrigger value="profile">Biodata</TabsTrigger>
              <TabsTrigger value="medical">Medical &amp; Conduct</TabsTrigger>
              <TabsTrigger value="audit">Audit Trail ({selectedActivity.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-4">
              <StudentAnalyticsView
                student={selected}
                courses={courses}
                academicRecords={academicRecords}
                enrollments={enrollments}
                activePeriod={periodView}
                onAddAcademicRecord={onAddAcademicRecord}
                onOpenEnrollModal={openSingleEnrollModal}
                onOpenAttendance={onOpenAttendance}
                onOpenFees={onOpenFees}
                onNotice={onNotice}
              />
            </TabsContent>

            <TabsContent value="enrollments" className="mt-4">
              <SurfaceCard as="section" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[var(--color-ink)]">
                      Institutional Policy:{' '}
                      <span className="capitalize">{school.enrollmentPolicy.cadence}</span> ·{' '}
                      {school.enrollmentPolicy.mode === 'auto_on_registration'
                        ? 'Auto-Enroll'
                        : school.enrollmentPolicy.mode === 'self_service_approval'
                          ? 'Approval Queue'
                          : 'Manual Confirmation'}
                    </p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      Fee Gate:{' '}
                      {school.enrollmentPolicy.feeClearanceRule === 'full_clearance'
                        ? 'Full clearance required'
                        : school.enrollmentPolicy.feeClearanceRule === 'partial_or_cleared'
                          ? `Max balance ${school.enrollmentPolicy.maxFeeBalanceAllowed}`
                          : 'No fee restriction'}
                      {school.enrollmentPolicy.allowMultipleActivePeriods
                        ? ' · Multi-period active allowed'
                        : ' · Single active period per student'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {onOpenPolicySettings && (
                      <Button type="button" size="sm" variant="outline" onClick={onOpenPolicySettings}>
                        Policy Settings
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="primary" onClick={() => openSingleEnrollModal()}>
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Enroll in Period &amp; {terms.unitPlural}
                    </Button>
                  </div>
                </div>

                <DataTableShell>
                  <DataTable>
                    <DataTableHead>
                      <DataTableTh>Period</DataTableTh>
                      <DataTableTh>{terms.cohortSingular} &amp; Mode</DataTableTh>
                      <DataTableTh>Enrolled {terms.unitPlural}</DataTableTh>
                      <DataTableTh>Status</DataTableTh>
                      <DataTableTh className="hidden lg:table-cell">Notes</DataTableTh>
                      <DataTableTh align="right">Actions</DataTableTh>
                    </DataTableHead>
                    <tbody>
                      {selectedEnrollments.map((enr) => (
                        <DataTableRow key={enr.id}>
                          <td className="px-3 py-3">
                            <p className="font-semibold text-[var(--color-ink)]">{enr.period}</p>
                            <p className="text-[10px] text-[var(--color-muted)]">
                              {enr.enrolledDate}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            <p className="text-[var(--color-body)]">
                              {enr.classLevel} · {enr.stream}
                            </p>
                            <p className="text-[10px] text-[var(--color-muted)]">
                              {enr.enrollmentType}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            {enr.enrolledCourses && enr.enrolledCourses.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {enr.enrolledCourses.map((code) => (
                                  <span
                                    key={code}
                                    className="rounded bg-[var(--color-surface-stripe)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--color-ink)]"
                                  >
                                    {code}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[var(--color-muted)]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <select
                              aria-label={`Enrollment status for ${enr.period}`}
                              value={enr.status}
                              onChange={(e) => {
                                const next = e.target.value as EnrollmentStatus
                                onUpdateEnrollmentStatus(enr.id, next)
                                onNotice(`${enr.period} enrollment marked ${next}.`)
                              }}
                              className={cn(
                                'h-7 rounded-full border border-transparent px-2 text-[11px] font-semibold',
                                getEnrollmentStatusStyle(enr.status)
                              )}
                            >
                              {taxonomy.enrollmentStatuses.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="hidden max-w-[200px] truncate px-3 py-3 text-[11px] text-[var(--color-muted)] lg:table-cell">
                            {enr.overrideUsed ? `Override: ${enr.overrideReason}` : enr.notes ?? '—'}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <TableRowActions
                              menuLabel={`Enrollment actions for ${enr.period}`}
                              actions={[
                                {
                                  id: 'complete',
                                  label: 'Mark Completed',
                                  icon: CheckCircle2,
                                  inMenu: true,
                                  disabled: enr.status === 'Completed',
                                  onClick: () => {
                                    onUpdateEnrollmentStatus(enr.id, 'Completed')
                                    onNotice(`${enr.period} enrollment marked Completed.`)
                                  },
                                },
                                {
                                  id: 'defer',
                                  label: 'Mark Deferred',
                                  icon: RotateCcw,
                                  inMenu: true,
                                  disabled: enr.status === 'Deferred',
                                  onClick: () => {
                                    onUpdateEnrollmentStatus(enr.id, 'Deferred')
                                    onNotice(`${enr.period} enrollment marked Deferred.`)
                                  },
                                },
                                {
                                  id: 'withdraw',
                                  label: 'Withdraw Enrollment',
                                  icon: Ban,
                                  tone: 'danger',
                                  inMenu: true,
                                  dividerBefore: true,
                                  disabled: enr.status === 'Withdrawn',
                                  onClick: () => {
                                    onUpdateEnrollmentStatus(enr.id, 'Withdrawn')
                                    onNotice(`${enr.period} enrollment withdrawn.`)
                                  },
                                },
                              ]}
                            />
                          </td>
                        </DataTableRow>
                      ))}
                      {selectedEnrollments.length === 0 && (
                        <DataTableEmpty
                          colSpan={6}
                          message={`No period enrollment records yet. Click Enroll in Period & ${terms.unitPlural} above.`}
                        />
                      )}
                    </tbody>
                  </DataTable>
                </DataTableShell>
              </SurfaceCard>
            </TabsContent>

            <TabsContent value="profile" className="mt-4">
              <SurfaceCard as="section" className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3.5 text-xs">
                    <p className="mb-2 flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                      <UserCheck className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                      Biodata &amp; Registration Identity
                    </p>
                    <p className="text-[var(--color-body)]">
                      {terms.learnerSingular} ID:{' '}
                      <span className="font-mono font-semibold text-[var(--color-ink)]">
                        {selected.studentNumber}
                      </span>
                    </p>
                    {selected.admissionLetterRef && (
                      <p className="text-[var(--color-body)]">
                        Admission Ref: <span className="font-mono">{selected.admissionLetterRef}</span>
                      </p>
                    )}
                    <p className="text-[var(--color-body)]">Gender: {selected.gender}</p>
                    <p className="text-[var(--color-body)]">DOB: {selected.dateOfBirth}</p>
                    <p className="text-[var(--color-body)]">Email: {selected.email}</p>
                    <p className="text-[var(--color-body)]">Registered: {selected.admissionDate}</p>
                  </div>

                  <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-3.5 text-xs">
                    <p className="mb-2 font-semibold text-[var(--color-ink)]">
                      {terms.guardianLabel}
                    </p>
                    <p className="text-[var(--color-body)]">
                      Name: {selected.guardianName} ({selected.guardianRelation})
                    </p>
                    <p className="text-[var(--color-body)]">Phone: {selected.guardianPhone}</p>
                    <p className="text-[var(--color-body)]">Address: {selected.address}</p>
                  </div>
                </div>

                {studentCustomFields.length > 0 && (
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 text-xs">
                    <p className="mb-2 font-semibold text-[var(--color-ink)]">
                      {school.schoolName} Custom Records
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {studentCustomFields.map((field) => {
                        const val = selected.customFields?.[field.id] ?? ''
                        return (
                          <div key={field.id}>
                            <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                              {field.label}
                            </label>
                            {field.fieldType === 'select' ? (
                              <select
                                value={val}
                                onChange={(e) =>
                                  onUpdateStudentCustomField(selected.id, field.id, e.target.value)
                                }
                                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                              >
                                <option value="">Not set</option>
                                {(field.options ?? []).map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={field.fieldType}
                                value={val}
                                placeholder={`Enter ${field.label.toLowerCase()}...`}
                                onChange={(e) =>
                                  onUpdateStudentCustomField(selected.id, field.id, e.target.value)
                                }
                                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                              />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3.5 text-xs">
                  <div className="flex items-center gap-2 text-[var(--color-body)]">
                    <FileText className="h-4 w-4 text-[var(--color-accent)]" />
                    <span>Documents: Birth Certificate, Previous Transcript, Photo</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={onOpenAttendance}>
                      <CalendarCheck2 className="h-3.5 w-3.5" />
                      Attendance
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={onOpenFees}>
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Balance: {formatCurrency(selected.feeBalance)}
                    </Button>
                  </div>
                </div>
              </SurfaceCard>
            </TabsContent>

            <TabsContent value="medical" className="mt-4">
              <SurfaceCard as="section" className="space-y-4">
                <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-4 text-xs">
                  <p className="mb-2 flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                    <HeartPulse className="h-4 w-4 text-[var(--color-danger)]" />
                    Medical Profile &amp; Emergency Contacts
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <p className="text-[var(--color-body)]">Blood Group: {selected.bloodGroup}</p>
                    <p className="text-[var(--color-body)]">Allergies: {selected.allergies}</p>
                    <p className="text-[var(--color-body)]">
                      Emergency Contact: {selected.emergencyContactName}
                    </p>
                    <p className="text-[var(--color-body)]">
                      Emergency Phone: {selected.emergencyContactPhone}
                    </p>
                  </div>
                  <div className="mt-3">
                    <Button type="button" size="sm" variant="outline" onClick={onOpenHealth}>
                      <HeartPulse className="h-3.5 w-3.5 text-[var(--color-danger)]" />
                      Open Health &amp; Sickbay Records
                    </Button>
                  </div>
                </div>

                {/* Per-Student Conduct & Coaching Log */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!newBehNote.trim()) return
                    onAddBehaviourNote({
                      id: `BH-${Date.now().toString().slice(-4)}`,
                      studentId: selected.id,
                      date: todayIso,
                      category: newBehCategory,
                      note: newBehNote.trim(),
                      recordedBy: school.adminName,
                      points: newBehPoints,
                    })
                    setNewBehNote('')
                    onNotice(`Logged conduct record for ${selected.name}.`)
                  }}
                  className="grid grid-cols-1 gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3 sm:grid-cols-12"
                >
                  <select
                    value={newBehCategory}
                    onChange={(e) => setNewBehCategory(e.target.value)}
                    className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs sm:col-span-3"
                  >
                    {taxonomy.behaviourCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <input
                    value={newBehNote}
                    onChange={(e) => setNewBehNote(e.target.value)}
                    placeholder={`Add conduct/coaching note for ${selected.name}...`}
                    className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs sm:col-span-6"
                  />
                  <select
                    value={newBehPoints}
                    onChange={(e) => setNewBehPoints(e.target.value)}
                    className="h-8 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs sm:col-span-1"
                  >
                    {['+10', '+5', '+3', '+2', '0', '-2', '-5'].map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" size="sm" variant="primary" className="h-8 sm:col-span-2">
                    <Plus className="h-3.5 w-3.5" />
                    Add Note
                  </Button>
                </form>

                <div className="space-y-2.5">
                  {selectedBehaviour.map((record) => (
                    <div
                      key={record.id}
                      className="flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
                            {record.category}
                          </span>
                          <time
                            dateTime={record.date}
                            className="text-[11px] text-[var(--color-muted)]"
                          >
                            {record.date}
                          </time>
                        </div>
                        <p className="text-xs text-[var(--color-body)]">{record.note}</p>
                        <p className="text-[11px] text-[var(--color-muted)]">
                          Recorded by {record.recordedBy}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-[var(--color-ink)]">
                        {record.points} pts
                      </span>
                    </div>
                  ))}
                  {selectedBehaviour.length === 0 && (
                    <EmptyState
                      compact
                      bordered
                      icon={ShieldAlert}
                      title={`No conduct notes recorded for ${selected.name} yet`}
                      description="Use the form above to log commendations, punctuality notes, or behavioural observations."
                    />
                  )}
                </div>
              </SurfaceCard>
            </TabsContent>

            <TabsContent value="audit" className="mt-4">
              <SurfaceCard as="section" className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                    <Activity className="h-4 w-4 text-[var(--color-accent)]" />
                    ERP Lifecycle Activity &amp; Audit Timeline
                  </p>
                  <span className="text-[11px] text-[var(--color-muted)]">
                    {selectedActivity.length} recorded event(s)
                  </span>
                </div>

                <div className="space-y-2.5">
                  {selectedActivity.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase',
                              getActivityCategoryStyle(ev.category)
                            )}
                          >
                            {ev.category}
                          </span>
                          <span className="text-xs font-bold text-[var(--color-ink)]">
                            {ev.action}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--color-body)]">{ev.detail}</p>
                      </div>
                      <div className="shrink-0 text-left text-[11px] text-[var(--color-muted)] sm:text-right">
                        <p className="font-mono">{ev.timestamp}</p>
                        <p>by {ev.actor}</p>
                      </div>
                    </div>
                  ))}
                  {selectedActivity.length === 0 && (
                    <EmptyState
                      compact
                      bordered
                      icon={Activity}
                      title="No activity recorded yet"
                      description="Lifecycle changes, enrollment updates, and assessment logs will appear here automatically."
                    />
                  )}
                </div>
              </SurfaceCard>
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* Full-Page Direct Student Registration (with Auto Student ID & Course Selection) */}
      {registerOpen && (
        <div className="space-y-4">
          <ModuleHeader
            title={`Register New ${terms.learnerSingular}`}
            subtitle={`Collect registration biodata at ${school.schoolName} and generate an institutional ID automatically.`}
            breadcrumb={{
              current: `Register New ${terms.learnerSingular}`,
              onHome: onNavigateHome,
            }}
            actions={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRegisterOpen(false)}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to {terms.learnerPlural}
              </Button>
            }
          />

          <FormFeedbackBanner feedback={regFeedback} />

          <form
            noValidate
            onSubmit={handleDirectRegisterSubmit}
            className="space-y-4"
          >
            <SurfaceCard className="space-y-4 p-5">
            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-accent)]">
                    Generated {terms.learnerSingular} ID ({school.studentIdPolicy.pattern})
                  </p>
                  <p className="font-mono text-sm font-bold text-[var(--color-ink)]">
                    {regUseCustomId && regCustomId.trim()
                      ? regCustomId.trim()
                      : previewGeneratedId}
                  </p>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-body)]">
                  <input
                    type="checkbox"
                    checked={regUseCustomId}
                    onChange={(e) => {
                      setRegUseCustomId(e.target.checked)
                      if (e.target.checked && !regCustomId) setRegCustomId(previewGeneratedId)
                    }}
                  />
                  Override ID manually
                </label>
              </div>
              {regUseCustomId && (
                <div>
                  <input
                    value={regCustomId}
                    onChange={(e) => {
                      setRegCustomId(e.target.value)
                      if (regFieldErrors.regCustomId) {
                        setRegFieldErrors((prev) => ({ ...prev, regCustomId: '' }))
                      }
                    }}
                    placeholder="Enter custom Student ID"
                    className={cn(
                      'h-8 w-full rounded-[var(--radius-sm)] border bg-[var(--color-surface)] px-2.5 font-mono text-xs',
                      regFieldErrors.regCustomId ? 'border-[#DC2626]' : 'border-[var(--color-border)]'
                    )}
                  />
                  {regFieldErrors.regCustomId && (
                    <p className="mt-1 text-[11px] text-[#DC2626]">{regFieldErrors.regCustomId}</p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
              <StudentAvatar
                className="h-16 w-16 shrink-0 border border-[var(--color-border)]"
                photoUrl={regPhotoUrl}
                name={regName}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  {terms.learnerSingular} Profile Picture
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  Import a passport photo (PNG, JPG, or WebP, max 2 MB) for ID cards and report cards.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    ref={regPhotoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      void readResizedImageFile(file, { maxBytes: 4 * 1024 * 1024, maxDimension: 512 })
                        .then((dataUrl) => setRegPhotoUrl(dataUrl))
                        .catch((err) =>
                          setRegFeedback({
                            type: 'error',
                            title: 'Could not import profile picture:',
                            details: [err instanceof Error ? err.message : 'Please try another image file.'],
                          })
                        )
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-[11px]"
                    onClick={() => regPhotoInputRef.current?.click()}
                  >
                    Import Photo
                  </Button>
                  {regPhotoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setRegPhotoUrl('')}
                    >
                      Remove Photo
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Full Name *
                </label>
                <input
                  value={regName}
                  onChange={(e) => {
                    setRegName(e.target.value)
                    if (regFieldErrors.regName) {
                      setRegFieldErrors((prev) => ({ ...prev, regName: '' }))
                    }
                  }}
                  placeholder="e.g. Samuel K. Nsubuga"
                  className={cn(
                    'h-9 w-full rounded-[var(--radius-md)] border px-3 text-xs',
                    regFieldErrors.regName ? 'border-[#DC2626] bg-[#FEF2F2]/40' : 'border-[var(--color-border)]'
                  )}
                />
                {regFieldErrors.regName && (
                  <p className="mt-1 text-[11px] text-[#DC2626]">{regFieldErrors.regName}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Gender *
                </label>
                <select
                  value={regGender}
                  onChange={(e) => setRegGender(e.target.value as 'Male' | 'Female')}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  {terms.cohortSingular} *
                </label>
                <select
                  value={regClassLevel}
                  onChange={(e) => {
                    const nextCls = e.target.value
                    setRegClassLevel(nextCls)
                    setRegCourseCodes(getSuggestedCourses(nextCls, regDept))
                  }}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Stream / Cohort
                </label>
                <select
                  value={regStream}
                  onChange={(e) => setRegStream(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {taxonomy.streams.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  {terms.departmentLabel}
                </label>
                <select
                  value={regDept}
                  onChange={(e) => {
                    const nextDept = e.target.value
                    setRegDept(nextDept)
                    setRegCourseCodes(getSuggestedCourses(regClassLevel, nextDept))
                  }}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {taxonomy.departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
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
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Blood Group
                </label>
                <select
                  value={regBloodGroup}
                  onChange={(e) => setRegBloodGroup(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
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
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  {terms.guardianLabel} Name *
                </label>
                <input
                  value={regGuardianName}
                  onChange={(e) => {
                    setRegGuardianName(e.target.value)
                    if (regFieldErrors.regGuardianName) {
                      setRegFieldErrors((prev) => ({ ...prev, regGuardianName: '' }))
                    }
                  }}
                  placeholder="e.g. Grace Nsubuga"
                  className={cn(
                    'h-9 w-full rounded-[var(--radius-md)] border px-3 text-xs',
                    regFieldErrors.regGuardianName ? 'border-[#DC2626] bg-[#FEF2F2]/40' : 'border-[var(--color-border)]'
                  )}
                />
                {regFieldErrors.regGuardianName && (
                  <p className="mt-1 text-[11px] text-[#DC2626]">{regFieldErrors.regGuardianName}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Relation
                </label>
                <input
                  value={regGuardianRelation}
                  onChange={(e) => setRegGuardianRelation(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Guardian Phone *
                </label>
                <input
                  value={regGuardianPhone}
                  onChange={(e) => {
                    setRegGuardianPhone(e.target.value)
                    if (regFieldErrors.regGuardianPhone) {
                      setRegFieldErrors((prev) => ({ ...prev, regGuardianPhone: '' }))
                    }
                  }}
                  placeholder="e.g. +256 772 000000"
                  className={cn(
                    'h-9 w-full rounded-[var(--radius-md)] border px-3 text-xs',
                    regFieldErrors.regGuardianPhone ? 'border-[#DC2626] bg-[#FEF2F2]/40' : 'border-[var(--color-border)]'
                  )}
                />
                {regFieldErrors.regGuardianPhone && (
                  <p className="mt-1 text-[11px] text-[#DC2626]">{regFieldErrors.regGuardianPhone}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Email
                </label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Residential Address
                </label>
                <input
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            {studentCustomFields.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3 sm:grid-cols-2">
                {studentCustomFields.map((field) => (
                  <div key={field.id}>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--color-body)]">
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

            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3 text-xs">
              <label className="flex items-center gap-2 font-semibold text-[var(--color-ink)]">
                <input
                  type="checkbox"
                  checked={
                    regEnrollNow || school.enrollmentPolicy.mode === 'auto_on_registration'
                  }
                  disabled={school.enrollmentPolicy.mode === 'auto_on_registration'}
                  onChange={(e) => setRegEnrollNow(e.target.checked)}
                />
                Enroll into an academic period &amp; {terms.unitPlural.toLowerCase()} right after registration
              </label>
              {(regEnrollNow || school.enrollmentPolicy.mode === 'auto_on_registration') && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <select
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
                  <div className="flex flex-wrap gap-2">
                    {courses.map((c) => {
                      const checked = regCourseCodes.includes(c.code)
                      return (
                        <label
                          key={c.code}
                          className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setRegCourseCodes((prev) =>
                                e.target.checked
                                  ? [...prev, c.code]
                                  : prev.filter((x) => x !== c.code)
                              )
                            }
                          />
                          {c.code} · {c.name}
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            </SurfaceCard>
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
              <p className="text-[11px] text-[var(--color-muted)]">
                Submitting saves the student biodata, guardian link, and initial enrollment to the local database.
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRegisterOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  <UserPlus className="h-3.5 w-3.5" />
                  Save Registration
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Slide-Over 2: Single-Student Period & Course Enrollment */}
      <SlideOver open={enrollModalOpen && Boolean(selected)} onOpenChange={setEnrollModalOpen}>
        <SlideOverContent size="lg">
          <SlideOverHeader>
            <SlideOverTitle>
              Enroll {selected?.name} — Period &amp; {terms.unitPlural}
            </SlideOverTitle>
            <SlideOverDescription>
              ID: {selected?.studentNumber} · Cadence: {school.enrollmentPolicy.cadence}
            </SlideOverDescription>
          </SlideOverHeader>
          {selected && singleEligibility && (
            <form onSubmit={handleSingleEnrollSubmit} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Target Period
                  </label>
                  <select
                    value={targetPeriod}
                    onChange={(e) => setTargetPeriod(e.target.value)}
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
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Study / Enrollment Mode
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
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    {terms.cohortSingular}
                  </label>
                  <select
                    value={enrollClassLevel}
                    onChange={(e) => setEnrollClassLevel(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2 text-xs"
                  >
                    {school.classLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    Stream / Cohort
                  </label>
                  <select
                    value={enrollStream}
                    onChange={(e) => setEnrollStream(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2 text-xs"
                  >
                    {taxonomy.streams.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                    {terms.departmentLabel}
                  </label>
                  <select
                    value={enrollDept}
                    onChange={(e) => setEnrollDept(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-2 text-xs"
                  >
                    {taxonomy.departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink)]">
                  <BookOpen className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  Assign {terms.unitPlural} / Courses ({enrollCourseCodes.length} selected)
                </p>
                <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pt-1">
                  {courses.map((c) => {
                    const checked = enrollCourseCodes.includes(c.code)
                    return (
                      <label
                        key={c.code}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-[11px]',
                          checked
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)]'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setEnrollCourseCodes((prev) =>
                              e.target.checked
                                ? [...prev, c.code]
                                : prev.filter((x) => x !== c.code)
                            )
                          }
                        />
                        {c.code} · {c.name}
                      </label>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Enrollment Notes (Optional)
                </label>
                <input
                  value={enrollNotes}
                  onChange={(e) => setEnrollNotes(e.target.value)}
                  placeholder="e.g. Promoted / Bursar cleared"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>

              {singleEligibility.eligible ? (
                <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[#DCFCE7] px-3 py-2 text-xs font-medium text-[#15803D]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Eligible under institutional enrollment policy.
                </div>
              ) : (
                <div className="space-y-2 rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs text-[var(--color-danger)]">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Policy Eligibility Check Failed:
                  </p>
                  <ul className="list-disc space-y-0.5 pl-4">
                    {singleEligibility.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                  {singleEligibility.canOverride && (
                    <div className="space-y-1.5 border-t border-red-200 pt-2 text-[var(--color-ink)]">
                      <label className="flex items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={allowOverrideChecked}
                          onChange={(e) => setAllowOverrideChecked(e.target.checked)}
                        />
                        Apply Registrar Policy Override
                      </label>
                      {allowOverrideChecked && (
                        <input
                          required
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                          placeholder="Reason required for audit log..."
                          className="h-8 w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              {singleEligibility.warnings.length > 0 && (
                <div className="rounded-[var(--radius-md)] bg-[#FEF3C7]/60 px-3 py-2 text-[11px] text-[#92400E]">
                  {singleEligibility.warnings.map((w) => (
                    <p key={w}>{w}</p>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEnrollModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={
                    !singleEligibility.eligible &&
                    !(
                      singleEligibility.canOverride &&
                      allowOverrideChecked &&
                      overrideReason.trim().length > 0
                    )
                  }
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Confirm Enrollment
                </Button>
              </div>
            </form>
          )}
        </SlideOverContent>
      </SlideOver>

      {/* Slide-Over 3: Bulk Period Enrollment */}
      <SlideOver open={bulkOpen} onOpenChange={setBulkOpen}>
        <SlideOverContent size="lg">
          <SlideOverHeader>
            <SlideOverTitle>Bulk Institutional Period Enrollment</SlideOverTitle>
            <SlideOverDescription>
              Enroll multiple registered {terms.learnerPlural.toLowerCase()} into a period according to{' '}
              {school.schoolName} policy ({school.enrollmentPolicy.cadence}).
            </SlideOverDescription>
          </SlideOverHeader>
          <form onSubmit={handleBulkEnrollSubmit} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Target Period
                </label>
                <select
                  value={bulkPeriod}
                  onChange={(e) => {
                    const nextP = e.target.value
                    setBulkPeriod(nextP)
                    setBulkSelectedIds(
                      students
                        .filter(
                          (s) =>
                            evaluateEnrollmentEligibility(
                              s,
                              nextP,
                              enrollments,
                              school.enrollmentPolicy
                            ).eligible
                        )
                        .map((s) => s.id)
                    )
                  }}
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
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Study Mode
                </label>
                <select
                  value={bulkType}
                  onChange={(e) => setBulkType(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {school.enrollmentPolicy.enrollmentTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-60 divide-y divide-[var(--color-border-subtle)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              {students.map((s) => {
                const elig = evaluateEnrollmentEligibility(
                  s,
                  bulkPeriod,
                  enrollments,
                  school.enrollmentPolicy
                )
                const canCheck = elig.eligible || elig.canOverride
                const checked = bulkSelectedIds.includes(s.id)
                return (
                  <label
                    key={s.id}
                    className={cn(
                      'flex items-center justify-between gap-2 px-3 py-2 text-xs',
                      canCheck ? 'cursor-pointer hover:bg-[var(--color-surface-stripe)]' : 'opacity-60'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={!canCheck}
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setBulkSelectedIds((prev) => [...prev, s.id])
                          } else {
                            setBulkSelectedIds((prev) => prev.filter((id) => id !== s.id))
                          }
                        }}
                      />
                      <span>
                        <strong className="text-[var(--color-ink)]">{s.name}</strong>{' '}
                        <span className="font-mono text-[10px] text-[var(--color-muted)]">
                          ({s.studentNumber})
                        </span>
                      </span>
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        elig.eligible
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : elig.canOverride
                            ? 'bg-[#FEF3C7] text-[#B45309]'
                            : 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]'
                      )}
                    >
                      {elig.eligible
                        ? 'Eligible'
                        : elig.canOverride
                          ? 'Overridable Block'
                          : 'Already / Blocked'}
                    </span>
                  </label>
                )
              })}
            </div>

            {bulkSelectedIds.some(
              (id) =>
                !evaluateEnrollmentEligibility(
                  students.find((s) => s.id === id)!,
                  bulkPeriod,
                  enrollments,
                  school.enrollmentPolicy
                ).eligible
            ) && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                  Override Reason (required for selected blocked students)
                </label>
                <input
                  required
                  value={bulkOverrideReason}
                  onChange={(e) => setBulkOverrideReason(e.target.value)}
                  placeholder="e.g. Bulk term transition authorized by Registrar"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="text-xs text-[var(--color-muted)]">
                {bulkSelectedIds.length} selected
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setBulkOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={bulkSelectedIds.length === 0}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Enroll Selected
                </Button>
              </div>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      {/* Modal 4: Promote / Change Class Level */}
      <Dialog open={promoteOpen && Boolean(selected)} onOpenChange={setPromoteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Promote / Reassign {selected?.name}
            </DialogTitle>
            <DialogDescription>
              Move {selected?.studentNumber} from {selected?.classLevel} ({selected?.stream}) to the next configured {terms.cohortSingular.toLowerCase()}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePromoteSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                Target {terms.cohortSingular} / Progression Outcome
              </label>
              <select
                value={promoteNextClass}
                onChange={(e) => setPromoteNextClass(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                {school.classLevels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
                <option value="Graduated">Graduated</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-body)]">
                Target Stream / Cohort
              </label>
              <select
                value={promoteNextStream}
                onChange={(e) => setPromoteNextStream(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                {taxonomy.streams.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setPromoteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                <ArrowUpRight className="h-3.5 w-3.5" />
                Apply Progression
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal 5: Admission Letter Preview */}
      <Dialog open={letterOpen && Boolean(selected)} onOpenChange={setLetterOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Official Admission Letter</DialogTitle>
            <DialogDescription>
              {school.schoolName} · {selected?.studentNumber}
            </DialogDescription>
          </DialogHeader>
          {selected && (() => {
            const letterRef =
              selected.admissionLetterRef ??
              generateAdmissionLetterRef(school.shortCode, selected.id)
            const letterHtml = buildAdmissionLetterHtml({
              letterRef,
              decisionDate: selected.admissionDate,
              schoolName: school.schoolName,
              schoolMotto: school.motto,
              currentSession: school.currentSession,
              applicantName: selected.name,
              applicationId: selected.id,
              classOrProgramme: `${selected.classLevel} (${selected.department})`,
              guardianName: selected.guardianName,
              guardianPhone: selected.guardianPhone,
              learnerTermSingular: terms.learnerSingular,
              studentNumber: selected.studentNumber,
            })

            return (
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
                      <p className="font-semibold text-[var(--color-ink)]">Ref: {letterRef}</p>
                      <p className="text-[var(--color-muted)]">
                        {terms.learnerSingular} No: {selected.studentNumber}
                      </p>
                    </div>
                  </div>
                  <p>
                    <strong>To:</strong> {selected.guardianName} ({selected.guardianPhone})
                  </p>
                  <p className="font-bold uppercase text-[var(--color-ink)] underline">
                    RE: Official Offer of Admission — {selected.classLevel} ({selected.department})
                  </p>
                  <p>
                    This confirms that <strong>{selected.name}</strong> has been admitted and
                    registered as a <strong>{selected.classLevel}</strong>{' '}
                    {terms.learnerSingular.toLowerCase()} at <strong>{school.schoolName}</strong>{' '}
                    under registration number <strong>{selected.studentNumber}</strong>.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => printAdmissionLetter(letterHtml)}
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
                        letterHtml,
                        `admission-letter-${selected.studentNumber.toLowerCase()}.html`
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                  <Button type="button" size="sm" variant="primary" onClick={() => setLetterOpen(false)}>
                    Done
                  </Button>
                </div>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>

      {/* Modal 6: Printable / Downloadable 360° Longitudinal Student Dossier */}
      <Dialog open={dossierOpen && Boolean(selected)} onOpenChange={setDossierOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Export Student 360° Academic Dossier</DialogTitle>
            <DialogDescription>
              Full multi-year progression, subject benchmarks &amp; enrollment history for{' '}
              {selected?.name} ({selected?.studentNumber}).
            </DialogDescription>
          </DialogHeader>
          {selected && (() => {
            const summaryAnalytics = computeStudentDossierAnalytics(
              selected,
              academicRecords,
              enrollments,
              school.passMark,
              periodView,
              gradingPlugin
            )
            const html = buildStudentDossierReportHtml(
              selected,
              summaryAnalytics,
              enrollments,
              school.schoolName,
              school.motto
            )
            return (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5">
                  <div>
                    <p className="text-[11px] text-[var(--color-muted)]">Current Class &amp; Year</p>
                    <p className="font-semibold text-[var(--color-ink)]">
                      {summaryAnalytics.currentClassLevel} ({summaryAnalytics.currentAcademicYear})
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--color-muted)]">Standing &amp; Risk</p>
                    <p className="font-semibold text-[var(--color-ink)]">
                      {summaryAnalytics.academicStanding} · {summaryAnalytics.riskLevel} Risk
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--color-muted)]">Cumulative Average</p>
                    <p className="font-semibold text-[var(--color-ink)]">
                      {summaryAnalytics.cumulativeAverage !== null
                        ? `${summaryAnalytics.cumulativeAverage}%`
                        : '—'}{' '}
                      ({summaryAnalytics.yearlySummaries.length} yr history)
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--color-muted)]">Active Period</p>
                    <p className="font-semibold text-[var(--color-ink)]">
                      {summaryAnalytics.enrollmentState}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => printDossierHtml(html)}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print / Save PDF
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      downloadDossierHtml(
                        html,
                        `student-dossier-${selected.studentNumber.toLowerCase()}.html`
                      )
                      setDossierOpen(false)
                      onNotice(`Downloaded 360° dossier for ${selected.name}.`)
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Dossier (.html)
                  </Button>
                </div>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>

      {/* Delete Student Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete {terms.learnerSingular} Record</DialogTitle>
            <DialogDescription>
              Remove {deleteTarget?.name} ({deleteTarget?.studentNumber}) and associated academic,
              enrollment, and activity records from the active roster?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              className="bg-[var(--color-danger)] hover:bg-[var(--color-danger)]/90"
              onClick={() => {
                if (!deleteTarget || !onDeleteStudent) return
                const targetName = deleteTarget.name
                const targetNum = deleteTarget.studentNumber
                onDeleteStudent(deleteTarget.id)
                if (viewMode === 'record' && selected?.id === deleteTarget.id) {
                  setViewMode('list')
                }
                setDeleteTarget(null)
                onNotice(`Deleted ${targetName} (${targetNum}) from ${terms.learnerPlural.toLowerCase()}.`)
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Confirm Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <InstitutionalIdCardDrawer
        open={Boolean(idCardPerson)}
        onOpenChange={(open) => !open && setIdCardPerson(null)}
        person={idCardPerson}
        onNotice={onNotice}
      />

      {/* Slide-Over: Edit Student Profile */}
      <SlideOver open={editProfileOpen && Boolean(selected)} onOpenChange={setEditProfileOpen}>
        <SlideOverContent size="lg">
          <SlideOverHeader>
            <SlideOverTitle>
              Edit {terms.learnerSingular} Profile — {selected?.name}
            </SlideOverTitle>
            <SlideOverDescription>
              Update biodata, photo, {terms.cohortSingular.toLowerCase()} placement, and {terms.guardianLabel.toLowerCase()} contacts.
            </SlideOverDescription>
          </SlideOverHeader>
          <form noValidate onSubmit={handleSaveProfileEdit} className="space-y-3 text-xs">
            <FormFeedbackBanner feedback={editFeedback} />

            <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
              <StudentAvatar
                className="h-14 w-14 shrink-0 border border-[var(--color-border)]"
                photoUrl={editPhotoUrl}
                name={editName}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-semibold text-[var(--color-ink)]">Profile Picture</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={editPhotoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      void readResizedImageFile(file, { maxBytes: 4 * 1024 * 1024, maxDimension: 512 })
                        .then((dataUrl) => setEditPhotoUrl(dataUrl))
                        .catch((err) =>
                          setEditFeedback({
                            type: 'error',
                            title: 'Could not import photo:',
                            details: [err instanceof Error ? err.message : 'Please try another image file.'],
                          })
                        )
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-[11px]"
                    onClick={() => editPhotoInputRef.current?.click()}
                  >
                    Import Photo
                  </Button>
                  {editPhotoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setEditPhotoUrl('')}
                    >
                      Remove Photo
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-medium text-[var(--color-body)]">Full Name *</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Gender</label>
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value as 'Male' | 'Female')}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Date of Birth</label>
                <input
                  type="date"
                  value={editDob}
                  onChange={(e) => setEditDob(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">{terms.cohortSingular}</label>
                <select
                  value={editClassLevel}
                  onChange={(e) => setEditClassLevel(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                >
                  {school.classLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Stream / Cohort</label>
                <select
                  value={editStream}
                  onChange={(e) => setEditStream(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                >
                  {taxonomy.streams.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">{terms.departmentLabel}</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                >
                  {taxonomy.departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Blood Group</label>
                <select
                  value={editBloodGroup}
                  onChange={(e) => setEditBloodGroup(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">{terms.guardianLabel} Name *</label>
                <input
                  value={editGuardianName}
                  onChange={(e) => setEditGuardianName(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Relation</label>
                <input
                  value={editGuardianRelation}
                  onChange={(e) => setEditGuardianRelation(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">{terms.guardianLabel} Phone</label>
                <input
                  value={editGuardianPhone}
                  onChange={(e) => setEditGuardianPhone(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Email</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-medium text-[var(--color-body)]">Residential Address</label>
                <input
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Allergies / Medical Notes</label>
                <input
                  value={editAllergies}
                  onChange={(e) => setEditAllergies(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--color-body)]">Emergency Contact Name</label>
                <input
                  value={editEmergencyName}
                  onChange={(e) => setEditEmergencyName(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-medium text-[var(--color-body)]">Emergency Contact Phone</label>
                <input
                  value={editEmergencyPhone}
                  onChange={(e) => setEditEmergencyPhone(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
              <Button type="button" size="sm" variant="outline" onClick={() => setEditProfileOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Save Profile Changes
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>
    </div>
  )
}
