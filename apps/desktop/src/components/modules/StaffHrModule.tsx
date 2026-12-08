import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileCheck2,
  IdCard,
  LayoutGrid,
  List,
  Mail,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UsersRound,
  X,
} from 'lucide-react'
import { StudentAvatar } from '@/components/Avatars'
import {
  InstitutionalIdCardDrawer,
  type IdCardPersonData,
} from '@/components/InstitutionalIdCardDrawer'
import { Button } from '@/components/ui/button'
import { DonutBreakdownCard, SegmentedBreakdownCard } from '@/components/ui/overview-charts'
import { FormFeedbackBanner, type FormFeedbackState } from '@/components/ui/form-feedback'
import { generateStaffId, type StaffIdCategory } from '@/lib/studentLifecycle'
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
import { EmptyState } from '@/components/ui/empty-state'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_CLASSES,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_MARKS,
  INITIAL_SUBJECTS,
  INITIAL_TIMETABLE_SLOTS,
  type LeaveRequest,
  type StaffMember,
  type StudentMarkRow,
  type SubjectCourse,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface StaffAssignedTask {
  id: string
  title: string
  area: string
  dueDate: string
  priority: 'High' | 'Medium' | 'Low'
  status: 'Pending' | 'In Progress' | 'Completed'
}

interface StaffProfileExtension {
  roles: string[]
  responsibilities: string[]
  tasks: StaffAssignedTask[]
}

const STAFF_PROFILE_STORAGE_KEY = 'emp_staff_profiles_v1'

function inferStaffCategory(member: StaffMember): StaffIdCategory {
  if (member.staffCategory) return member.staffCategory
  const r = member.role.toLowerCase()
  if (
    r.includes('bursar') ||
    r.includes('admin') ||
    r.includes('registrar') ||
    r.includes('accountant') ||
    r.includes('nurse') ||
    r.includes('librarian') ||
    r.includes('support') ||
    r.includes('driver') ||
    r.includes('matron') ||
    r.includes('security') ||
    r.includes('non-teaching')
  ) {
    return 'non_teaching'
  }
  return 'teaching'
}

function buildDefaultProfileExtension(member: StaffMember): StaffProfileExtension {
  const category = inferStaffCategory(member)
  if (category === 'teaching') {
    return {
      roles: [member.role, `${member.department} Subject Instructor`, 'Class & Assessment Moderator'],
      responsibilities: [
        `Deliver ${member.weeklyPeriods} weekly scheduled lessons in ${member.department}.`,
        'Record daily class attendance and follow up on learner absences.',
        'Enter continuous assessment marks and submit marksheets before lock deadline.',
        'Prepare scheme of work, lesson plans, and parent consultation feedback.',
      ],
      tasks: [
        {
          id: `tsk-${member.id}-1`,
          title: `Submit ${member.department} Term Assessment Marks`,
          area: 'Exams & Grading',
          dueDate: '2025-05-02',
          priority: 'High',
          status: 'In Progress',
        },
        {
          id: `tsk-${member.id}-2`,
          title: 'Update Weekly Attendance & Homework Logs',
          area: 'Attendance & Homework',
          dueDate: '2025-04-25',
          priority: 'Medium',
          status: 'Pending',
        },
      ],
    }
  }
  return {
    roles: [member.role, `${member.department} Operations`, 'Institutional Support Staff'],
    responsibilities: [
      `Execute daily ${member.department.toLowerCase()} operational workflows and records.`,
      'Maintain compliance logs, receipts/inventory, and audit-ready documentation.',
      'Coordinate with school administration and parents on service requests.',
    ],
    tasks: [
      {
        id: `tsk-${member.id}-1`,
        title: `Complete Weekly ${member.department} Reconciliation & Report`,
        area: member.department,
        dueDate: '2025-04-30',
        priority: 'High',
        status: 'In Progress',
      },
      {
        id: `tsk-${member.id}-2`,
        title: 'Verify Departmental Records & Filing Checklist',
        area: 'Operations',
        dueDate: '2025-05-05',
        priority: 'Medium',
        status: 'Pending',
      },
    ],
  }
}

interface StaffAttendanceLogEntry {
  id: string
  date: string
  status: 'Present' | 'Late' | 'Absent' | 'Excused'
  note?: string
}

const STAFF_ATTENDANCE_STORAGE_KEY = 'emp_staff_attendance_v1'

function buildDefaultStaffAttendance(member: StaffMember): StaffAttendanceLogEntry[] {
  const baseStatus: StaffAttendanceLogEntry['status'] =
    member.status === 'On Leave' ? 'Excused' : 'Present'
  return [
    { id: `att-${member.id}-1`, date: '2025-04-14', status: baseStatus, note: 'Morning check-in 07:45' },
    { id: `att-${member.id}-2`, date: '2025-04-11', status: 'Present', note: 'Morning check-in 07:42' },
    { id: `att-${member.id}-3`, date: '2025-04-10', status: 'Present', note: 'Morning check-in 07:50' },
    { id: `att-${member.id}-4`, date: '2025-04-09', status: 'Late', note: 'Arrived 08:18 (traffic)' },
    { id: `att-${member.id}-5`, date: '2025-04-08', status: 'Present', note: 'Morning check-in 07:40' },
  ]
}

interface StaffHrModuleProps {
  staff: StaffMember[]
  courses?: SubjectCourse[]
  marks?: StudentMarkRow[]
  onOpenMarksheet?: (subject: string) => void
  onAddStaff: (member: StaffMember) => void
  onUpdateStaff?: (id: string, updater: (prev: StaffMember) => StaffMember) => void
  onDeleteStaff?: (id: string) => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function StaffHrModule({
  staff,
  courses = INITIAL_SUBJECTS,
  marks = INITIAL_MARKS,
  onOpenMarksheet,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
  onNavigateHome,
  onNotice,
}: StaffHrModuleProps) {
  const { school, formatCurrency } = useSchoolConfig()
  const { confirm, confirmDialogProps } = useConfirmDialog()
  const [leaves, setLeaves] = useState<LeaveRequest[]>(INITIAL_LEAVE_REQUESTS)
  const [profileStaffId, setProfileStaffId] = useState<string | null>(null)
  const [profileMap, setProfileMap] = useState<Record<string, StaffProfileExtension>>(() => {
    try {
      const raw = localStorage.getItem(STAFF_PROFILE_STORAGE_KEY)
      if (raw) return JSON.parse(raw) as Record<string, StaffProfileExtension>
    } catch {
      // ignore storage errors
    }
    return {}
  })
  const [newRespText, setNewRespText] = useState('')
  const [staffAttendanceMap, setStaffAttendanceMap] = useState<
    Record<string, StaffAttendanceLogEntry[]>
  >(() => {
    try {
      const raw = localStorage.getItem(STAFF_ATTENDANCE_STORAGE_KEY)
      if (raw) return JSON.parse(raw) as Record<string, StaffAttendanceLogEntry[]>
    } catch {
      // ignore storage errors
    }
    return {}
  })
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false)
  const [taskFeedback, setTaskFeedback] = useState<FormFeedbackState | null>(null)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskArea, setTaskArea] = useState('Academics')
  const [taskDueDate, setTaskDueDate] = useState('2025-05-10')
  const [taskPriority, setTaskPriority] = useState<StaffAssignedTask['priority']>('Medium')
  const [directoryViewMode, setDirectoryViewMode] = useState<'list' | 'grid'>('list')
  const [idCardPerson, setIdCardPerson] = useState<IdCardPersonData | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STAFF_PROFILE_STORAGE_KEY, JSON.stringify(profileMap))
    } catch {
      // ignore storage errors
    }
  }, [profileMap])

  useEffect(() => {
    try {
      localStorage.setItem(STAFF_ATTENDANCE_STORAGE_KEY, JSON.stringify(staffAttendanceMap))
    } catch {
      // ignore storage errors
    }
  }, [staffAttendanceMap])

  // Staff Create / Edit Slide-Over state
  const [staffDialogOpen, setStaffDialogOpen] = useState(false)
  const [staffFeedback, setStaffFeedback] = useState<FormFeedbackState | null>(null)
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null)
  const [staffName, setStaffName] = useState('')
  const [staffCategory, setStaffCategory] = useState<StaffIdCategory>('teaching')
  const [overrideStaffId, setOverrideStaffId] = useState(false)
  const [employeeNo, setEmployeeNo] = useState('')
  const [role, setRole] = useState('Senior Teacher')
  const [department, setDepartment] = useState(school.erpTaxonomy.departments[0] ?? 'Science')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('+1 (555) 401-2290')
  const [status, setStatus] = useState<StaffMember['status']>('Active')
  const [weeklyPeriods, setWeeklyPeriods] = useState(16)
  const [maxPeriods, setMaxPeriods] = useState(24)
  const [baseSalary, setBaseSalary] = useState(3400)
  const [allowances, setAllowances] = useState(250)
  const [performanceRating, setPerformanceRating] = useState('Meets Expectations')
  const [staffPhotoUrl, setStaffPhotoUrl] = useState('')
  const [signatureUrl, setSignatureUrl] = useState('')

  // Leave Request Create Dialog state
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false)
  const [leaveStaffName, setLeaveStaffName] = useState(staff[0]?.name ?? '')
  const [leaveType, setLeaveType] = useState<LeaveRequest['type']>('Annual Leave')
  const [leaveDates, setLeaveDates] = useState('May 12 - May 16, 2025')

  const openCreateStaff = () => {
    const defaultCategory: StaffIdCategory = 'teaching'
    const autoId = generateStaffId(
      defaultCategory,
      school.shortCode,
      staff.map((m) => m.employeeNo)
    )
    setEditingStaffId(null)
    setStaffFeedback(null)
    setStaffName('')
    setStaffCategory(defaultCategory)
    setOverrideStaffId(false)
    setEmployeeNo(autoId)
    setRole('Teacher')
    setDepartment(school.erpTaxonomy.departments[0] ?? 'Science')
    setEmail(`staff${staff.length + 1}@${school.id}.edu`)
    setPhone('+256 700 401229')
    setStatus('Active')
    setWeeklyPeriods(16)
    setMaxPeriods(24)
    setBaseSalary(3200)
    setAllowances(200)
    setPerformanceRating('Onboarding')
    setStaffPhotoUrl('')
    setSignatureUrl('')
    setStaffDialogOpen(true)
  }

  const openEditStaff = (member: StaffMember) => {
    setEditingStaffId(member.id)
    setStaffFeedback(null)
    setStaffName(member.name)
    setStaffCategory(member.staffCategory ?? 'teaching')
    setOverrideStaffId(true)
    setEmployeeNo(member.employeeNo)
    setRole(member.role)
    setDepartment(member.department)
    setEmail(member.email)
    setPhone(member.phone)
    setStatus(member.status)
    setWeeklyPeriods(member.weeklyPeriods)
    setMaxPeriods(member.maxPeriods)
    setBaseSalary(member.baseSalary)
    setAllowances(member.allowances)
    setPerformanceRating(member.performanceRating)
    setStaffPhotoUrl(member.photoUrl ?? '')
    setSignatureUrl(member.signatureUrl ?? '')
    setStaffDialogOpen(true)
  }

  const handleSaveStaff = (e: FormEvent) => {
    e.preventDefault()
    const missing: string[] = []
    if (!staffName.trim()) missing.push('Staff Full Name is required.')
    if (overrideStaffId && !employeeNo.trim()) missing.push('Enter a custom Staff ID or uncheck manual override.')
    if (missing.length > 0) {
      setStaffFeedback({
        type: 'error',
        title: 'Please fix the highlighted fields before submitting:',
        details: missing,
      })
      return
    }
    setStaffFeedback(null)

    const generatedNo = generateStaffId(
      staffCategory,
      school.shortCode,
      staff.map((m) => m.employeeNo)
    )
    const nextPayload: Omit<StaffMember, 'id'> = {
      employeeNo: overrideStaffId ? employeeNo.trim() : generatedNo,
      name: staffName.trim(),
      role: role.trim() || (staffCategory === 'teaching' ? 'Teacher' : 'Administrative Staff'),
      staffCategory,
      department: department.trim() || 'General',
      email: email.trim() || `${staffName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@${school.id}.edu`,
      phone: phone.trim() || '+256 700 401229',
      status,
      weeklyPeriods: staffCategory === 'non_teaching' ? 0 : Math.max(0, Number(weeklyPeriods) || 0),
      maxPeriods: staffCategory === 'non_teaching' ? 0 : Math.max(1, Number(maxPeriods) || 24),
      baseSalary: Math.max(0, Number(baseSalary) || 0),
      allowances: Math.max(0, Number(allowances) || 0),
      performanceRating: performanceRating.trim() || 'Meets Expectations',
      photoUrl: staffPhotoUrl || undefined,
      signatureUrl: signatureUrl || undefined,
    }

    if (editingStaffId) {
      onUpdateStaff?.(editingStaffId, (prev) => ({ ...prev, ...nextPayload }))
      onNotice(`Staff record updated successfully for ${nextPayload.name} (${nextPayload.employeeNo}).`)
    } else {
      const id = `STF-${Date.now().toString().slice(-4)}-${staff.length + 1}`
      onAddStaff({ id, ...nextPayload })
      onNotice(
        `Staff member submitted successfully: ${nextPayload.name} assigned ${
          staffCategory === 'teaching' ? 'Teaching' : 'Non-Teaching'
        } ID ${nextPayload.employeeNo}.`
      )
    }
    setStaffDialogOpen(false)
  }

  const handleCreateLeave = (e: FormEvent) => {
    e.preventDefault()
    const targetName = leaveStaffName.trim() || staff[0]?.name
    if (!targetName || !leaveDates.trim()) return
    const matched = staff.find((s) => s.name === targetName)
    const nextLeave: LeaveRequest = {
      id: `LV-${Date.now().toString().slice(-4)}-${leaves.length + 1}`,
      staffName: targetName,
      department: matched?.department ?? (school.erpTaxonomy.departments[0] ?? 'General'),
      type: leaveType,
      dates: leaveDates.trim(),
      status: 'Pending',
    }
    setLeaves((prev) => [nextLeave, ...prev])
    setLeaveDialogOpen(false)
    onNotice(`Logged ${leaveType} request for ${targetName}.`)
  }

  const activeCount = staff.filter((m) => m.status === 'Active').length
  const onLeaveCount = staff.filter((m) => m.status === 'On Leave').length
  const monthlyPayroll = staff.reduce((sum, m) => sum + m.baseSalary + m.allowances, 0)
  const profileStaff = profileStaffId ? staff.find((m) => m.id === profileStaffId) ?? null : null
  const activeProfileExt = profileStaff
    ? profileMap[profileStaff.id] ?? buildDefaultProfileExtension(profileStaff)
    : null

  const profileTracking = (() => {
    if (!profileStaff) return null
    const nameLower = profileStaff.name.toLowerCase()
    const isTeaching = inferStaffCategory(profileStaff) === 'teaching'

    const taughtCourses = courses.filter(
      (c) =>
        c.assignedTeacher.toLowerCase() === nameLower ||
        (isTeaching && c.department.toLowerCase() === profileStaff.department.toLowerCase())
    )
    const homeroomClasses = INITIAL_CLASSES.filter(
      (cls) => cls.classTeacher.toLowerCase() === nameLower
    )
    const timetableSlots = INITIAL_TIMETABLE_SLOTS.filter(
      (slot) => slot.teacher.toLowerCase() === nameLower
    )
    const classNamesSet = new Set<string>([
      ...homeroomClasses.map((c) => `${c.name} (${c.stream})`),
      ...timetableSlots.map((t) => t.classLevel),
      ...taughtCourses.flatMap((c) => c.classes),
    ])

    const subjectMarkStats = taughtCourses.map((c) => {
      const rows = marks.filter(
        (m) => m.subject.toLowerCase() === c.name.toLowerCase()
      )
      const lockedCount = rows.filter((r) => r.lockStatus === 'locked').length
      const moderatedCount = rows.filter(
        (r) => r.moderated || r.lockStatus === 'moderated' || r.lockStatus === 'locked'
      ).length
      const statusLabel =
        rows.length === 0
          ? 'Not Uploaded'
          : lockedCount === rows.length
            ? 'Locked'
            : moderatedCount > 0
              ? 'Moderated'
              : 'Draft Uploaded'
      return {
        course: c,
        totalRows: rows.length,
        moderatedCount,
        lockedCount,
        statusLabel,
      }
    })

    const totalMarksUploaded = subjectMarkStats.reduce((s, item) => s + item.totalRows, 0)
    const totalMarksLocked = subjectMarkStats.reduce((s, item) => s + item.lockedCount, 0)

    const attendanceLog =
      staffAttendanceMap[profileStaff.id] ?? buildDefaultStaffAttendance(profileStaff)
    const presentOrLate = attendanceLog.filter(
      (a) => a.status === 'Present' || a.status === 'Late'
    ).length
    const attendanceRatePct =
      attendanceLog.length > 0 ? Math.round((presentOrLate / attendanceLog.length) * 100) : 100
    const staffLeaves = leaves.filter(
      (l) => l.staffName.toLowerCase() === nameLower
    )

    return {
      isTeaching,
      taughtCourses,
      homeroomClasses,
      timetableSlots,
      classNames: Array.from(classNamesSet),
      subjectMarkStats,
      totalMarksUploaded,
      totalMarksLocked,
      attendanceLog,
      attendanceRatePct,
      staffLeaves,
    }
  })()

  const handleLogTodayStaffAttendance = (statusVal: StaffAttendanceLogEntry['status']) => {
    if (!profileStaff) return
    const todayIso = new Date().toISOString().slice(0, 10)
    const timeStr = new Date().toTimeString().slice(0, 5)
    setStaffAttendanceMap((prev) => {
      const current = prev[profileStaff.id] ?? buildDefaultStaffAttendance(profileStaff)
      const filtered = current.filter((e) => e.date !== todayIso)
      return {
        ...prev,
        [profileStaff.id]: [
          {
            id: `att-${profileStaff.id}-${todayIso}`,
            date: todayIso,
            status: statusVal,
            note: `Logged at ${timeStr}`,
          },
          ...filtered,
        ],
      }
    })
    onNotice(`Logged ${profileStaff.name}'s attendance for today (${todayIso}) as ${statusVal}.`)
  }

  const updateProfileExtension = (
    staffId: string,
    member: StaffMember,
    updater: (cur: StaffProfileExtension) => StaffProfileExtension
  ) => {
    setProfileMap((prev) => {
      const current = prev[staffId] ?? buildDefaultProfileExtension(member)
      return { ...prev, [staffId]: updater(current) }
    })
  }

  const handleAddResponsibility = (e: FormEvent) => {
    e.preventDefault()
    if (!profileStaff) return
    if (!newRespText.trim()) {
      onNotice('Enter a responsibility description before adding.')
      return
    }
    updateProfileExtension(profileStaff.id, profileStaff, (cur) => ({
      ...cur,
      responsibilities: [...cur.responsibilities, newRespText.trim()],
    }))
    setNewRespText('')
    onNotice(`Added responsibility to ${profileStaff.name}'s profile.`)
  }

  const handleAssignTaskSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!profileStaff) return
    if (!taskTitle.trim()) {
      setTaskFeedback({
        type: 'error',
        title: 'Task title is required:',
        details: ['Enter a clear task description before assigning.'],
      })
      return
    }
    setTaskFeedback(null)
    const nextTask: StaffAssignedTask = {
      id: `tsk-${Date.now()}`,
      title: taskTitle.trim(),
      area: taskArea.trim() || profileStaff.department,
      dueDate: taskDueDate || '2025-05-15',
      priority: taskPriority,
      status: 'Pending',
    }
    updateProfileExtension(profileStaff.id, profileStaff, (cur) => ({
      ...cur,
      tasks: [nextTask, ...cur.tasks],
    }))
    setTaskTitle('')
    setTaskDrawerOpen(false)
    onNotice(`Assigned task "${nextTask.title}" to ${profileStaff.name}.`)
  }

  const openStaffIdCard = (m: StaffMember) => {
    const cat = inferStaffCategory(m)
    setIdCardPerson({
      kind: cat,
      fullName: m.name,
      idNumber: m.employeeNo,
      primarySubtitle: `${m.role} (${cat === 'teaching' ? 'Teaching' : 'Non-Teaching'})`,
      secondarySubtitle: `${m.department} Department`,
      status: m.status,
      photoUrl: m.photoUrl,
      phone: m.phone,
    })
  }

  return (
    <div className="space-y-4">
      {profileStaff && activeProfileExt ? (
        <div className="space-y-4">
          <ModuleHeader
            title={profileStaff.name}
            subtitle={`${profileStaff.employeeNo} · ${
              inferStaffCategory(profileStaff) === 'teaching'
                ? 'Teaching Staff'
                : 'Non-Teaching Staff'
            } · ${profileStaff.role}`}
            breadcrumb={{ current: profileStaff.name, onHome: onNavigateHome }}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setProfileStaffId(null)}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Staff Directory
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openStaffIdCard(profileStaff)}
                >
                  <IdCard className="h-3.5 w-3.5" />
                  ID Card
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEditStaff(profileStaff)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Profile
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setTaskFeedback(null)
                    setTaskTitle('')
                    setTaskArea(profileStaff.department)
                    setTaskDrawerOpen(true)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Assign Task
                </Button>
              </div>
            }
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <SurfaceCard className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <StudentAvatar
                    className="h-14 w-14 shrink-0 border border-[var(--color-border)]"
                    photoUrl={profileStaff.photoUrl}
                    name={profileStaff.name}
                  />
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
                      <Briefcase className="h-3 w-3" />
                      {inferStaffCategory(profileStaff) === 'teaching'
                        ? 'Teaching Staff'
                        : 'Non-Teaching Staff'}
                    </span>
                    <h2 className="mt-1.5 text-base font-bold text-[var(--color-ink)]">
                      {profileStaff.name}
                    </h2>
                    <p className="font-mono text-xs font-semibold text-[var(--color-accent)]">
                      {profileStaff.employeeNo}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                    profileStaff.status === 'Active' && 'bg-[#DCFCE7] text-[#15803D]',
                    profileStaff.status === 'On Leave' && 'bg-[#FEF3C7] text-[#B45309]',
                    profileStaff.status === 'Onboarding' && 'bg-[#DBEAFE] text-[#1D4ED8]'
                  )}
                >
                  {profileStaff.status}
                </span>
              </div>

              <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--color-muted)]">Primary Role</span>
                  <span className="font-medium text-[var(--color-ink)]">{profileStaff.role}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--color-muted)]">Department</span>
                  <span className="font-medium text-[var(--color-ink)]">{profileStaff.department}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--color-muted)]">Performance</span>
                  <span className="font-medium text-[var(--color-ink)]">
                    {profileStaff.performanceRating}
                  </span>
                </div>
                {inferStaffCategory(profileStaff) === 'teaching' && (
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--color-muted)]">Weekly Workload</span>
                    <span className="font-medium tabular-nums text-[var(--color-ink)]">
                      {profileStaff.weeklyPeriods} / {profileStaff.maxPeriods} periods
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[var(--color-muted)]">Monthly Net Pay</span>
                  <span className="font-semibold tabular-nums text-[var(--color-ink)]">
                    {formatCurrency(profileStaff.baseSalary + profileStaff.allowances)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-[var(--color-border-subtle)] pt-3 text-xs">
                <p className="flex items-center gap-2 text-[var(--color-body)]">
                  <Mail className="h-3.5 w-3.5 text-[var(--color-muted)]" />
                  {profileStaff.email}
                </p>
                <p className="flex items-center gap-2 text-[var(--color-body)]">
                  <Phone className="h-3.5 w-3.5 text-[var(--color-muted)]" />
                  {profileStaff.phone}
                </p>
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-4 p-5 lg:col-span-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" />
                  Roles &amp; System Scope
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {activeProfileExt.roles.map((r) => (
                    <span
                      key={r}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink)]"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-[var(--color-border-subtle)] pt-4">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">
                  Core Responsibilities ({activeProfileExt.responsibilities.length})
                </h3>
                <ul className="mt-2 space-y-2">
                  {activeProfileExt.responsibilities.map((resp, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3 py-2 text-xs text-[var(--color-body)]"
                    >
                      <span className="leading-relaxed">{resp}</span>
                      <button
                        type="button"
                        aria-label="Remove responsibility"
                        onClick={() =>
                          updateProfileExtension(profileStaff.id, profileStaff, (cur) => ({
                            ...cur,
                            responsibilities: cur.responsibilities.filter((_, i) => i !== idx),
                          }))
                        }
                        className="shrink-0 rounded p-1 text-[var(--color-muted)] hover:bg-white hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
                <form onSubmit={handleAddResponsibility} className="mt-3 flex gap-2">
                  <input
                    value={newRespText}
                    onChange={(e) => setNewRespText(e.target.value)}
                    placeholder="Add a new responsibility for this staff member..."
                    className="h-9 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline">
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                </form>
              </div>
            </SurfaceCard>
          </div>

          {profileTracking && (
            <>
              <KpiCardGrid ariaLabel="Staff performance and activity tracking">
                <KpiCard
                  label="Staff Attendance"
                  value={`${profileTracking.attendanceRatePct}%`}
                  helper={`${profileTracking.attendanceLog.length} logged days · ${profileTracking.staffLeaves.length} leave(s)`}
                  icon={UserCheck}
                  tone="emerald"
                />
                <KpiCard
                  label={profileTracking.isTeaching ? 'Subjects Taught' : 'Department Scope'}
                  value={
                    profileTracking.isTeaching
                      ? profileTracking.taughtCourses.length
                      : profileStaff.department
                  }
                  helper={
                    profileTracking.isTeaching
                      ? `${profileStaff.weeklyPeriods} / ${profileStaff.maxPeriods} weekly periods`
                      : 'Operational Unit'
                  }
                  icon={BookOpen}
                  tone="blue"
                />
                <KpiCard
                  label="Classes Covered"
                  value={profileTracking.classNames.length}
                  helper={
                    profileTracking.homeroomClasses.length > 0
                      ? `Class Teacher: ${profileTracking.homeroomClasses.map((c) => `${c.name} ${c.stream}`).join(', ')}`
                      : profileTracking.classNames.slice(0, 3).join(', ') || 'No classes assigned'
                  }
                  icon={CalendarDays}
                  tone="amber"
                />
                <KpiCard
                  label="Marks Uploaded"
                  value={profileTracking.totalMarksUploaded}
                  helper={`${profileTracking.totalMarksLocked} locked · ${profileTracking.subjectMarkStats.filter((s) => s.totalRows > 0).length}/${profileTracking.subjectMarkStats.length} subjects`}
                  icon={FileCheck2}
                  tone="rose"
                />
              </KpiCardGrid>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {(() => {
                  const totalDays = Math.max(1, profileTracking.attendanceLog.length)
                  const onTimeCount = profileTracking.attendanceLog.filter(
                    (a) => a.status === 'Present'
                  ).length
                  const lateOrAbsent = totalDays - onTimeCount
                  const onTimePct = Math.round((onTimeCount / totalDays) * 100)
                  const otherPct = 100 - onTimePct

                  const teachingTotal = Math.max(1, profileTracking.subjectMarkStats.length)
                  const lockedCnt = profileTracking.subjectMarkStats.filter(
                    (s) => s.statusLabel === 'Locked'
                  ).length
                  const modCnt = profileTracking.subjectMarkStats.filter(
                    (s) => s.statusLabel === 'Moderated'
                  ).length
                  const draftCnt = profileTracking.subjectMarkStats.filter(
                    (s) => s.statusLabel === 'Draft Uploaded'
                  ).length
                  const pendingCnt = profileTracking.subjectMarkStats.filter(
                    (s) => s.statusLabel === 'Not Uploaded'
                  ).length

                  const taskTotal = Math.max(1, activeProfileExt.tasks.length)
                  const doneTasks = activeProfileExt.tasks.filter(
                    (t) => t.status === 'Completed'
                  ).length
                  const progTasks = activeProfileExt.tasks.filter(
                    (t) => t.status === 'In Progress'
                  ).length
                  const openTasks = activeProfileExt.tasks.filter(
                    (t) => t.status === 'Pending'
                  ).length

                  return (
                    <>
                      <DonutBreakdownCard
                        title="Attendance & Punctuality Scorecard"
                        segments={[
                          {
                            label: 'On-Time Present',
                            value: onTimePct,
                            displayValue: `${onTimeCount}d (${onTimePct}%)`,
                            color: '#10B981',
                          },
                          {
                            label: 'Late / Excused / Absent',
                            value: otherPct,
                            displayValue: `${lateOrAbsent}d (${otherPct}%)`,
                            color: '#F59E0B',
                          },
                        ]}
                      />
                      <SegmentedBreakdownCard
                        title={
                          profileTracking.isTeaching
                            ? 'Marks Upload & Moderation Scorecard'
                            : 'Task Execution & Operations Scorecard'
                        }
                        headlineLabel={profileTracking.isTeaching ? 'Subjects' : 'Tasks'}
                        headlineValue={
                          profileTracking.isTeaching
                            ? `${profileTracking.taughtCourses.length}`
                            : `${activeProfileExt.tasks.length}`
                        }
                        items={
                          profileTracking.isTeaching
                            ? [
                                {
                                  name: 'Locked',
                                  count: String(lockedCnt),
                                  percent: Math.round((lockedCnt / teachingTotal) * 100),
                                  color: '#10B981',
                                },
                                {
                                  name: 'Moderated',
                                  count: String(modCnt),
                                  percent: Math.round((modCnt / teachingTotal) * 100),
                                  color: '#3B82F6',
                                },
                                {
                                  name: 'Draft Uploaded',
                                  count: String(draftCnt),
                                  percent: Math.round((draftCnt / teachingTotal) * 100),
                                  color: '#F59E0B',
                                },
                                {
                                  name: 'Not Uploaded',
                                  count: String(pendingCnt),
                                  percent: Math.round((pendingCnt / teachingTotal) * 100),
                                  color: '#94A3B8',
                                },
                              ]
                            : [
                                {
                                  name: 'Completed',
                                  count: String(doneTasks),
                                  percent: Math.round((doneTasks / taskTotal) * 100),
                                  color: '#10B981',
                                },
                                {
                                  name: 'In Progress',
                                  count: String(progTasks),
                                  percent: Math.round((progTasks / taskTotal) * 100),
                                  color: '#3B82F6',
                                },
                                {
                                  name: 'Pending',
                                  count: String(openTasks),
                                  percent: Math.round((openTasks / taskTotal) * 100),
                                  color: '#F59E0B',
                                },
                              ]
                        }
                      />
                    </>
                  )
                })()}
              </div>

              {profileTracking.isTeaching && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <SurfaceCard className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                        <BookOpen className="h-4 w-4 text-[var(--color-accent)]" />
                        Subjects Taught &amp; Marks Upload Status
                      </h3>
                      <span className="text-[11px] text-[var(--color-muted)]">
                        {profileTracking.taughtCourses.length} subject(s)
                      </span>
                    </div>
                    <DataTableShell>
                      <DataTable>
                        <DataTableHead>
                          <DataTableTh>Subject</DataTableTh>
                          <DataTableTh>Classes</DataTableTh>
                          <DataTableTh>Marks</DataTableTh>
                          <DataTableTh>Status</DataTableTh>
                          <DataTableTh align="right">Action</DataTableTh>
                        </DataTableHead>
                        <tbody>
                          {profileTracking.subjectMarkStats.map((item) => (
                            <DataTableRow key={item.course.code}>
                              <td className="px-3 py-2.5">
                                <p className="font-semibold text-[var(--color-ink)]">{item.course.name}</p>
                                <p className="font-mono text-[10px] text-[var(--color-muted)]">
                                  {item.course.code} · {item.course.requirement}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 text-[var(--color-body)]">
                                {item.course.classes.join(', ') || '—'}
                              </td>
                              <td className="px-3 py-2.5 tabular-nums text-[var(--color-ink)]">
                                {item.totalRows} row{item.totalRows === 1 ? '' : 's'}
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={cn(
                                    'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                    item.statusLabel === 'Locked' && 'bg-[#DCFCE7] text-[#15803D]',
                                    item.statusLabel === 'Moderated' && 'bg-[#DBEAFE] text-[#1D4ED8]',
                                    item.statusLabel === 'Draft Uploaded' && 'bg-[#FEF3C7] text-[#B45309]',
                                    item.statusLabel === 'Not Uploaded' && 'bg-[#F1F5F9] text-[#64748B]'
                                  )}
                                >
                                  {item.statusLabel}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                {onOpenMarksheet && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenMarksheet(item.course.name)}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
                                  >
                                    Marksheet
                                    <ArrowUpRight className="h-3 w-3" />
                                  </button>
                                )}
                              </td>
                            </DataTableRow>
                          ))}
                          {profileTracking.subjectMarkStats.length === 0 && (
                            <DataTableEmpty
                              colSpan={5}
                              icon={BookOpen}
                              message="No subjects assigned yet."
                              description="Assign courses in Academics to track marks uploads here."
                            />
                          )}
                        </tbody>
                      </DataTable>
                    </DataTableShell>
                  </SurfaceCard>

                  <SurfaceCard className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                        <CalendarDays className="h-4 w-4 text-[var(--color-accent)]" />
                        Classes &amp; Timetable Schedule
                      </h3>
                      <span className="text-[11px] text-[var(--color-muted)]">
                        {profileTracking.timetableSlots.length} scheduled slot(s)
                      </span>
                    </div>

                    {profileTracking.homeroomClasses.length > 0 && (
                      <div className="rounded-[var(--radius-sm)] border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] px-3 py-2 text-xs">
                        <span className="font-semibold text-[var(--color-accent)]">
                          Homeroom / Class Teacher:{' '}
                        </span>
                        <span className="text-[var(--color-ink)]">
                          {profileTracking.homeroomClasses
                            .map((c) => `${c.name} (${c.stream}) — ${c.studentCount}/${c.capacity} learners`)
                            .join(' · ')}
                        </span>
                      </div>
                    )}

                    {profileTracking.timetableSlots.length === 0 ? (
                      <EmptyState
                        icon={CalendarDays}
                        title="No timetable periods assigned"
                        description="Classes covered via subjects: "
                      />
                    ) : (
                      <DataTableShell>
                        <DataTable>
                          <DataTableHead>
                            <DataTableTh>Day &amp; Period</DataTableTh>
                            <DataTableTh>Class</DataTableTh>
                            <DataTableTh>Subject</DataTableTh>
                            <DataTableTh>Room</DataTableTh>
                          </DataTableHead>
                          <tbody>
                            {profileTracking.timetableSlots.map((slot) => (
                              <DataTableRow key={slot.id}>
                                <td className="px-3 py-2 text-xs font-medium text-[var(--color-ink)]">
                                  {slot.day} · {slot.period}
                                </td>
                                <td className="px-3 py-2 text-xs text-[var(--color-body)]">
                                  {slot.classLevel}
                                </td>
                                <td className="px-3 py-2 text-xs font-semibold text-[var(--color-ink)]">
                                  {slot.subject}
                                </td>
                                <td className="px-3 py-2 text-xs text-[var(--color-muted)]">
                                  {slot.room}
                                </td>
                              </DataTableRow>
                            ))}
                          </tbody>
                        </DataTable>
                      </DataTableShell>
                    )}
                  </SurfaceCard>
                </div>
              )}

              <SurfaceCard className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                    <UserCheck className="h-4 w-4 text-[var(--color-accent)]" />
                    Staff Attendance &amp; Punctuality Log
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] text-[var(--color-muted)]">Log today:</span>
                    {(['Present', 'Late', 'Absent'] as const).map((st) => (
                      <Button
                        key={st}
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => handleLogTodayStaffAttendance(st)}
                      >
                        {st}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                  {profileTracking.attendanceLog.slice(0, 5).map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[var(--color-ink)]">
                          {entry.date}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            entry.status === 'Present' && 'bg-[#DCFCE7] text-[#15803D]',
                            entry.status === 'Late' && 'bg-[#FEF3C7] text-[#B45309]',
                            entry.status === 'Absent' && 'bg-[#FEE2E2] text-[#B91C1C]',
                            entry.status === 'Excused' && 'bg-[#DBEAFE] text-[#1D4ED8]'
                          )}
                        >
                          {entry.status}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="mt-1 truncate text-[10px] text-[var(--color-muted)]">
                          {entry.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            </>
          )}

          <SurfaceCard className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-ink)]">
                <ClipboardList className="h-4 w-4 text-[var(--color-accent)]" />
                Assigned Tasks ({activeProfileExt.tasks.length})
              </h3>
              <span className="text-xs text-[var(--color-muted)]">
                {activeProfileExt.tasks.filter((t) => t.status === 'Completed').length} completed ·{' '}
                {activeProfileExt.tasks.filter((t) => t.status !== 'Completed').length} open
              </span>
            </div>

            {activeProfileExt.tasks.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No tasks assigned yet"
                description="Assign academic or operational tasks to track deadlines and completion."
              />
            ) : (
              <div className="space-y-2">
                {activeProfileExt.tasks.map((task) => {
                  const nextStatus: StaffAssignedTask['status'] =
                    task.status === 'Pending'
                      ? 'In Progress'
                      : task.status === 'In Progress'
                        ? 'Completed'
                        : 'Pending'
                  return (
                    <div
                      key={task.id}
                      className="flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3.5 py-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            className={cn(
                              'text-xs font-semibold text-[var(--color-ink)]',
                              task.status === 'Completed' && 'line-through opacity-70'
                            )}
                          >
                            {task.title}
                          </p>
                          <span
                            className={cn(
                              'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                              task.priority === 'High' && 'bg-[#FEE2E2] text-[#B91C1C]',
                              task.priority === 'Medium' && 'bg-[#FEF3C7] text-[#B45309]',
                              task.priority === 'Low' && 'bg-[#E0F2FE] text-[#0369A1]'
                            )}
                          >
                            {task.priority}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--color-muted)]">
                          {task.area} · Due {task.dueDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateProfileExtension(profileStaff.id, profileStaff, (cur) => ({
                              ...cur,
                              tasks: cur.tasks.map((t) =>
                                t.id === task.id ? { ...t, status: nextStatus } : t
                              ),
                            }))
                            onNotice(`Task "${task.title}" marked ${nextStatus}.`)
                          }}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                            task.status === 'Completed' && 'bg-[#DCFCE7] text-[#15803D]',
                            task.status === 'In Progress' && 'bg-[#DBEAFE] text-[#1D4ED8]',
                            task.status === 'Pending' && 'bg-[#F1F5F9] text-[#475569]'
                          )}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {task.status}
                        </button>
                        <button
                          type="button"
                          aria-label="Delete task"
                          onClick={() =>
                            updateProfileExtension(profileStaff.id, profileStaff, (cur) => ({
                              ...cur,
                              tasks: cur.tasks.filter((t) => t.id !== task.id),
                            }))
                          }
                          className="rounded p-1 text-[var(--color-muted)] hover:bg-white hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </SurfaceCard>
        </div>
      ) : (
        <>
      <ModuleHeader
        title="Staff & Human Resource Management"
        count={staff.length}
        breadcrumb={{ current: 'Staff & HR', onHome: onNavigateHome }}
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="h-9 rounded-[var(--radius-md)] px-4"
            onClick={openCreateStaff}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Staff
          </Button>
        }
      />

      <KpiCardGrid ariaLabel="Staff metrics">
        <KpiCard label="Total Staff" value={staff.length} icon={UsersRound} tone="blue" />
        <KpiCard label="Active" value={activeCount} icon={UserCheck} tone="emerald" />
        <KpiCard label="On Leave" value={onLeaveCount} icon={Clock} tone="amber" />
        <KpiCard label="Monthly Payroll" value={formatCurrency(monthlyPayroll)} icon={Banknote} tone="rose" />
      </KpiCardGrid>

      <Tabs defaultValue="directory">
        <TabsList className="border-b-0 pb-0" aria-label="Staff and HR sections">
          <TabsTrigger value="directory">Staff &amp; Workload</TabsTrigger>
          <TabsTrigger value="leave">Leave &amp; Attendance</TabsTrigger>
          <TabsTrigger value="payroll">Payroll &amp; Allowances</TabsTrigger>
        </TabsList>

        <TabsContent value="directory" className="mt-4">
          <SurfaceCard as="section" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--color-muted)]">
                Showing {staff.length} staff member{staff.length === 1 ? '' : 's'}
              </p>
              <div className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setDirectoryViewMode('list')}
                  aria-label="List view"
                  title="List view"
                  className={cn(
                    'inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium transition-colors',
                    directoryViewMode === 'list'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  )}
                >
                  <List className="h-3.5 w-3.5" />
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setDirectoryViewMode('grid')}
                  aria-label="Grid card view"
                  title="Grid card view"
                  className={cn(
                    'inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium transition-colors',
                    directoryViewMode === 'grid'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Grid
                </button>
              </div>
            </div>

            {directoryViewMode === 'grid' ? (
              staff.length === 0 ? (
                <EmptyState
                  icon={UsersRound}
                  title="No staff records yet."
                  description="Add teachers and administrative staff to manage workload, leave, and payroll."
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {staff.map((m) => {
                    const cat = inferStaffCategory(m)
                    return (
                      <div
                        key={m.id}
                        className="flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 transition-colors hover:border-[var(--color-accent)]/40"
                      >
                        <div className="flex items-start gap-3">
                          <StudentAvatar
                            className="h-11 w-11 shrink-0 border border-[var(--color-border)]"
                            photoUrl={m.photoUrl}
                            name={m.name}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setProfileStaffId(m.id)}
                                className="truncate text-left text-sm font-bold text-[var(--color-ink)] hover:text-[var(--color-accent)] hover:underline"
                              >
                                {m.name}
                              </button>
                              <span
                                className={cn(
                                  'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                  m.status === 'Active' && 'bg-[#DCFCE7] text-[#15803D]',
                                  m.status === 'On Leave' && 'bg-[#FEF3C7] text-[#B45309]',
                                  m.status === 'Onboarding' && 'bg-[#DBEAFE] text-[#1D4ED8]'
                                )}
                              >
                                {m.status}
                              </span>
                            </div>
                            <p className="font-mono text-[11px] font-medium text-[var(--color-accent)]">
                              {m.employeeNo}
                            </p>
                            <p className="mt-1 text-xs text-[var(--color-body)]">
                              {m.role} · {m.department} ({cat === 'teaching' ? 'Teaching' : 'Non-Teaching'})
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-[var(--color-border-subtle)] pt-2.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => openStaffIdCard(m)}
                          >
                            <IdCard className="h-3 w-3" />
                            ID Card
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => openEditStaff(m)}
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => setProfileStaffId(m.id)}
                          >
                            <Eye className="h-3 w-3" />
                            Profile
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            ) : (
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Staff Member</DataTableTh>
                  <DataTableTh>Department</DataTableTh>
                  <DataTableTh>Workload</DataTableTh>
                  <DataTableTh>Performance</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {staff.map((m) => {
                    const rowActions: RowActionItem[] = [
                      {
                        id: 'view-profile',
                        label: 'View Profile',
                        icon: Eye,
                        tone: 'primary',
                        onClick: () => setProfileStaffId(m.id),
                      },
                      {
                        id: 'id-card',
                        label: 'ID Card',
                        icon: IdCard,
                        inMenu: true,
                        onClick: () => openStaffIdCard(m),
                      },
                      {
                        id: 'edit',
                        label: 'Edit Staff',
                        icon: Pencil,
                        inMenu: true,
                        onClick: () => openEditStaff(m),
                      },
                      {
                        id: 'toggle-status',
                        label: m.status === 'Active' ? 'Set On Leave' : 'Mark Active',
                        icon: Check,
                        inMenu: true,
                        onClick: () => {
                          const nextStatus: StaffMember['status'] =
                            m.status === 'Active' ? 'On Leave' : 'Active'
                          onUpdateStaff?.(m.id, (prev) => ({ ...prev, status: nextStatus }))
                          onNotice(`${m.name} marked ${nextStatus}.`)
                        },
                      },
                      ...(onDeleteStaff
                        ? [
                            {
                              id: 'delete',
                              label: 'Delete Staff',
                              icon: Trash2,
                              tone: 'danger' as const,
                              inMenu: true,
                              dividerBefore: true,
                              onClick: () => {
                                confirm({
                                  title: 'Remove Staff Member?',
                                  description: `Are you sure you want to remove ${m.name} (${m.employeeNo}) from the staff directory?`,
                                  confirmLabel: 'Yes, Remove',
                                  onConfirm: () => {
                                    onDeleteStaff(m.id)
                                    onNotice(`Removed ${m.name} (${m.employeeNo}) from staff directory.`)
                                  },
                                })
                              },
                            },
                          ]
                        : []),
                    ]

                    const openStaffIdCard = (m: StaffMember) => {
    const cat = inferStaffCategory(m)
    setIdCardPerson({
      kind: cat,
      fullName: m.name,
      idNumber: m.employeeNo,
      primarySubtitle: `${m.role} (${cat === 'teaching' ? 'Teaching' : 'Non-Teaching'})`,
      secondarySubtitle: `${m.department} Department`,
      status: m.status,
      photoUrl: m.photoUrl,
      phone: m.phone,
    })
  }

  return (
                      <DataTableRow key={m.id}>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => setProfileStaffId(m.id)}
                            className="text-left font-semibold text-[var(--color-ink)] hover:text-[var(--color-accent)] hover:underline"
                          >
                            {m.name}
                          </button>
                          <p className="text-[11px] text-[var(--color-muted)]">
                            <span className="font-mono font-medium text-[var(--color-accent)]">
                              {m.employeeNo}
                            </span>{' '}
                            · {m.role} ·{' '}
                            <span className="text-[10px] font-medium">
                              {inferStaffCategory(m) === 'teaching' ? 'Teaching' : 'Non-Teaching'}
                            </span>
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--color-body)]">{m.department}</td>
                        <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                          {m.weeklyPeriods} / {m.maxPeriods} periods
                        </td>
                        <td className="px-3 py-3 font-medium text-[var(--color-ink)]">
                          {m.performanceRating}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              m.status === 'Active' && 'bg-[#DCFCE7] text-[#15803D]',
                              m.status === 'On Leave' && 'bg-[#FEF3C7] text-[#B45309]',
                              m.status === 'Onboarding' && 'bg-[#DBEAFE] text-[#1D4ED8]'
                            )}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <TableRowActions menuLabel={`Actions for ${m.name}`} actions={rowActions} />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {staff.length === 0 && (
                    <DataTableEmpty
                      colSpan={6}
                      icon={UsersRound}
                      message="No staff records yet."
                      description="Add teachers and administrative staff to manage workload, leave, and payroll."
                      action={
                        <Button type="button" size="sm" variant="primary" onClick={openCreateStaff}>
                          <Plus className="h-3.5 w-3.5" />
                          Add Staff
                        </Button>
                      }
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
            )}
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="leave" className="mt-4">
          <SurfaceCard as="section" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-muted)]">
                {leaves.length} leave request{leaves.length === 1 ? '' : 's'}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setLeaveStaffName(staff[0]?.name ?? '')
                  setLeaveType('Annual Leave')
                  setLeaveDates('May 12 - May 16, 2025')
                  setLeaveDialogOpen(true)
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                New Leave Request
              </Button>
            </div>

            <div className="space-y-3">
              {leaves.map((lv) => (
                <div
                  key={lv.id}
                  className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-xs font-bold text-[var(--color-ink)]">
                      {lv.staffName} · {lv.type}
                    </p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      {lv.department} · {lv.dates}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {lv.status === 'Pending' ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setLeaves((prev) =>
                              prev.map((x) => (x.id === lv.id ? { ...x, status: 'Approved' } : x))
                            )
                            onNotice(`Approved leave for ${lv.staffName}.`)
                          }}
                        >
                          <Check className="h-3.5 w-3.5 text-[var(--color-success)]" />
                          Approve
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setLeaves((prev) =>
                              prev.map((x) => (x.id === lv.id ? { ...x, status: 'Declined' } : x))
                            )
                            onNotice(`Declined leave for ${lv.staffName}.`)
                          }}
                        >
                          <X className="h-3.5 w-3.5 text-[var(--color-danger)]" />
                          Decline
                        </Button>
                      </>
                    ) : (
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                          lv.status === 'Approved'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        )}
                      >
                        {lv.status}
                      </span>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete leave request for ${lv.staffName}`}
                      className="h-8 w-8 p-0 text-[var(--color-muted)] hover:text-[var(--color-danger)]"
                      onClick={() => {
                        confirm({
                          title: 'Delete Leave Request?',
                          description: `Remove ${lv.type} request for ${lv.staffName} (${lv.dates})?`,
                          confirmLabel: 'Yes, Delete',
                          onConfirm: () => {
                            setLeaves((prev) => prev.filter((x) => x.id !== lv.id))
                            onNotice(`Removed leave request for ${lv.staffName}.`)
                          },
                        })
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              {leaves.length === 0 && (
                <EmptyState
                  compact
                  bordered
                  icon={Clock}
                  title="No leave requests recorded"
                  description="Staff leave requests and approvals will appear here."
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setLeaveDialogOpen(true)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Log Leave Request
                    </Button>
                  }
                />
              )}
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="payroll" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Staff</DataTableTh>
                  <DataTableTh>Base Salary</DataTableTh>
                  <DataTableTh>Allowances</DataTableTh>
                  <DataTableTh align="right">Gross Pay</DataTableTh>
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {staff.map((m) => (
                    <DataTableRow key={m.id}>
                      <td className="px-3 py-3 font-semibold text-[var(--color-ink)]">{m.name}</td>
                      <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                        {formatCurrency(m.baseSalary)}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                        {formatCurrency(m.allowances)}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums text-[var(--color-accent)]">
                        {formatCurrency(m.baseSalary + m.allowances)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <TableRowActions
                          menuLabel={`Payroll actions for ${m.name}`}
                          actions={[
                            {
                              id: 'edit-pay',
                              label: 'Edit Compensation',
                              icon: Pencil,
                              tone: 'secondary',
                              onClick: () => openEditStaff(m),
                            },
                          ]}
                        />
                      </td>
                    </DataTableRow>
                  ))}
                  {staff.length === 0 && (
                    <DataTableEmpty
                      colSpan={5}
                      icon={Banknote}
                      message="No payroll records available."
                      description="Add staff members in the Staff & Workload tab to manage compensation."
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Create / Edit Staff Slide-Over */}
      <SlideOver open={staffDialogOpen} onOpenChange={setStaffDialogOpen}>
        <SlideOverContent size="lg">
          <SlideOverHeader>
            <SlideOverTitle>{editingStaffId ? 'Edit Staff Member' : 'Add Staff Member'}</SlideOverTitle>
            <SlideOverDescription>
              Maintain instructor profile, workload quota, and compensation details.
            </SlideOverDescription>
          </SlideOverHeader>
          <form noValidate onSubmit={handleSaveStaff} className="space-y-3">
            <FormFeedbackBanner feedback={staffFeedback} />
            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-accent)]">
                    {staffCategory === 'teaching' ? 'Teaching Staff ID' : 'Non-Teaching Staff ID'}
                  </p>
                  <p className="font-mono text-sm font-bold text-[var(--color-ink)]">
                    {overrideStaffId && employeeNo.trim()
                      ? employeeNo.trim()
                      : generateStaffId(
                          staffCategory,
                          school.shortCode,
                          staff.map((m) => m.employeeNo)
                        )}
                  </p>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-body)]">
                  <input
                    type="checkbox"
                    checked={overrideStaffId}
                    onChange={(e) => {
                      setOverrideStaffId(e.target.checked)
                      if (e.target.checked && !employeeNo.trim()) {
                        setEmployeeNo(
                          generateStaffId(
                            staffCategory,
                            school.shortCode,
                            staff.map((m) => m.employeeNo)
                          )
                        )
                      }
                    }}
                  />
                  Override ID manually
                </label>
              </div>
              {overrideStaffId && (
                <input
                  value={employeeNo}
                  onChange={(e) => setEmployeeNo(e.target.value)}
                  placeholder="Enter custom Staff ID"
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 font-mono text-xs"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
              <StudentAvatar
                className="h-14 w-14 shrink-0 border border-[var(--color-border)]"
                photoUrl={staffPhotoUrl}
                name={staffName}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  Staff Profile Picture (ID Card &amp; Directory)
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  Import a portrait photo (PNG, JPG, or WebP, max 2 MB) for Teaching or Non-Teaching Staff IDs.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]">
                    Import Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        if (file.size > 2 * 1024 * 1024) {
                          setStaffFeedback({
                            type: 'error',
                            title: 'Profile picture is too large:',
                            details: ['Please choose an image smaller than 2 MB.'],
                          })
                          return
                        }
                        const reader = new FileReader()
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setStaffPhotoUrl(reader.result)
                          }
                        }
                        reader.readAsDataURL(file)
                      }}
                    />
                  </label>
                  {staffPhotoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setStaffPhotoUrl('')}
                    >
                      Remove Photo
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Full Name *</label>
                <input
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Dr. Alan Grant"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Staff Category *</label>
                <select
                  value={staffCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value as StaffIdCategory
                    setStaffCategory(nextCat)
                    if (!overrideStaffId) {
                      setEmployeeNo(
                        generateStaffId(
                          nextCat,
                          school.shortCode,
                          staff.map((m) => m.employeeNo)
                        )
                      )
                    }
                    if (!editingStaffId) {
                      setRole(nextCat === 'teaching' ? 'Teacher' : 'Bursar / Admin')
                    }
                  }}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="teaching">Teaching Staff (Teacher / Lecturer)</option>
                  <option value="non_teaching">Non-Teaching Staff (Admin / Bursar / Support)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Role</label>
                <input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Department</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {Array.from(new Set([...school.erpTaxonomy.departments, department])).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as StaffMember['status'])}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Onboarding">Onboarding</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3">
              <label className="block text-xs font-medium text-[var(--color-ink)]">
                Digital Signature (for Official Report Cards &amp; Approvals)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {signatureUrl ? (
                  <img
                    src={signatureUrl}
                    alt="Staff digital signature"
                    className="h-12 max-w-[160px] rounded border border-[var(--color-border)] bg-white object-contain px-2 py-1"
                  />
                ) : (
                  <div className="flex h-12 w-36 items-center justify-center rounded border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] text-[10px] text-[var(--color-muted)]">
                    No signature uploaded
                  </div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]">
                  Upload Signature
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      if (file.size > 2 * 1024 * 1024) {
                        setStaffFeedback({
                          type: 'error',
                          title: 'Signature image is too large:',
                          details: ['Please choose an image under 2 MB.'],
                        })
                        return
                      }
                      const reader = new FileReader()
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setSignatureUrl(reader.result)
                        }
                      }
                      reader.readAsDataURL(file)
                    }}
                  />
                </label>
                {signatureUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => setSignatureUrl('')}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Weekly Periods</label>
                <input
                  type="number"
                  min={0}
                  value={weeklyPeriods}
                  onChange={(e) => setWeeklyPeriods(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Max Periods</label>
                <input
                  type="number"
                  min={1}
                  value={maxPeriods}
                  onChange={(e) => setMaxPeriods(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Base Salary</label>
                <input
                  type="number"
                  min={0}
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Allowances</label>
                <input
                  type="number"
                  min={0}
                  value={allowances}
                  onChange={(e) => setAllowances(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Performance Rating</label>
              <input
                value={performanceRating}
                onChange={(e) => setPerformanceRating(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setStaffDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingStaffId ? 'Save Changes' : 'Create Staff'}
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      {/* New Leave Request Slide-Over */}
      <SlideOver open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>New Leave Request</SlideOverTitle>
            <SlideOverDescription>Submit a staff leave application for review.</SlideOverDescription>
          </SlideOverHeader>
          <form onSubmit={handleCreateLeave} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Staff Member</label>
              {staff.length > 0 ? (
                <select
                  value={leaveStaffName}
                  onChange={(e) => setLeaveStaffName(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {staff.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name} ({m.department})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={leaveStaffName}
                  onChange={(e) => setLeaveStaffName(e.target.value)}
                  placeholder="Staff member name"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveRequest['type'])}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                <option value="Annual Leave">Annual Leave</option>
                <option value="Sick Leave">Sick Leave</option>
                <option value="Study Leave">Study Leave</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Dates</label>
              <input
                required
                value={leaveDates}
                onChange={(e) => setLeaveDates(e.target.value)}
                placeholder="e.g. May 12 - May 16, 2025"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setLeaveDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Submit Request
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      <ConfirmDialog {...confirmDialogProps} />
        </>
      )}

      {/* Assign Task Slide-Over */}
      <SlideOver open={taskDrawerOpen} onOpenChange={setTaskDrawerOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>Assign Task — {profileStaff?.name}</SlideOverTitle>
            <SlideOverDescription>
              Create an actionable task with due date and priority for this staff member.
            </SlideOverDescription>
          </SlideOverHeader>
          <form noValidate onSubmit={handleAssignTaskSubmit} className="space-y-3">
            <FormFeedbackBanner feedback={taskFeedback} />
            <div>
              <label className="mb-1 block text-xs font-medium">Task Title *</label>
              <input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g. Moderate Senior 2 Mathematics Marksheet"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Area / Module</label>
                <input
                  value={taskArea}
                  onChange={(e) => setTaskArea(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Priority</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as StaffAssignedTask['priority'])}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Due Date</label>
              <input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setTaskDrawerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                <Plus className="h-3.5 w-3.5" />
                Assign Task
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      <InstitutionalIdCardDrawer
        open={Boolean(idCardPerson)}
        onOpenChange={(open) => !open && setIdCardPerson(null)}
        person={idCardPerson}
        onNotice={onNotice}
      />
    </div>
  )
}
