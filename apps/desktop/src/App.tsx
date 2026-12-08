import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { LoginScreen, SetupWizardView } from '@/components/AuthScreens'
import { CreateAttendanceModal } from '@/components/CreateAttendanceModal'
import { DesktopChrome, type DesktopReminderItem } from '@/components/DesktopChrome'
import { EarlyChildhoodDashboardView } from '@/components/EarlyChildhoodDashboardView'
import { GlobalSchoolSetup } from '@/components/GlobalSchoolSetup'
import {
  SplashScreen,
  WelcomeScreen,
  WorkspaceWalkthrough,
} from '@/components/OnboardingFlow'
import {
  FloatingWindowFrame,
  MdiWindowFrame,
  MinimizedWindowsDock,
  type MdiWindowMode,
} from '@/components/MdiWindowFrame'
import { OverviewDashboard } from '@/components/OverviewDashboard'
import type { NavigationOptions } from '@/components/Topbar'
import { AcademicsModule } from '@/components/modules/AcademicsModule'
import { AdmissionsModule } from '@/components/modules/AdmissionsModule'
import { AiAssistantModule } from '@/components/modules/AiAssistantModule'
import { AttendanceModule } from '@/components/modules/AttendanceModule'
import { CommunicationModule } from '@/components/modules/CommunicationModule'
import { EarlyChildhoodModule } from '@/components/modules/EarlyChildhoodModule'
import { ExamsModule } from '@/components/modules/ExamsModule'
import { FeesModule } from '@/components/modules/FeesModule'
import { HealthSickbayModule } from '@/components/modules/HealthSickbayModule'
import { HigherEdModule } from '@/components/modules/HigherEdModule'
import { HomeworkModule } from '@/components/modules/HomeworkModule'
import { MyInstitutionModule } from '@/components/modules/MyInstitutionModule'
import { PlatformOpsModule, type PlatformTabId } from '@/components/modules/PlatformOpsModule'
import {
  RegistrationModule,
  type StudentRegistrationPayload,
} from '@/components/modules/RegistrationModule'
import { ReportsModule } from '@/components/modules/ReportsModule'
import {
  SETTINGS_SECTION_TITLES,
  SettingsModule,
  type SettingsTabId,
} from '@/components/modules/SettingsModule'
import { StaffHrModule } from '@/components/modules/StaffHrModule'
import {
  StudentsModule,
  type DirectStudentRegistrationPayload,
} from '@/components/modules/StudentsModule'
import { TimetableModule } from '@/components/modules/TimetableModule'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_ATTENDANCE_BY_YEAR,
  PERIOD_OPTIONS,
  SIDEBAR_ITEMS,
  type SidebarItemId,
} from '@/data/mockAttendance'
import {
  INITIAL_ACADEMIC_RECORDS,
  INITIAL_ACTIVITY_EVENTS,
  INITIAL_APPLICANTS,
  INITIAL_ENROLLMENTS,
  INITIAL_MARKS,
  INITIAL_PERMISSION_REQUESTS,
  INITIAL_STAFF,
  INITIAL_STUDENTS,
  INITIAL_STUDENT_BEHAVIOUR,
  INITIAL_SUBJECTS,
  type AcademicTermRecord,
  type Applicant,
  type EnrollmentRecord,
  type EnrollmentStatus,
  type ManagedStudent,
  type PermissionRequestItem,
  type StaffMember,
  type StudentActivityCategory,
  type StudentActivityEvent,
  type StudentBehaviourItem,
  type StudentMarkRow,
  type StudentStatus,
  type SubjectCourse,
} from '@/data/mockSchoolCore'
import {
  SCHOOL_MODULES,
  getDefaultEnabledModules,
  isEarlyChildhoodMode,
  isSidebarItemEnabled,
  type EnabledModulesMap,
  type ModuleId,
} from '@/data/moduleRegistry'
import {
  applyStagedStudentChanges,
  type StagedStudentChangesMap,
} from '@/lib/bulkEditEngine'
import { normalizeAdmissionStage } from '@/lib/admissionLetter'
import {
  applyAssignmentScoreToMarks,
  type GradebookSyncPayload,
} from '@/lib/gradebookSync'
import {
  evaluateEnrollmentEligibility,
  generateStudentId,
  rolloverEnrollmentsToPeriod,
  type CreateEnrollmentInput,
} from '@/lib/studentLifecycle'
import { empBridge, isTauriRuntime } from '@/services/empBridge'
import type { AuthSession, BootstrapStatus, EntitlementSnapshot } from '@/services/ipc'
import type { AttendanceByYear, AttendanceCode, MonthName } from '@/types/attendance'

interface FloatingWindowItem {
  id: string
  kind: 'settings-section' | 'module'
  title: string
  settingsSection?: SettingsTabId
  moduleNav?: SidebarItemId
  x: number
  y: number
  width: number
  height: number
  zIndex: number
  minimized: boolean
  maximized: boolean
}

export function App() {
  const { school, terms, updateSchool, setLockedEdition } = useSchoolConfig()
  const enabledModules = school.enabledModules

  const [bootStatus, setBootStatus] = useState<BootstrapStatus | null>(null)
  const [session, setSession] = useState<AuthSession | null>(null)
  const [authReady, setAuthReady] = useState<boolean>(!isTauriRuntime())
  const [entitlements, setEntitlements] = useState<EntitlementSnapshot | null>(null)

  const [activeNav, setActiveNav] = useState<SidebarItemId>('dashboard')
  const [openWindows, setOpenWindows] = useState<SidebarItemId[]>(['dashboard'])
  const [minimizedWindows, setMinimizedWindows] = useState<SidebarItemId[]>([])
  const [windowMode, setWindowMode] = useState<MdiWindowMode>('maximized')
  const [showOpenWindowsBar, setShowOpenWindowsBar] = useState(true)
  const [splashVisible, setSplashVisible] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('emp_splash_seen_v1')
    } catch {
      return true
    }
  })
  const [replayPendingWelcome, setReplayPendingWelcome] = useState(false)
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const [walkthroughOpen, setWalkthroughOpen] = useState(false)
  const [launchWalkthroughAfterSetup, setLaunchWalkthroughAfterSetup] = useState(false)
  const [isFirstRunSetup, setIsFirstRunSetup] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('emp_global_setup_completed_v1')
    } catch {
      return false
    }
  })
  const [globalSetupOpen, setGlobalSetupOpen] = useState(false)
  const [floatingWindows, setFloatingWindows] = useState<FloatingWindowItem[]>([])
  const [focusedFloatingId, setFocusedFloatingId] = useState<string | null>(null)
  const zCounterRef = useRef(30)
  const [selectedPeriodLabel, setSelectedPeriodLabel] = useState<string>(
    PERIOD_OPTIONS[0]?.label ?? 'April 2025'
  )
  const [attendanceByYear, setAttendanceByYear] = useState<AttendanceByYear>(
    INITIAL_ATTENDANCE_BY_YEAR
  )
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string>('')

  // Deep-link states for cross-module and topbar navigation
  const [selectedStudentId, setSelectedStudentId] = useState<string>(INITIAL_STUDENTS[0]?.id ?? '2150')
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null)
  const [openRecordSignal, setOpenRecordSignal] = useState<number>(0)
  const [commTab, setCommTab] = useState<'notices' | 'broadcast' | 'inquiries'>('broadcast')
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('branding')
  const [platformTab, setPlatformTab] = useState<PlatformTabId>('licensing')
  const [gradingSubject, setGradingSubject] = useState<string>('ALL')

  // Shared Core School Operations State (persisted locally across reloads)
  const [applicants, setApplicants] = useState<Applicant[]>(() => {
    try {
      const raw = localStorage.getItem('emp_admissions_v1')
      return raw ? (JSON.parse(raw) as Applicant[]) : INITIAL_APPLICANTS
    } catch {
      return INITIAL_APPLICANTS
    }
  })
  const [students, setStudents] = useState<ManagedStudent[]>(() => {
    try {
      const raw = localStorage.getItem('emp_students_v1')
      return raw ? (JSON.parse(raw) as ManagedStudent[]) : INITIAL_STUDENTS
    } catch {
      return INITIAL_STUDENTS
    }
  })
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>(() => {
    try {
      const raw = localStorage.getItem('emp_enrollments_v1')
      return raw ? (JSON.parse(raw) as EnrollmentRecord[]) : INITIAL_ENROLLMENTS
    } catch {
      return INITIAL_ENROLLMENTS
    }
  })
  const [academicRecords, setAcademicRecords] = useState<AcademicTermRecord[]>(() => {
    try {
      const raw = localStorage.getItem('emp_academic_records_v1')
      return raw ? (JSON.parse(raw) as AcademicTermRecord[]) : INITIAL_ACADEMIC_RECORDS
    } catch {
      return INITIAL_ACADEMIC_RECORDS
    }
  })
  const [courses, setCourses] = useState<SubjectCourse[]>(() => {
    try {
      const raw = localStorage.getItem('emp_courses_v1')
      return raw ? (JSON.parse(raw) as SubjectCourse[]) : INITIAL_SUBJECTS
    } catch {
      return INITIAL_SUBJECTS
    }
  })
  const [behaviourRecords, setBehaviourRecords] = useState<StudentBehaviourItem[]>(() => {
    try {
      const raw = localStorage.getItem('emp_behaviour_v1')
      return raw ? (JSON.parse(raw) as StudentBehaviourItem[]) : INITIAL_STUDENT_BEHAVIOUR
    } catch {
      return INITIAL_STUDENT_BEHAVIOUR
    }
  })
  const [activityLog, setActivityLog] = useState<StudentActivityEvent[]>(() => {
    try {
      const raw = localStorage.getItem('emp_activity_v1')
      return raw ? (JSON.parse(raw) as StudentActivityEvent[]) : INITIAL_ACTIVITY_EVENTS
    } catch {
      return INITIAL_ACTIVITY_EVENTS
    }
  })
  const [marks, setMarks] = useState<StudentMarkRow[]>(() => {
    try {
      const raw = localStorage.getItem('emp_marks_v1')
      return raw ? (JSON.parse(raw) as StudentMarkRow[]) : INITIAL_MARKS
    } catch {
      return INITIAL_MARKS
    }
  })
  const marksRef = useRef<StudentMarkRow[]>(marks)
  marksRef.current = marks

  useEffect(() => {
    try {
      localStorage.setItem('emp_admissions_v1', JSON.stringify(applicants))
    } catch {
      // ignore storage quota errors
    }
  }, [applicants])

  useEffect(() => {
    try {
      localStorage.setItem('emp_students_v1', JSON.stringify(students))
    } catch {
      // ignore storage quota errors
    }
  }, [students])

  useEffect(() => {
    try {
      localStorage.setItem('emp_enrollments_v1', JSON.stringify(enrollments))
    } catch {
      // ignore storage quota errors
    }
  }, [enrollments])

  useEffect(() => {
    try {
      localStorage.setItem('emp_academic_records_v1', JSON.stringify(academicRecords))
    } catch {
      // ignore storage quota errors
    }
  }, [academicRecords])

  useEffect(() => {
    try {
      localStorage.setItem('emp_courses_v1', JSON.stringify(courses))
    } catch {
      // ignore storage quota errors
    }
  }, [courses])

  useEffect(() => {
    try {
      localStorage.setItem('emp_behaviour_v1', JSON.stringify(behaviourRecords))
    } catch {
      // ignore storage quota errors
    }
  }, [behaviourRecords])

  useEffect(() => {
    try {
      localStorage.setItem('emp_activity_v1', JSON.stringify(activityLog))
    } catch {
      // ignore storage quota errors
    }
  }, [activityLog])

  useEffect(() => {
    try {
      localStorage.setItem('emp_marks_v1', JSON.stringify(marks))
    } catch {
      // ignore storage quota errors
    }
  }, [marks])

  const logStudentActivity = (
    studentId: string,
    category: StudentActivityCategory,
    action: string,
    detail: string,
    actor = school.adminName
  ) => {
    const now = new Date()
    const timestamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`
    setActivityLog((prev) => [
      {
        id: `ACT-${Date.now().toString().slice(-5)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        studentId,
        timestamp,
        actor,
        category,
        action,
        detail,
      },
      ...prev,
    ])
  }

  const handleAddAcademicRecord = (record: AcademicTermRecord) => {
    setAcademicRecords((prev) => [record, ...prev])
    setStudents((prev) =>
      prev.map((s) =>
        s.id === record.studentId
          ? {
              ...s,
              gpa: record.gpa.toFixed(2),
            }
          : s
      )
    )
    logStudentActivity(
      record.studentId,
      'academic',
      `Assessment Recorded (${record.period})`,
      `${record.classLevel} · Avg ${record.averageScore}% · Outcome: ${record.promotionDecision ?? 'Recorded'}`
    )
  }

  const handleAddBehaviourNote = (item: StudentBehaviourItem) => {
    setBehaviourRecords((prev) => [item, ...prev])
    logStudentActivity(
      item.studentId,
      'conduct',
      `${item.category} (${item.points} pts)`,
      item.note,
      item.recordedBy
    )
  }

  const handlePromoteStudent = (studentId: string, nextClass: string, nextStream?: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? nextClass === 'Graduated'
            ? { ...s, status: 'Graduated' }
            : { ...s, classLevel: nextClass, ...(nextStream ? { stream: nextStream } : {}) }
          : s
      )
    )
    logStudentActivity(
      studentId,
      'promotion',
      nextClass === 'Graduated' ? 'Graduated' : `Progressed to ${nextClass}`,
      nextStream ? `Assigned to ${nextClass} · ${nextStream}` : `Updated class level to ${nextClass}`
    )
  }

  const handleBulkUpdateStudents = (staged: StagedStudentChangesMap): number => {
    const { updated, diffs } = applyStagedStudentChanges(students, staged)
    if (diffs.length === 0) return 0
    setStudents(updated)
    for (const d of diffs) {
      const onlyStatus = d.changes.length === 1 && d.changes[0]?.field === 'status'
      logStudentActivity(
        d.studentId,
        onlyStatus ? 'status' : 'registration',
        diffs.length > 1 ? 'Bulk Edit Applied' : 'Inline Record Edit',
        d.changes.map((c) => `${c.label}: ${c.from} → ${c.to}`).join(' · ')
      )
    }
    return diffs.length
  }
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF)
  const [permissions, setPermissions] = useState<PermissionRequestItem[]>(
    INITIAL_PERMISSION_REQUESTS
  )

  const activeStudentsCount = students.filter((s) => s.status === 'Active').length

  const refreshEngineState = useCallback(async () => {
    try {
      const [status, sess, ent] = await Promise.all([
        empBridge.getBootstrapStatus(),
        empBridge.getSession(),
        empBridge.getLicenceStatus(activeStudentsCount),
      ])
      setBootStatus(status)
      setSession(sess)
      setEntitlements(ent)
      if (status.bundled_edition) {
        setLockedEdition(status.bundled_edition)
      }
    } finally {
      setAuthReady(true)
    }
  }, [activeStudentsCount, setLockedEdition])

  useEffect(() => {
    void refreshEngineState()
  }, [refreshEngineState])

  useEffect(() => {
    if (!isSidebarItemEnabled(activeNav, enabledModules, school.editionScope, school.activeLevelFilter)) {
      setActiveNav('dashboard')
    }
    setOpenWindows((prev) => {
      const next = prev.filter((id) =>
        isSidebarItemEnabled(id, enabledModules, school.editionScope, school.activeLevelFilter)
      )
      return next.length > 0 ? next : ['dashboard']
    })
    setMinimizedWindows((prev) =>
      prev.filter((id) =>
        isSidebarItemEnabled(id, enabledModules, school.editionScope, school.activeLevelFilter)
      )
    )
  }, [activeNav, enabledModules, school.editionScope, school.activeLevelFilter])

  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key.toLowerCase() === 'k') {
        e.preventDefault()
        window.dispatchEvent(new Event('emp:focus-search'))
      }
    }
    window.addEventListener('keydown', handleShortcuts)
    return () => window.removeEventListener('keydown', handleShortcuts)
  }, [])

  const activePeriod =
    PERIOD_OPTIONS.find((p) => p.label === selectedPeriodLabel) ?? PERIOD_OPTIONS[0]!

  const noticeTimerRef = useRef<number | null>(null)

  const showNotice = (msg: string) => {
    setStatusMessage(msg)
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current)
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusMessage('')
      noticeTimerRef.current = null
    }, 4500)
  }

  const markGlobalSetupDone = () => {
    try {
      localStorage.setItem('emp_global_setup_completed_v1', '1')
    } catch {
      // ignore storage restrictions
    }
    setIsFirstRunSetup(false)
    setGlobalSetupOpen(false)
  }

  const handleSplashComplete = () => {
    try {
      sessionStorage.setItem('emp_splash_seen_v1', '1')
    } catch {
      // ignore storage restrictions
    }
    setSplashVisible(false)
    let welcomeSeen = false
    try {
      welcomeSeen = Boolean(localStorage.getItem('emp_welcome_seen_v1'))
    } catch {
      welcomeSeen = false
    }
    if (replayPendingWelcome || !welcomeSeen) {
      setReplayPendingWelcome(false)
      setWelcomeOpen(true)
    }
  }

  const markWelcomeSeen = () => {
    try {
      localStorage.setItem('emp_welcome_seen_v1', '1')
    } catch {
      // ignore storage restrictions
    }
    setWelcomeOpen(false)
  }

  const handleStartGlobalSetupFromWelcome = () => {
    markWelcomeSeen()
    setLaunchWalkthroughAfterSetup(true)
    setGlobalSetupOpen(true)
  }

  const handleStartWalkthroughFromWelcome = () => {
    markWelcomeSeen()
    markGlobalSetupDone()
    setWalkthroughOpen(true)
  }

  const handleSkipWelcome = () => {
    markWelcomeSeen()
    markGlobalSetupDone()
  }

  const handleRolloverTerm = (targetPeriod: string) => {
    const consistentSubjects =
      school.editionScope === 'primary' ||
      school.editionScope === 'early_childhood' ||
      school.activeLevelFilter === 'primary' ||
      school.activeLevelFilter === 'early_childhood'

    const res = rolloverEnrollmentsToPeriod({
      students,
      courses,
      existingEnrollments: enrollments,
      targetPeriod,
      policy: school.enrollmentPolicy,
      consistentSubjects,
    })

    setEnrollments(res.updatedEnrollments)
    updateSchool({ currentSession: targetPeriod })
    showNotice(
      `Enrolled ${res.enrolledCount} active ${terms.learnerPlural.toLowerCase()} into ${targetPeriod}${
        res.skippedUnavailable > 0 ? ` (${res.skippedUnavailable} skipped: unavailable)` : ''
      }${res.alreadyEnrolledCount > 0 ? ` · ${res.alreadyEnrolledCount} already enrolled` : ''}.`
    )
  }

  const focusFloatingWindow = (id: string) => {
    zCounterRef.current += 1
    const nextZ = zCounterRef.current
    setFloatingWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex: nextZ } : w))
    )
    setFocusedFloatingId(id)
  }

  const moveFloatingWindow = (id: string, x: number, y: number) => {
    setFloatingWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)))
  }

  const minimizeFloatingWindow = (id: string) => {
    setFloatingWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, minimized: true } : w))
    )
    setFocusedFloatingId((prev) => (prev === id ? null : prev))
  }

  const toggleMaximizeFloatingWindow = (id: string) => {
    zCounterRef.current += 1
    const nextZ = zCounterRef.current
    setFloatingWindows((prev) =>
      prev.map((w) =>
        w.id === id ? { ...w, maximized: !w.maximized, zIndex: nextZ } : w
      )
    )
    setFocusedFloatingId(id)
  }

  const closeFloatingWindow = (id: string) => {
    setFloatingWindows((prev) => prev.filter((w) => w.id !== id))
    setFocusedFloatingId((prev) => (prev === id ? null : prev))
  }

  const closeAllFloatingWindows = () => {
    setFloatingWindows([])
    setFocusedFloatingId(null)
  }

  const openFloatingSettingsWindow = (section: SettingsTabId) => {
    const id = `settings:${section}`
    zCounterRef.current += 1
    const nextZ = zCounterRef.current
    setFloatingWindows((prev) => {
      const existing = prev.find((w) => w.id === id)
      if (existing) {
        return prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex: nextZ } : w))
      }
      const offset = prev.length % 6
      const width = section === 'ai' || section === 'security' ? 780 : 840
      const height = section === 'ai' || section === 'security' ? 540 : 580
      return [
        ...prev,
        {
          id,
          kind: 'settings-section',
          title: SETTINGS_SECTION_TITLES[section],
          settingsSection: section,
          x: 72 + offset * 28,
          y: 36 + offset * 28,
          width,
          height,
          zIndex: nextZ,
          minimized: false,
          maximized: false,
        },
      ]
    })
    setFocusedFloatingId(id)
  }

  const openFloatingModuleWindow = (navId: SidebarItemId) => {
    const id = `module:${navId}`
    zCounterRef.current += 1
    const nextZ = zCounterRef.current
    setFloatingWindows((prev) => {
      const existing = prev.find((w) => w.id === id)
      if (existing) {
        return prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex: nextZ } : w))
      }
      const offset = prev.length % 6
      return [
        ...prev,
        {
          id,
          kind: 'module',
          title: getWindowLabel(navId),
          moduleNav: navId,
          x: 56 + offset * 28,
          y: 28 + offset * 28,
          width: 960,
          height: 620,
          zIndex: nextZ,
          minimized: false,
          maximized: false,
        },
      ]
    })
    setFocusedFloatingId(id)
  }

  const navigateTo = (navId: SidebarItemId, options?: NavigationOptions) => {
    if (navId === 'website-setting' && options?.settingsTab) {
      openFloatingSettingsWindow(options.settingsTab)
      return
    }
    if (options?.studentId) {
      setSelectedStudentId(options.studentId)
      if (navId === 'students') {
        setOpenRecordSignal((n) => n + 1)
      }
    }
    if (options?.applicantId) {
      setSelectedApplicantId(options.applicantId)
    }
    if (options?.commTab) setCommTab(options.commTab)
    if (options?.settingsTab) setSettingsTab(options.settingsTab)
    if (options?.platformTab) setPlatformTab(options.platformTab)
    if (options?.gradingSubject) setGradingSubject(options.gradingSubject)
    setFocusedFloatingId(null)
    setMinimizedWindows((prev) => prev.filter((id) => id !== navId))
    setOpenWindows((prev) => {
      if (prev.includes(navId)) return prev
      const next = [...prev, navId]
      return next.length > 8 ? ['dashboard', ...next.slice(-7)] : next
    })
    setActiveNav(navId)
  }

  const handleCloseWindow = (windowId: SidebarItemId) => {
    if (windowId === 'dashboard') return
    const nextOpen = openWindows.filter((id) => id !== windowId)
    const nextMin = minimizedWindows.filter((id) => id !== windowId)
    const nextVisible = nextOpen.filter((id) => !nextMin.includes(id))
    setOpenWindows(nextOpen.length > 0 ? nextOpen : ['dashboard'])
    setMinimizedWindows(nextMin)
    if (nextVisible.length < 2 && windowMode === 'tile-vertical') {
      setWindowMode('maximized')
    }
    if (activeNav === windowId) {
      const idx = openWindows.indexOf(windowId)
      const fallback = nextVisible[Math.max(0, Math.min(idx - 1, nextVisible.length - 1))] ?? nextOpen[0] ?? 'dashboard'
      setActiveNav(fallback)
    }
  }

  const handleCloseOtherWindows = () => {
    setOpenWindows(['dashboard'])
    setMinimizedWindows([])
    setWindowMode('maximized')
    setActiveNav('dashboard')
  }

  const handleMinimizeWindow = (windowId: SidebarItemId) => {
    const nextMin = minimizedWindows.includes(windowId)
      ? minimizedWindows
      : [...minimizedWindows, windowId]
    const remainingVisible = openWindows.filter((id) => !nextMin.includes(id))
    setMinimizedWindows(nextMin)
    if (remainingVisible.length < 2 && windowMode === 'tile-vertical') {
      setWindowMode('maximized')
    }
    if (activeNav === windowId && remainingVisible.length > 0) {
      setActiveNav(remainingVisible[remainingVisible.length - 1]!)
    }
  }

  const handleRestoreWindow = (windowId: SidebarItemId) => {
    setMinimizedWindows((prev) => prev.filter((id) => id !== windowId))
    setActiveNav(windowId)
  }

  const handleRestoreAllMinimized = () => {
    setMinimizedWindows([])
  }

  const persistModules = (next: EnabledModulesMap) => {
    updateSchool({ enabledModules: next })
    if (!isSidebarItemEnabled(activeNav, next, school.editionScope, school.activeLevelFilter)) {
      setActiveNav('dashboard')
    }
  }

  const handleToggleModule = (id: ModuleId) => {
    const mod = SCHOOL_MODULES.find((m) => m.id === id)
    const nextVal = !enabledModules[id]
    persistModules({ ...enabledModules, [id]: nextVal })
    if (mod) {
      showNotice(`${mod.name} ${nextVal ? 'enabled' : 'disabled'} for ${school.schoolName}.`)
    }
  }

  const handleApplyPreset = (preset: 'all' | 'core' | 'reset') => {
    if (preset === 'all' || preset === 'reset') {
      persistModules(getDefaultEnabledModules())
      showNotice(`All school modules enabled for ${school.schoolName}.`)
      return
    }
    const coreOnly = Object.fromEntries(
      SCHOOL_MODULES.map((m) => [m.id, m.category === 'Core Academic'])
    ) as EnabledModulesMap
    persistModules(coreOnly)
    showNotice(`Switched ${school.schoolName} to Core Academic modules only.`)
  }

  const handleSaveEntry = ({
    year,
    month,
    day,
    code,
  }: {
    year: number
    month: MonthName
    day: number
    code: AttendanceCode
  }) => {
    setAttendanceByYear((prev) => {
      const yearMatrix = prev[year] ?? INITIAL_ATTENDANCE_BY_YEAR[2025]!
      return {
        ...prev,
        [year]: {
          ...yearMatrix,
          [month]: {
            ...yearMatrix[month],
            [day]: code,
          },
        },
      }
    })
    showNotice(`Updated ${month} ${day}, ${year} to ${code}.`)
  }

  const buildNewStudentInternalId = () => {
    const existingIds = new Set(students.map((s) => s.id))
    let candidate = 2156 + students.length
    while (existingIds.has(String(candidate))) {
      candidate += 1
    }
    return String(candidate)
  }

  const createEnrollmentRecord = (
    payload: CreateEnrollmentInput,
    overrideStatus?: EnrollmentStatus
  ): EnrollmentRecord => {
    const status: EnrollmentStatus =
      overrideStatus ??
      (school.enrollmentPolicy.mode === 'self_service_approval'
        ? 'Pending Approval'
        : 'Enrolled')
    return {
      id: `ENR-${Date.now().toString().slice(-5)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      studentId: payload.studentId,
      academicYear: payload.academicYear,
      period: payload.period,
      classLevel: payload.classLevel,
      stream: payload.stream,
      department: payload.department,
      enrollmentType:
        payload.enrollmentType || school.enrollmentPolicy.enrollmentTypes[0] || 'Day',
      enrolledCourses: payload.enrolledCourses,
      status,
      enrolledDate: new Date().toISOString().slice(0, 10),
      policyCadence: school.enrollmentPolicy.cadence,
      overrideUsed: Boolean(payload.overrideReason),
      overrideReason: payload.overrideReason,
      notes: payload.notes,
    }
  }

  const handleCreateEnrollment = (payload: CreateEnrollmentInput) => {
    const record = createEnrollmentRecord(payload)
    setEnrollments((prev) => [record, ...prev])
    const studentName = students.find((s) => s.id === payload.studentId)?.name ?? payload.studentId
    logStudentActivity(
      payload.studentId,
      'enrollment',
      `${record.status} for ${payload.period}`,
      `${payload.classLevel} · ${payload.stream} · ${record.enrollmentType}${
        payload.enrolledCourses?.length ? ` · ${payload.enrolledCourses.length} course(s)` : ''
      }${payload.overrideReason ? ` · Override: ${payload.overrideReason}` : ''}`
    )
    showNotice(
      `Enrollment ${record.status.toLowerCase()} for ${studentName} (${payload.period}).`
    )
  }

  const handleUpdateEnrollmentStatus = (enrollmentId: string, status: EnrollmentStatus) => {
    const target = enrollments.find((e) => e.id === enrollmentId)
    setEnrollments((prev) =>
      prev.map((e) => (e.id === enrollmentId ? { ...e, status } : e))
    )
    if (target) {
      logStudentActivity(
        target.studentId,
        'enrollment',
        `Period Status -> ${status}`,
        `${target.period} (${target.classLevel})`
      )
    }
  }

  const handleSaveStudentCourseEnrollment = (
    studentId: string,
    courseCodes: string[],
    enrollmentType: string,
    overrideReason?: string
  ) => {
    const stu = students.find((s) => s.id === studentId)
    if (!stu) return
    const activeExisting = enrollments.find(
      (e) =>
        e.studentId === studentId &&
        e.period === school.currentSession &&
        (e.status === 'Enrolled' || e.status === 'Pending Approval')
    )
    if (activeExisting) {
      setEnrollments((prev) =>
        prev.map((e) =>
          e.id === activeExisting.id
            ? {
                ...e,
                enrolledCourses: courseCodes,
                enrollmentType: enrollmentType || e.enrollmentType,
                ...(overrideReason ? { overrideUsed: true, overrideReason } : {}),
              }
            : e
        )
      )
      logStudentActivity(
        studentId,
        'enrollment',
        `Updated ${terms.unitPlural} (${courseCodes.length})`,
        `${school.currentSession} · ${courseCodes.join(', ') || 'No units'}`
      )
    } else {
      const record = createEnrollmentRecord({
        studentId,
        period: school.currentSession,
        classLevel: stu.classLevel,
        stream: stu.stream,
        department: stu.department,
        enrollmentType,
        enrolledCourses: courseCodes,
        overrideReason,
        notes: 'Enrolled via Grading Subject Enrollment',
      })
      setEnrollments((prev) => [record, ...prev])
      logStudentActivity(
        studentId,
        'enrollment',
        `${record.status} for ${school.currentSession}`,
        `${stu.classLevel} · ${courseCodes.length} ${terms.unitPlural.toLowerCase()}`
      )
    }
  }

  const handleSyncAssignmentScoreToGradebook = (payload: GradebookSyncPayload) => {
    const res = applyAssignmentScoreToMarks(
      marksRef.current,
      payload,
      school.assessmentSchema
    )
    if (res.status !== 'locked') {
      marksRef.current = res.nextMarks
      setMarks(res.nextMarks)
    }
    return {
      status: res.status,
      scaledScore: res.scaledScore,
      componentLabel: res.componentLabel,
      maxMarks: res.maxMarks,
    }
  }

  const handleBulkEnroll = (
    studentIds: string[],
    period: string,
    enrollmentType: string,
    overrideReason?: string
  ): number => {
    const created: EnrollmentRecord[] = []
    for (const sid of studentIds) {
      const stu = students.find((s) => s.id === sid)
      if (!stu) continue
      const elig = evaluateEnrollmentEligibility(
        stu,
        period,
        enrollments,
        school.enrollmentPolicy
      )
      if (!elig.eligible && !(elig.canOverride && overrideReason)) {
        continue
      }
      created.push(
        createEnrollmentRecord({
          studentId: stu.id,
          period,
          classLevel: stu.classLevel,
          stream: stu.stream,
          department: stu.department,
          enrollmentType,
          overrideReason: !elig.eligible ? overrideReason : undefined,
        })
      )
    }
    if (created.length > 0) {
      setEnrollments((prev) => [...created, ...prev])
    }
    return created.length
  }

  const handleRegisterApplicant = (
    applicant: Applicant,
    reg: StudentRegistrationPayload
  ): { studentId: string; studentNumber: string } => {
    const studentId = buildNewStudentInternalId()
    const studentNumber =
      reg.customStudentNumber?.trim() ||
      generateStudentId(
        school.studentIdPolicy,
        {
          schoolShortCode: school.shortCode,
          admissionDate: reg.admissionDate,
          classLevel: reg.classLevel,
          department: reg.department,
          gender: applicant.gender,
          period: reg.enrollmentPeriod ?? school.currentSession,
        },
        students
      )
    setApplicants((prev) =>
      prev.map((a) =>
        a.id === applicant.id
          ? { ...a, status: 'Registered', studentNumber, studentId }
          : a
      )
    )
    setStudents((prev) => [
      {
        id: studentId,
        studentNumber,
        admissionLetterRef: applicant.admissionLetterRef,
        name: applicant.name,
        gender: applicant.gender,
        dateOfBirth: reg.dateOfBirth,
        department: reg.department,
        classLevel: reg.classLevel,
        stream: reg.stream,
        status: 'Active',
        guardianName: applicant.guardianName,
        guardianRelation: reg.guardianRelation,
        guardianPhone: reg.guardianPhone,
        email: reg.email || `${applicant.name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@school.edu`,
        address: reg.address,
        bloodGroup: reg.bloodGroup,
        allergies: reg.allergies,
        emergencyContactName: reg.emergencyContactName,
        emergencyContactPhone: reg.emergencyContactPhone,
        admissionDate: reg.admissionDate,
        gpa: 'N/A',
        feeBalance: 1450,
        customFields: { ...(applicant.customFields ?? {}), ...(reg.customFields ?? {}) },
      },
      ...prev,
    ])
    if (reg.enrollImmediately || school.enrollmentPolicy.mode === 'auto_on_registration') {
      const initialEnrollment = createEnrollmentRecord({
        studentId,
        period: reg.enrollmentPeriod || school.currentSession,
        classLevel: reg.classLevel,
        stream: reg.stream,
        department: reg.department,
        enrollmentType: reg.enrollmentType || school.enrollmentPolicy.enrollmentTypes[0] || 'Day',
        notes: 'Enrolled during registration',
      })
      setEnrollments((prev) => [initialEnrollment, ...prev])
    }
    logStudentActivity(
      studentId,
      'registration',
      'Registered from Admissions',
      `ID ${studentNumber} · ${reg.classLevel} (${reg.stream})${
        applicant.admissionLetterRef ? ` · Letter ${applicant.admissionLetterRef}` : ''
      }`
    )
    setSelectedStudentId(studentId)
    setOpenRecordSignal((n) => n + 1)
    setActiveNav('students')
    return { studentId, studentNumber }
  }

  const handleDirectRegisterStudent = (
    reg: DirectStudentRegistrationPayload
  ): { studentId: string; studentNumber: string } => {
    const studentId = buildNewStudentInternalId()
    const studentNumber =
      reg.customStudentNumber?.trim() ||
      generateStudentId(
        school.studentIdPolicy,
        {
          schoolShortCode: school.shortCode,
          admissionDate: reg.admissionDate,
          classLevel: reg.classLevel,
          department: reg.department,
          gender: reg.gender,
          period: reg.enrollmentPeriod ?? school.currentSession,
        },
        students
      )
    setStudents((prev) => [
      {
        id: studentId,
        studentNumber,
        name: reg.name,
        gender: reg.gender,
        dateOfBirth: reg.dateOfBirth,
        department: reg.department,
        classLevel: reg.classLevel,
        stream: reg.stream,
        status: 'Active',
        guardianName: reg.guardianName,
        guardianRelation: reg.guardianRelation,
        guardianPhone: reg.guardianPhone,
        email: reg.email || `${reg.name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@school.edu`,
        address: reg.address,
        bloodGroup: reg.bloodGroup,
        allergies: reg.allergies,
        emergencyContactName: reg.emergencyContactName,
        emergencyContactPhone: reg.emergencyContactPhone,
        admissionDate: reg.admissionDate,
        gpa: 'N/A',
        feeBalance: 0,
        customFields: reg.customFields,
      },
      ...prev,
    ])
    if (reg.enrollImmediately || school.enrollmentPolicy.mode === 'auto_on_registration') {
      const initialEnrollment = createEnrollmentRecord({
        studentId,
        period: reg.enrollmentPeriod || school.currentSession,
        classLevel: reg.classLevel,
        stream: reg.stream,
        department: reg.department,
        enrollmentType: reg.enrollmentType || school.enrollmentPolicy.enrollmentTypes[0] || 'Day',
        enrolledCourses: reg.enrolledCourses,
        notes: 'Enrolled during direct registration',
      })
      setEnrollments((prev) => [initialEnrollment, ...prev])
    }
    logStudentActivity(
      studentId,
      'registration',
      'Direct Student Registration',
      `ID ${studentNumber} · ${reg.classLevel} (${reg.stream})`
    )
    setSelectedStudentId(studentId)
    setOpenRecordSignal((n) => n + 1)
    return { studentId, studentNumber }
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] text-xs text-[var(--color-muted)]">
        Starting local school engine and verifying integrity...
      </div>
    )
  }

  if (bootStatus && !bootStatus.setup_completed) {
    return (
      <SetupWizardView
        status={bootStatus}
        onComplete={() => {
          void refreshEngineState()
        }}
      />
    )
  }

  if (!session && (isTauriRuntime() || bootStatus !== null)) {
    return (
      <LoginScreen
        status={bootStatus}
        onSignedIn={(nextSess) => {
          setSession(nextSess)
          setActiveNav('dashboard')
        }}
      />
    )
  }

  const renderViewForNav = (navId: SidebarItemId) => {
    switch (navId) {
      case 'my-institution':
        return (
          <MyInstitutionModule
            activeStudentCount={activeStudentsCount}
            capacityLimit={entitlements?.student_capacity_limit ?? 1000}
            capacityStatus={entitlements?.capacity_status ?? 'ok'}
            staffCount={staff.length}
            enabledModules={enabledModules}
            onNavigate={navigateTo}
            onNavigateHome={() => setActiveNav('dashboard')}
          />
        )

      case 'website-setting':
        return (
          <SettingsModule
            initialTab={settingsTab}
            onToggleModule={handleToggleModule}
            onApplyPreset={handleApplyPreset}
            onNotice={showNotice}
          />
        )

      case 'admission':
        return (
          <AdmissionsModule
            applicants={applicants}
            enrollments={enrollments}
            capacityStatus={entitlements?.capacity_status ?? 'ok'}
            canCreateStudent={entitlements?.can_create_student ?? true}
            capacitySummary={
              entitlements
                ? `${entitlements.active_student_count}/${entitlements.student_capacity_limit}`
                : undefined
            }
            onOpenLicensing={() => navigateTo('platform-ops', { platformTab: 'licensing' })}
            onOpenPolicySettings={() => navigateTo('website-setting', { settingsTab: 'academic' })}
            onOpenRegistration={(applicantId) =>
              navigateTo('registration', applicantId ? { applicantId } : undefined)
            }
            onNavigateHome={() => setActiveNav('dashboard')}
            onAddApplicant={(app) => setApplicants((prev) => [app, ...prev])}
            onUpdateApplicant={(id, updater) =>
              setApplicants((prev) => prev.map((a) => (a.id === id ? updater(a) : a)))
            }
            onDeleteApplicant={(id) =>
              setApplicants((prev) => prev.filter((a) => a.id !== id))
            }
            onViewStudent={(id) => navigateTo('students', { studentId: id })}
            onNotice={showNotice}
          />
        )

      case 'registration':
        return (
          <RegistrationModule
            applicants={applicants}
            students={students}
            enrollments={enrollments}
            selectedApplicantId={selectedApplicantId}
            capacityStatus={entitlements?.capacity_status ?? 'ok'}
            canCreateStudent={entitlements?.can_create_student ?? true}
            capacitySummary={
              entitlements
                ? `${entitlements.active_student_count}/${entitlements.student_capacity_limit}`
                : undefined
            }
            onClearSelectedApplicant={() => setSelectedApplicantId(null)}
            onOpenLicensing={() => navigateTo('platform-ops', { platformTab: 'licensing' })}
            onOpenPolicySettings={() => navigateTo('website-setting', { settingsTab: 'academic' })}
            onOpenAdmissions={() => setActiveNav('admission')}
            onNavigateHome={() => setActiveNav('dashboard')}
            onRegisterApplicant={handleRegisterApplicant}
            onDirectRegisterStudent={handleDirectRegisterStudent}
            onEnrollStudent={handleCreateEnrollment}
            onViewStudent={(id) => navigateTo('students', { studentId: id })}
            onNotice={showNotice}
          />
        )

      case 'students':
        return (
          <StudentsModule
            students={students}
            courses={courses}
            academicRecords={academicRecords}
            enrollments={enrollments}
            behaviourRecords={behaviourRecords}
            activityLog={activityLog}
            selectedStudentId={selectedStudentId}
            openRecordSignal={openRecordSignal}
            onSelectStudentId={setSelectedStudentId}
            onUpdateStatus={(id: string, status: StudentStatus) => {
              setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)))
              logStudentActivity(id, 'status', `Status Changed -> ${status}`, `Updated master registration status to ${status}`)
            }}
            onUpdateStudentCustomField={(id, fieldId, value) =>
              setStudents((prev) =>
                prev.map((s) =>
                  s.id === id
                    ? { ...s, customFields: { ...(s.customFields ?? {}), [fieldId]: value } }
                    : s
                )
              )
            }
            onDirectRegisterStudent={handleDirectRegisterStudent}
            onEnrollStudent={handleCreateEnrollment}
            onUpdateEnrollmentStatus={handleUpdateEnrollmentStatus}
            onBulkEnroll={handleBulkEnroll}
            onAddAcademicRecord={handleAddAcademicRecord}
            onAddBehaviourNote={handleAddBehaviourNote}
            onPromoteStudent={handlePromoteStudent}
            onBulkUpdateStudents={handleBulkUpdateStudents}
            onDeleteStudent={(id) => {
              setStudents((prev) => prev.filter((s) => s.id !== id))
              setEnrollments((prev) => prev.filter((e) => e.studentId !== id))
              setAcademicRecords((prev) => prev.filter((r) => r.studentId !== id))
              setBehaviourRecords((prev) => prev.filter((b) => b.studentId !== id))
              setActivityLog((prev) => prev.filter((a) => a.studentId !== id))
              if (selectedStudentId === id) {
                setSelectedStudentId(students.find((s) => s.id !== id)?.id ?? '')
              }
            }}
            onOpenPolicySettings={() => navigateTo('website-setting', { settingsTab: 'academic' })}
            onOpenAttendance={() => setActiveNav('attendance')}
            onOpenFees={() => setActiveNav('fees-collection')}
            onOpenHealth={() => setActiveNav('health-sickbay')}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'ec-pickup':
        return (
          <EarlyChildhoodModule
            page="pickup"
            students={students}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'ec-milestones':
        return (
          <EarlyChildhoodModule
            page="milestones"
            students={students}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'ec-care':
        return (
          <EarlyChildhoodModule
            page="care"
            students={students}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'ec-allergies':
        return (
          <EarlyChildhoodModule
            page="allergies"
            students={students}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'academics':
        return (
          <AcademicsModule
            students={students}
            courses={courses}
            onAddCourse={(course) => setCourses((prev) => [course, ...prev])}
            onUpdateCourse={(code, updater) =>
              setCourses((prev) => prev.map((c) => (c.code === code ? updater(c) : c)))
            }
            onDeleteCourse={(code) => setCourses((prev) => prev.filter((c) => c.code !== code))}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'higher-ed':
        return <HigherEdModule students={students} onNotice={showNotice} />

      case 'timetable':
        return <TimetableModule onNotice={showNotice} />

      case 'homework':
        return (
          <HomeworkModule
            students={students}
            courses={courses}
            onSyncScoreToGradebook={handleSyncAssignmentScoreToGradebook}
            onOpenGrading={(subject) => navigateTo('exam', { gradingSubject: subject || 'ALL' })}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'exam':
        return (
          <ExamsModule
            students={students}
            courses={courses}
            enrollments={enrollments}
            academicRecords={academicRecords}
            marks={marks}
            onChangeMarks={setMarks}
            initialSubject={gradingSubject}
            onSaveStudentCourseEnrollment={handleSaveStudentCourseEnrollment}
            onRolloverTerm={handleRolloverTerm}
            onPromoteStudent={(id, nextClass) => handlePromoteStudent(id, nextClass)}
            onOpenGradeSettings={() => navigateTo('website-setting', { settingsTab: 'academic' })}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'attendance':
        return (
          <AttendanceModule
            students={students}
            staff={staff}
            permissions={permissions}
            attendanceByYear={attendanceByYear}
            selectedPeriodLabel={selectedPeriodLabel}
            onPeriodChange={setSelectedPeriodLabel}
            onOpenCreateModal={() => setCreateModalOpen(true)}
            onUpdatePermission={(id, status) => {
              setPermissions((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)))
              showNotice(`Permission ${id} marked ${status}.`)
            }}
            onNotifyParent={(id, studentName) => {
              setPermissions((prev) =>
                prev.map((p) => (p.id === id ? { ...p, parentNotified: true } : p))
              )
              showNotice(`Sent absenteeism alert to ${studentName}'s parent via SMS & WhatsApp.`)
            }}
            onNavigateHome={() => setActiveNav('dashboard')}
            onOpenReports={() => setActiveNav('reports')}
            onNotice={showNotice}
          />
        )

      case 'health-sickbay':
        return (
          <HealthSickbayModule
            students={students}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'messaging':
        return (
          <CommunicationModule
            initialTab={commTab}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'fees-collection':
        return <FeesModule onNavigateHome={() => setActiveNav('dashboard')} onNotice={showNotice} />

      case 'staff-hr':
        return (
          <StaffHrModule
            staff={staff}
            onAddStaff={(member) => setStaff((prev) => [...prev, member])}
            onUpdateStaff={(id, updater) =>
              setStaff((prev) => prev.map((m) => (m.id === id ? updater(m) : m)))
            }
            onDeleteStaff={(id) => setStaff((prev) => prev.filter((m) => m.id !== id))}
            onNavigateHome={() => setActiveNav('dashboard')}
            onNotice={showNotice}
          />
        )

      case 'reports':
        return <ReportsModule onNavigateHome={() => setActiveNav('dashboard')} onNotice={showNotice} />

      case 'ai-assistant':
        return (
          <AiAssistantModule
            students={students}
            onOpenSettings={() => navigateTo('website-setting', { settingsTab: 'ai' })}
            onNotice={showNotice}
          />
        )

      case 'platform-ops':
        return (
          <PlatformOpsModule
            initialTab={platformTab}
            activeStudentCount={activeStudentsCount}
            onCapacityChanged={() => void refreshEngineState()}
            onNotice={showNotice}
          />
        )

      case 'dashboard':
      default:
        if (isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)) {
          return (
            <EarlyChildhoodDashboardView
              students={students}
              activeStudentCount={activeStudentsCount}
              capacityLimit={entitlements?.student_capacity_limit ?? 1000}
              onNavigate={navigateTo}
              onNotice={showNotice}
            />
          )
        }
        return (
          <OverviewDashboard
            onNavigateAttendance={() => setActiveNav('attendance')}
            onNavigate={navigateTo}
            students={students}
            applicants={applicants}
            enrollments={enrollments}
            academicRecords={academicRecords}
            activityLog={activityLog}
            staffCount={staff.length}
            activeStudentCount={activeStudentsCount}
            capacityLimit={entitlements?.student_capacity_limit ?? 1000}
            onNotice={showNotice}
          />
        )
    }
  }

  const desktopReminders: DesktopReminderItem[] = [
    {
      id: 'pending-admissions',
      label: 'Pending admission reviews',
      count: applicants.filter((a) => normalizeAdmissionStage(a.status) === 'Pending').length,
      targetNav: 'admission',
      tone: 'amber',
    },
    {
      id: 'admitted-queue',
      label: 'Admitted awaiting registration',
      count: applicants.filter((a) => normalizeAdmissionStage(a.status) === 'Admitted').length,
      targetNav: 'registration',
      tone: 'blue',
    },
    {
      id: 'pending-passes',
      label: 'Attendance permissions to review',
      count: permissions.filter((p) => p.status === 'Pending').length,
      targetNav: 'attendance',
      tone: 'emerald',
    },
    {
      id: 'fee-balances',
      label: 'Active fee balances outstanding',
      count: students.filter((s) => s.feeBalance > 0).length,
      targetNav: 'fees-collection',
      tone: 'rose',
    },
  ]

  const desktopCapacity = {
    activeStudents: activeStudentsCount,
    capacityLimit: entitlements?.student_capacity_limit ?? 1000,
    capacityStatus: entitlements?.capacity_status ?? ('ok' as const),
  }

  const ecMode = isEarlyChildhoodMode(school.editionScope, school.activeLevelFilter)

  const getWindowLabel = (id: SidebarItemId): string => {
    if (id === 'dashboard') return ecMode ? 'Early Childhood Home' : 'Home Dashboard'
    if (id === 'my-institution') return 'My Institution'
    if (id === 'registration') return `${terms.learnerSingular} Registration`
    if (id === 'students') return terms.learnerPlural
    if (id === 'academics') return terms.cohortPlural
    if (id === 'staff-hr') return `${terms.instructorPlural} & HR`
    return SIDEBAR_ITEMS.find((item) => item.id === id)?.label ?? id
  }

  const visibleWindows = openWindows.filter((id) => !minimizedWindows.includes(id))
  const allMinimized = visibleWindows.length === 0
  const canTileSplit = visibleWindows.length >= 2

  const handleSetWindowMode = (mode: MdiWindowMode) => {
    if (allMinimized) {
      handleRestoreWindow(openWindows[0] ?? 'dashboard')
    }
    if (mode === 'tile-vertical' && visibleWindows.length < 2) {
      setWindowMode('restored')
      return
    }
    setWindowMode(mode)
  }

  const primaryTileId = visibleWindows.includes(activeNav)
    ? activeNav
    : visibleWindows[0] ?? 'dashboard'
  const secondaryTileId =
    visibleWindows.filter((id) => id !== primaryTileId).slice(-1)[0] ?? null

  const minimizedDockItems = [
    ...minimizedWindows.map((id) => ({
      id,
      label: getWindowLabel(id),
      canClose: id !== 'dashboard',
    })),
    ...floatingWindows
      .filter((w) => w.minimized)
      .map((w) => ({
        id: w.id,
        label: w.title,
        canClose: true,
      })),
  ]

  const handleRestoreFromDock = (id: string) => {
    if (floatingWindows.some((w) => w.id === id)) {
      focusFloatingWindow(id)
    } else {
      handleRestoreWindow(id as SidebarItemId)
    }
  }

  const handleCloseFromDock = (id: string) => {
    if (floatingWindows.some((w) => w.id === id)) {
      closeFloatingWindow(id)
    } else {
      handleCloseWindow(id as SidebarItemId)
    }
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--color-surface)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <DesktopChrome
        activeNav={activeNav}
        openWindows={openWindows}
        minimizedWindows={minimizedWindows}
        windowMode={windowMode}
        enabledModules={enabledModules}
        students={students}
        reminders={desktopReminders}
        capacity={desktopCapacity}
        floatingWindows={floatingWindows.map((w) => ({
          id: w.id,
          title: w.title,
          minimized: w.minimized,
          isActive: focusedFloatingId === w.id,
        }))}
        showOpenWindowsBar={showOpenWindowsBar}
        canTileSplit={canTileSplit}
        allMinimized={allMinimized}
        onNavigate={navigateTo}
        onSetWindowMode={handleSetWindowMode}
        onMinimizeWindow={handleMinimizeWindow}
        onRestoreAllMinimized={() => {
          handleRestoreAllMinimized()
          setFloatingWindows((prev) => prev.map((w) => ({ ...w, minimized: false })))
        }}
        onCloseWindow={handleCloseWindow}
        onCloseOtherWindows={handleCloseOtherWindows}
        onOpenFloatingModuleWindow={openFloatingModuleWindow}
        onFocusFloatingWindow={focusFloatingWindow}
        onCloseFloatingWindow={closeFloatingWindow}
        onCloseAllFloatingWindows={closeAllFloatingWindows}
        onOpenGlobalSetup={() => setGlobalSetupOpen(true)}
        onReplayWelcome={() => {
          setReplayPendingWelcome(true)
          setSplashVisible(true)
        }}
        onStartWalkthrough={() => setWalkthroughOpen(true)}
        onToggleOpenWindowsBar={() => setShowOpenWindowsBar((prev) => !prev)}
        onFocusSearch={() => window.dispatchEvent(new Event('emp:focus-search'))}
        onLogout={() => {
          void empBridge.logout().then(() => setSession(null))
        }}
        onNotice={showNotice}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {allMinimized ? (
            <main
              id="main-content"
              className="flex min-w-0 flex-1 items-center justify-center bg-[#D8E0EA] p-6"
            >
              <div className="max-w-sm rounded-[var(--radius-lg)] border border-slate-300 bg-[var(--color-surface)] p-6 text-center shadow-md">
                <p className="text-sm font-semibold text-[var(--color-ink)]">
                  All windows are minimized
                </p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  Restore any window from the dock below or return to your dashboard.
                </p>
                <button
                  type="button"
                  onClick={() => handleRestoreWindow(openWindows[0] ?? 'dashboard')}
                  className="mt-4 inline-flex h-8 items-center justify-center rounded-[var(--radius-md)] bg-[#1B365D] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#132944]"
                >
                  Restore {getWindowLabel(openWindows[0] ?? 'dashboard')}
                </button>
              </div>
            </main>
          ) : windowMode === 'maximized' ? (
            <main
              id="main-content"
              className="@container min-w-0 flex-1 overflow-y-auto overflow-x-hidden"
            >
              <div className="mx-auto w-full min-w-0 max-w-[1440px] p-3 @sm:p-4 @2xl:p-6">
                {renderViewForNav(activeNav)}
              </div>
            </main>
          ) : windowMode === 'restored' ? (
            <main
              id="main-content"
              className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#D8E0EA] p-3 sm:p-4"
            >
              <MdiWindowFrame
                title={getWindowLabel(activeNav)}
                isActive
                canClose={activeNav !== 'dashboard'}
                isMaximized={false}
                onFocus={() => setActiveNav(activeNav)}
                onMinimize={() => handleMinimizeWindow(activeNav)}
                onToggleMaximize={() => handleSetWindowMode('maximized')}
                onClose={() => handleCloseWindow(activeNav)}
              >
                {renderViewForNav(activeNav)}
              </MdiWindowFrame>
            </main>
          ) : (
            <main
              id="main-content"
              className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#D8E0EA] p-3"
            >
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto lg:grid-cols-2 lg:overflow-hidden">
                <MdiWindowFrame
                  title={getWindowLabel(primaryTileId)}
                  isActive={activeNav === primaryTileId}
                  canClose={primaryTileId !== 'dashboard'}
                  isMaximized={false}
                  onFocus={() => setActiveNav(primaryTileId)}
                  onMinimize={() => handleMinimizeWindow(primaryTileId)}
                  onToggleMaximize={() => {
                    setActiveNav(primaryTileId)
                    handleSetWindowMode('maximized')
                  }}
                  onClose={() => handleCloseWindow(primaryTileId)}
                >
                  {renderViewForNav(primaryTileId)}
                </MdiWindowFrame>

                {secondaryTileId && (
                  <MdiWindowFrame
                    title={getWindowLabel(secondaryTileId)}
                    isActive={activeNav === secondaryTileId}
                    canClose={secondaryTileId !== 'dashboard'}
                    isMaximized={false}
                    onFocus={() => setActiveNav(secondaryTileId)}
                    onMinimize={() => handleMinimizeWindow(secondaryTileId)}
                    onToggleMaximize={() => {
                      setActiveNav(secondaryTileId)
                      handleSetWindowMode('maximized')
                    }}
                    onClose={() => handleCloseWindow(secondaryTileId)}
                  >
                    {renderViewForNav(secondaryTileId)}
                  </MdiWindowFrame>
                )}
              </div>
            </main>
          )}

          {floatingWindows.some((w) => !w.minimized) && (
            <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
              {floatingWindows
                .filter((w) => !w.minimized)
                .map((win) => (
                  <FloatingWindowFrame
                    key={win.id}
                    title={win.title}
                    x={win.x}
                    y={win.y}
                    width={win.width}
                    height={win.height}
                    zIndex={win.zIndex}
                    isActive={focusedFloatingId === win.id}
                    isMaximized={win.maximized}
                    onFocus={() => focusFloatingWindow(win.id)}
                    onMove={(nx, ny) => moveFloatingWindow(win.id, nx, ny)}
                    onMinimize={() => minimizeFloatingWindow(win.id)}
                    onToggleMaximize={() => toggleMaximizeFloatingWindow(win.id)}
                    onClose={() => closeFloatingWindow(win.id)}
                  >
                    {win.kind === 'settings-section' && win.settingsSection ? (
                      <SettingsModule
                        singleSection={win.settingsSection}
                        onToggleModule={handleToggleModule}
                        onApplyPreset={handleApplyPreset}
                        onNotice={showNotice}
                      />
                    ) : win.moduleNav ? (
                      renderViewForNav(win.moduleNav)
                    ) : null}
                  </FloatingWindowFrame>
                ))}
            </div>
          )}

          <MinimizedWindowsDock
            windows={minimizedDockItems}
            onRestore={handleRestoreFromDock}
            onClose={handleCloseFromDock}
          />
        </div>
      </div>

      <CreateAttendanceModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        defaultYear={activePeriod.year}
        defaultMonth={activePeriod.month}
        onSave={handleSaveEntry}
      />

      <GlobalSchoolSetup
        open={globalSetupOpen}
        isFirstRun={isFirstRunSetup}
        onClose={() => {
          setLaunchWalkthroughAfterSetup(false)
          markGlobalSetupDone()
        }}
        onComplete={(summary) => {
          const shouldWalk = launchWalkthroughAfterSetup
          setLaunchWalkthroughAfterSetup(false)
          markGlobalSetupDone()
          showNotice(summary)
          if (shouldWalk) {
            setWalkthroughOpen(true)
          }
        }}
      />

      {splashVisible && <SplashScreen onComplete={handleSplashComplete} />}

      {welcomeOpen && !splashVisible && (
        <WelcomeScreen
          onStartGlobalSetup={handleStartGlobalSetupFromWelcome}
          onStartWalkthrough={handleStartWalkthroughFromWelcome}
          onSkipToWorkspace={handleSkipWelcome}
        />
      )}

      <WorkspaceWalkthrough
        open={walkthroughOpen}
        onNavigate={(navId) => navigateTo(navId)}
        onFinish={() => {
          setWalkthroughOpen(false)
          navigateTo('dashboard')
          showNotice('Walkthrough complete — welcome to EduManage Pro!')
        }}
        onClose={() => setWalkthroughOpen(false)}
      />

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[#0F2744] px-3.5 py-2.5 text-xs text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-snug">{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-white/70 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

export default App
