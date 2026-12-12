import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { LoginScreen, SetupWizardView } from '@/components/AuthScreens'
import { CreateAttendanceModal } from '@/components/CreateAttendanceModal'
import { ActivityBar } from '@/components/workbench/ActivityBar'
import { StatusBar } from '@/components/workbench/StatusBar'
import { TopCommandBar } from '@/components/workbench/TopCommandBar'
import {
  AboutDialog,
  QuickFindDialog,
  ShortcutsDialog,
} from '@/components/workbench/WorkbenchDialogs'
import { WorkbenchSidebar } from '@/components/workbench/WorkbenchSidebar'
import { WorkspaceTabsBar } from '@/components/workbench/WorkspaceTabsBar'
import {
  getDomainForNav,
  type DesktopReminderItem,
  type WorkbenchDomainId,
} from '@/components/workbench/workbenchConfig'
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
import { WelcomePageView } from '@/components/WelcomePageView'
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
import { cn } from '@/lib/utils'
import { canAccessNav, getRoleDisplayLabel } from '@/lib/rbac'
import type { AuthSession, BootstrapStatus, EntitlementSnapshot } from '@/services/ipc'
import { MONTHS, type AttendanceByYear, type AttendanceCode, type MonthName } from '@/types/attendance'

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
  const { school, terms, updateSchool, applyBlueprint, setLockedEdition } = useSchoolConfig()
  const enabledModules = school.enabledModules

  const [bootStatus, setBootStatus] = useState<BootstrapStatus | null>(null)
  const [session, setSession] = useState<AuthSession | null>(null)
  const [authReady, setAuthReady] = useState<boolean>(!isTauriRuntime())
  const [entitlements, setEntitlements] = useState<EntitlementSnapshot | null>(null)

  const [activeNav, setActiveNav] = useState<SidebarItemId>('dashboard')
  const [activeDomain, setActiveDomain] = useState<WorkbenchDomainId>('overview')
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('emp_workbench_sidebar_open_v1')
      return saved === null ? true : saved === '1'
    } catch {
      return true
    }
  })
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [quickFindOpen, setQuickFindOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [navHistoryState, setNavHistoryState] = useState<{
    entries: { nav: SidebarItemId; options?: NavigationOptions }[]
    index: number
  }>({
    entries: [{ nav: 'dashboard' }],
    index: 0,
  })
  const isHistoryStepRef = useRef(false)
  const [openWindows, setOpenWindows] = useState<SidebarItemId[]>(['dashboard', 'welcome'])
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
  const [attendanceByYear, setAttendanceByYear] = useState<AttendanceByYear>(() => {
    try {
      const raw = localStorage.getItem('emp_attendance_v1')
      if (raw) return JSON.parse(raw) as AttendanceByYear
    } catch {
      // fallback
    }
    return isTauriRuntime() ? {} : INITIAL_ATTENDANCE_BY_YEAR
  })
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [statusTone, setStatusTone] = useState<'success' | 'info' | 'warning' | 'error'>('success')
  const [statusNoticeMeta, setStatusNoticeMeta] = useState<{
    destination?: string
    actionLabel?: string
    onAction?: () => void
  } | null>(null)
  const { confirm, confirmDialogProps } = useConfirmDialog()

  // Deep-link states for cross-module and topbar navigation
  const [selectedStudentId, setSelectedStudentId] = useState<string>(() =>
    isTauriRuntime() ? '' : (INITIAL_STUDENTS[0]?.id ?? '2150')
  )
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null)
  const [openRecordSignal, setOpenRecordSignal] = useState<number>(0)
  const [commTab, setCommTab] = useState<'notices' | 'broadcast' | 'inquiries'>('broadcast')
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('branding')
  const [platformTab, setPlatformTab] = useState<PlatformTabId>('licensing')
  const [gradingSubject, setGradingSubject] = useState<string>('ALL')

  // Shared Core School Operations State (persisted locally across reloads; clean in Tauri runtime)
  const [applicants, setApplicants] = useState<Applicant[]>(() => {
    try {
      const raw = localStorage.getItem('emp_admissions_v1')
      if (raw) return JSON.parse(raw) as Applicant[]
    } catch {
      // fallback
    }
    return isTauriRuntime() ? [] : INITIAL_APPLICANTS
  })
  const [students, setStudents] = useState<ManagedStudent[]>(() => {
    try {
      const raw = localStorage.getItem('emp_students_v1')
      if (raw) return JSON.parse(raw) as ManagedStudent[]
    } catch {
      // fallback
    }
    return isTauriRuntime() ? [] : INITIAL_STUDENTS
  })
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>(() => {
    try {
      const raw = localStorage.getItem('emp_enrollments_v1')
      if (raw) return JSON.parse(raw) as EnrollmentRecord[]
    } catch {
      // fallback
    }
    return isTauriRuntime() ? [] : INITIAL_ENROLLMENTS
  })
  const [academicRecords, setAcademicRecords] = useState<AcademicTermRecord[]>(() => {
    try {
      const raw = localStorage.getItem('emp_academic_records_v1')
      if (raw) return JSON.parse(raw) as AcademicTermRecord[]
    } catch {
      // fallback
    }
    return isTauriRuntime() ? [] : INITIAL_ACADEMIC_RECORDS
  })
  const [courses, setCourses] = useState<SubjectCourse[]>(() => {
    try {
      const raw = localStorage.getItem('emp_courses_v1')
      if (raw) return JSON.parse(raw) as SubjectCourse[]
    } catch {
      // fallback
    }
    return INITIAL_SUBJECTS
  })
  const [behaviourRecords, setBehaviourRecords] = useState<StudentBehaviourItem[]>(() => {
    try {
      const raw = localStorage.getItem('emp_behaviour_v1')
      if (raw) return JSON.parse(raw) as StudentBehaviourItem[]
    } catch {
      // fallback
    }
    return isTauriRuntime() ? [] : INITIAL_STUDENT_BEHAVIOUR
  })
  const [activityLog, setActivityLog] = useState<StudentActivityEvent[]>(() => {
    try {
      const raw = localStorage.getItem('emp_activity_v1')
      if (raw) return JSON.parse(raw) as StudentActivityEvent[]
    } catch {
      // fallback
    }
    return isTauriRuntime() ? [] : INITIAL_ACTIVITY_EVENTS
  })
  const [marks, setMarks] = useState<StudentMarkRow[]>(() => {
    try {
      const raw = localStorage.getItem('emp_marks_v1')
      if (raw) return JSON.parse(raw) as StudentMarkRow[]
    } catch {
      // fallback
    }
    return isTauriRuntime() ? [] : INITIAL_MARKS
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
      void empBridge
        .transitionStudent({
          student_id: studentId,
          event_type: nextClass === 'Graduated' ? 'graduate' : 'promote',
          target_class_id: nextClass === 'Graduated' ? null : nextClass,
          target_academic_year_id: null,
          reason: `Transitioned to ${nextClass}${nextStream ? ` (${nextStream})` : ''}`,
          effective_date: new Date().toISOString().slice(0, 10),
        })
        .catch(() => {})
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
  const [staff, setStaff] = useState<StaffMember[]>(() => (isTauriRuntime() ? [] : INITIAL_STAFF))
  const [permissions, setPermissions] = useState<PermissionRequestItem[]>(() =>
    isTauriRuntime() ? [] : INITIAL_PERMISSION_REQUESTS
  )

  const activeStudentsCount = students.filter((s) => s.status === 'Active').length
  const activeStudentsCountRef = useRef(activeStudentsCount)
  activeStudentsCountRef.current = activeStudentsCount

  const refreshEngineState = useCallback(async () => {
    try {
      const [status, sess] = await Promise.all([
        empBridge.getBootstrapStatus(),
        empBridge.getSession(),
      ])
      setBootStatus(status)
      setSession(sess)
      if (sess) {
        const ent = await empBridge.getLicenceStatus(activeStudentsCountRef.current).catch(() => null)
        if (ent) setEntitlements(ent)
      }
      if (status.bundled_edition) {
        setLockedEdition(status.bundled_edition)
      }
      if (
        isTauriRuntime() &&
        status.institution?.name &&
        (school.schoolName === 'EduManage Pro' || school.schoolName === 'LMSTICK Model Academy')
      ) {
        updateSchool({
          schoolName: status.institution.name,
          shortCode: status.institution.name
            .split(/\s+/)
            .map((w) => w[0]?.toUpperCase() ?? '')
            .join('')
            .slice(0, 3) || 'EMP',
        })
      }
      if (isTauriRuntime() && sess) {
        const [dbStudents, dbAdmissions, dbStaff] = await Promise.all([
          empBridge.listStudents().catch(() => []),
          empBridge.listAdmissions().catch(() => []),
          empBridge.listStaff().catch(() => []),
        ])
        setStudents((prev) => {
          const byId = new Map(prev.map((s) => [s.id, s]))
          const byNo = new Map(prev.map((s) => [s.studentNumber, s]))
          const dbMapped: ManagedStudent[] = dbStudents.map((sv) => {
            const existing = byId.get(sv.id) ?? byNo.get(sv.admission_no)
            return {
              id: sv.id,
              studentNumber: sv.admission_no,
              name: `${sv.first_name} ${sv.last_name}`.trim(),
              gender: (sv.gender === 'Female' ? 'Female' : 'Male') as 'Male' | 'Female',
              dateOfBirth: sv.date_of_birth ?? existing?.dateOfBirth ?? '',
              department: existing?.department ?? 'General',
              classLevel: sv.class_id ?? existing?.classLevel ?? school.classLevels[0] ?? 'Senior 1',
              stream: existing?.stream ?? 'A',
              status: sv.status.charAt(0).toUpperCase() + sv.status.slice(1),
              guardianName: existing?.guardianName ?? 'Parent / Guardian',
              guardianRelation: existing?.guardianRelation ?? 'Guardian',
              guardianPhone: existing?.guardianPhone ?? '',
              email: existing?.email ?? '',
              address: existing?.address ?? '',
              bloodGroup: existing?.bloodGroup ?? 'O+',
              allergies: existing?.allergies ?? 'None',
              emergencyContactName: existing?.emergencyContactName ?? '',
              emergencyContactPhone: existing?.emergencyContactPhone ?? '',
              admissionDate: sv.admission_date,
              gpa: existing?.gpa ?? 'N/A',
              feeBalance: existing?.feeBalance ?? 0,
              photoUrl: existing?.photoUrl,
              customFields: existing?.customFields,
            }
          })
          const seenNos = new Set(dbStudents.map((sv) => sv.admission_no))
          const pendingLocal = prev.filter((s) => !seenNos.has(s.studentNumber))
          return [...pendingLocal, ...dbMapped]
        })
        setApplicants((prev) => {
          const byId = new Map(prev.map((a) => [a.id, a]))
          return dbAdmissions.map((av) => {
            const existing = byId.get(av.id)
            return {
              id: av.id,
              name: `${av.first_name} ${av.last_name}`.trim(),
              gender: existing?.gender ?? 'Male',
              dateOfBirth: existing?.dateOfBirth ?? '',
              applyingFor: existing?.applyingFor ?? school.classLevels[0] ?? 'Senior 1',
              guardianName: existing?.guardianName ?? 'Parent / Guardian',
              guardianPhone: existing?.guardianPhone ?? '',
              email: existing?.email ?? '',
              appliedDate: existing?.appliedDate ?? new Date().toISOString().slice(0, 10),
              status: av.status === 'enrolled' ? 'Registered' : av.status.charAt(0).toUpperCase() + av.status.slice(1),
              documents: existing?.documents ?? {
                birthCertificate: true,
                previousTranscript: true,
                immunizationRecord: false,
                passportPhoto: true,
              },
              studentId: av.admitted_student_id ?? existing?.studentId,
              notes: existing?.notes,
            }
          })
        })
        setStaff((prev) => {
          const byId = new Map(prev.map((m) => [m.id, m]))
          return dbStaff.map((st) => {
            const existing = byId.get(st.id)
            return {
              id: st.id,
              employeeNo: st.staff_no,
              name: st.full_name,
              role: st.role_category,
              department: existing?.department ?? 'Academics',
              email: st.email ?? existing?.email ?? '',
              phone: st.phone ?? existing?.phone ?? '',
              status: st.status === 'on_leave' ? 'On Leave' : 'Active',
              weeklyPeriods: existing?.weeklyPeriods ?? 16,
              maxPeriods: existing?.maxPeriods ?? 24,
              baseSalary: existing?.baseSalary ?? 1800000,
              allowances: existing?.allowances ?? 250000,
              performanceRating: existing?.performanceRating ?? 'Exceeds Expectations',
              photoUrl: existing?.photoUrl,
              signatureUrl: existing?.signatureUrl,
            }
          })
        })
      }
    } finally {
      setAuthReady(true)
    }
  }, [setLockedEdition])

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
    try {
      localStorage.setItem('emp_workbench_sidebar_open_v1', sidebarOpen ? '1' : '0')
    } catch {
      // ignore storage quota errors
    }
  }, [sidebarOpen])

  useEffect(() => {
    setActiveDomain(getDomainForNav(activeNav))
    if (isHistoryStepRef.current) {
      isHistoryStepRef.current = false
      return
    }
    setNavHistoryState((prev) => {
      const sliced = prev.entries.slice(0, prev.index + 1)
      if (sliced[sliced.length - 1]?.nav === activeNav) return prev
      const nextEntries = [...sliced, { nav: activeNav }].slice(-30)
      return { entries: nextEntries, index: nextEntries.length - 1 }
    })
  }, [activeNav])

  const goBackRef = useRef<() => void>(() => {})
  const goForwardRef = useRef<() => void>(() => {})

  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault()
          goBackRef.current()
          return
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault()
          goForwardRef.current()
          return
        }
      }
      if (!(e.ctrlKey || e.metaKey)) return
      const key = e.key.toLowerCase()
      if (key === 'k') {
        e.preventDefault()
        window.dispatchEvent(new Event('emp:focus-search'))
      } else if (key === 'b') {
        e.preventDefault()
        setSidebarOpen((prev) => !prev)
      }
    }
    const handleFocusSearch = () => {
      setQuickFindOpen(true)
    }
    window.addEventListener('keydown', handleShortcuts)
    window.addEventListener('emp:focus-search', handleFocusSearch)
    return () => {
      window.removeEventListener('keydown', handleShortcuts)
      window.removeEventListener('emp:focus-search', handleFocusSearch)
    }
  }, [])

  const activePeriod =
    PERIOD_OPTIONS.find((p) => p.label === selectedPeriodLabel) ?? PERIOD_OPTIONS[0]!

  const noticeTimerRef = useRef<number | null>(null)

  const inferNoticeDestination = (
    msg: string
  ): { destination?: string; actionLabel?: string; onAction?: () => void } | null => {
    const lower = msg.toLowerCase()
    if (lower.includes('gradebook') || lower.includes('marksheet') || lower.includes('locked mark')) {
      return {
        destination: 'Saved to Exams & Marks · Local DB',
        actionLabel: 'Open Marksheet',
        onAction: () => setActiveNav('exam'),
      }
    }
    if (lower.includes('voided') || lower.includes('audit')) {
      return {
        destination: 'Recorded in Audit Log · Immutable Ledger',
        actionLabel: 'View Audit Log',
        onAction: () => navigateTo('platform-ops', { platformTab: 'calendar-audit' }),
      }
    }
    if (lower.includes('invoice') || lower.includes('payment') || lower.includes('expense') || lower.includes('reconciled') || lower.includes('fee structure')) {
      return {
        destination: 'Saved to Fees & Finance Ledger',
        actionLabel: 'Open Finance',
        onAction: () => setActiveNav('fees-collection'),
      }
    }
    if (lower.includes('backup') || lower.includes('export') || lower.includes('archive')) {
      return {
        destination: 'Saved to SchoolData / Downloads',
        actionLabel: 'Open Backups',
        onAction: () => navigateTo('platform-ops', { platformTab: 'backups' }),
      }
    }
    if (lower.includes('enrolled') || lower.includes('registered') || lower.includes('promoted')) {
      return {
        destination: 'Updated in Students & Enrollment',
        actionLabel: 'Open Students',
        onAction: () => setActiveNav('students'),
      }
    }
    if (lower.includes('attendance') || /updated .+ \d{4} to [plah]/i.test(msg)) {
      return {
        destination: 'Saved to Attendance Matrix · Local DB',
        actionLabel: 'View Attendance',
        onAction: () => setActiveNav('attendance'),
      }
    }
    return null
  }

  const inferNoticeTone = (msg: string): 'success' | 'info' | 'warning' | 'error' => {
    const lower = msg.toLowerCase()
    if (
      lower.includes('error') ||
      lower.includes('failed') ||
      lower.includes('blocked') ||
      lower.includes('cannot') ||
      lower.includes('unable') ||
      lower.includes('invalid')
    ) {
      return 'error'
    }
    if (
      lower.includes('warning') ||
      lower.includes('alert') ||
      lower.includes('disabled') ||
      lower.includes('pending') ||
      lower.includes('caution') ||
      lower.includes('limit') ||
      lower.includes('missing')
    ) {
      return 'warning'
    }
    if (
      lower.includes('switched') ||
      lower.includes('opened') ||
      lower.includes('restored') ||
      lower.includes('copied') ||
      lower.includes('showing') ||
      lower.includes('theme')
    ) {
      return 'info'
    }
    return 'success'
  }

  const showNotice = (
    msg: string,
    options?: {
      tone?: 'success' | 'info' | 'warning' | 'error'
      destination?: string
      actionLabel?: string
      onAction?: () => void
    }
  ) => {
    setStatusMessage(msg)
    setStatusTone(options?.tone ?? inferNoticeTone(msg))
    setStatusNoticeMeta(options ?? inferNoticeDestination(msg))
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current)
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusMessage('')
      setStatusNoticeMeta(null)
      noticeTimerRef.current = null
    }, 6500)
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
    if (!canAccessNav(navId, session)) {
      showNotice(
        `Access restricted for role "${getRoleDisplayLabel(session?.roles ?? [])}". This section requires higher privileges.`
      )
      return
    }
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
      showNotice(`All school modules enabled for ${school.schoolName}.`, { tone: 'success' })
      return
    }
    const hasNonCoreEnabled = SCHOOL_MODULES.some(
      (m) => m.category !== 'Core Academic' && enabledModules[m.id]
    )
    const applyCore = () => {
      const coreOnly = Object.fromEntries(
        SCHOOL_MODULES.map((m) => [m.id, m.category === 'Core Academic'])
      ) as EnabledModulesMap
      persistModules(coreOnly)
      showNotice(`Switched ${school.schoolName} to Core Academic modules only.`, {
        tone: 'warning',
      })
    }
    if (hasNonCoreEnabled) {
      confirm({
        title: 'Switch to Core Academic only?',
        description:
          'This will hide Operations, Finance & HR, and Insights modules until you re-enable them in Settings.',
        tone: 'warning',
        confirmLabel: 'Yes, Switch to Core',
        onConfirm: applyCore,
      })
      return
    }
    applyCore()
  }

  useEffect(() => {
    try {
      localStorage.setItem('emp_attendance_v1', JSON.stringify(attendanceByYear))
    } catch {
      // ignore
    }
  }, [attendanceByYear])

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
    const monthIdx = Math.max(1, MONTHS.indexOf(month) + 1)
    const attendanceDate = `${year}-${String(monthIdx).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    const statusMap: Record<AttendanceCode, string> = {
      P: 'present',
      L: 'late',
      A: 'absent',
      H: 'excused',
    }
    const targetStudentId = selectedStudentId || students[0]?.id
    if (targetStudentId) {
      void empBridge
        .markAttendanceBatch({
          attendance_date: attendanceDate,
          session_code: 'morning',
          class_id: null,
          marks: [
            {
              student_id: targetStudentId,
              status: statusMap[code] ?? 'present',
              absence_reason: code === 'A' ? 'Marked absent' : null,
            },
          ],
        })
        .catch((err) => showNotice(err instanceof Error ? err.message : String(err)))
    }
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
      void empBridge
        .listAssessments()
        .then(async (existing) => {
          const name = `${payload.subject} Term Assessment`
          const found = existing.find((a) => a.name === name)
          const asm =
            found ??
            (await empBridge.createAssessment({
              edition: school.editionScope,
              class_id: null,
              subject_id: null,
              name,
              assessment_type: 'summative',
              max_score_x100: 10000,
              weight_percent_x100: 10000,
            }))
          const updatedRow = res.nextMarks.find(
            (m) => m.studentId === payload.studentId && m.subject === payload.subject
          )
          const totalScore = updatedRow
            ? Object.values(updatedRow.scores ?? {}).reduce((sum, v) => sum + (Number(v) || 0), 0)
            : res.scaledScore
          return empBridge.saveAssessmentResults(asm.id, [
            {
              student_id: payload.studentId,
              raw_score_x100: Math.round(totalScore * 100),
              is_absent: false,
              teacher_remark: updatedRow?.remark || null,
            },
          ])
        })
        .catch(() => {})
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
    const [firstName, ...restNames] = applicant.name.trim().split(/\s+/)
    void empBridge
      .createStudent({
        admission_no: studentNumber,
        first_name: firstName || applicant.name,
        last_name: restNames.join(' ') || '-',
        other_names: null,
        date_of_birth: reg.dateOfBirth || null,
        gender: applicant.gender,
        edition: school.editionScope,
        class_id: null,
        admission_date: reg.admissionDate,
        medical_notes: reg.allergies || null,
        special_needs_notes: null,
      })
      .then((created) => {
        if (applicant.guardianName && reg.guardianPhone) {
          return empBridge.createAndLinkGuardian({
            student_id: created.id,
            full_name: applicant.guardianName,
            phone_primary: reg.guardianPhone,
            email: reg.email || null,
            relationship: reg.guardianRelation || 'Guardian',
            is_primary_contact: true,
            is_pickup_authorised: true,
            is_financially_responsible: true,
          })
        }
        return undefined
      })
      .catch((err) => showNotice(err instanceof Error ? err.message : String(err)))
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
        photoUrl: reg.photoUrl,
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
    const [firstName, ...restNames] = reg.name.trim().split(/\s+/)
    void empBridge
      .createStudent({
        admission_no: studentNumber,
        first_name: firstName || reg.name,
        last_name: restNames.join(' ') || '-',
        other_names: null,
        date_of_birth: reg.dateOfBirth || null,
        gender: reg.gender,
        edition: school.editionScope,
        class_id: null,
        admission_date: reg.admissionDate,
        medical_notes: reg.allergies || null,
        special_needs_notes: null,
      })
      .then((created) => {
        setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, id: created.id } : s)))
        setEnrollments((prev) =>
          prev.map((e) => (e.studentId === studentId ? { ...e, studentId: created.id } : e))
        )
        setActivityLog((prev) =>
          prev.map((a) => (a.studentId === studentId ? { ...a, studentId: created.id } : a))
        )
        setSelectedStudentId((prev) => (prev === studentId ? created.id : prev))
        if (reg.guardianName && reg.guardianPhone) {
          return empBridge.createAndLinkGuardian({
            student_id: created.id,
            full_name: reg.guardianName,
            phone_primary: reg.guardianPhone,
            email: reg.email || null,
            relationship: reg.guardianRelation || 'Guardian',
            is_primary_contact: true,
            is_pickup_authorised: true,
            is_financially_responsible: true,
          })
        }
        return undefined
      })
      .catch((err) => showNotice(err instanceof Error ? err.message : String(err)))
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

  if (splashVisible) {
    return <SplashScreen onComplete={handleSplashComplete} />
  }

  if (bootStatus && !bootStatus.setup_completed) {
    return (
      <SetupWizardView
        status={bootStatus}
        onComplete={(inst, sess) => {
          const blueprintByScope: Record<string, Parameters<typeof applyBlueprint>[0]> = {
            early_childhood: 'early-childhood',
            primary: 'primary-school',
            secondary: 'secondary-school',
            higher_ed: 'university-college',
            institution_suite: 'international-k12',
          }
          const bpId = blueprintByScope[inst.edition_scope] ?? 'secondary-school'
          applyBlueprint(bpId)
          updateSchool({
            schoolName: inst.name,
            shortCode:
              inst.name
                .split(/\s+/)
                .map((w) => w[0]?.toUpperCase() ?? '')
                .join('')
                .slice(0, 3) || 'EMP',
            adminName: sess.full_name,
            adminRole: 'Owner / Director',
            logoUrl: '',
            stampUrl: '',
          })
          markGlobalSetupDone()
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

  const renderModuleBody = (navId: SidebarItemId) => {
    if (!canAccessNav(navId, session)) {
      return (
        <div className="mx-auto max-w-lg rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center shadow-xs">
          <p className="text-sm font-bold text-[var(--color-ink)]">Access Restricted by Role Policy</p>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Your signed-in role ({getRoleDisplayLabel(session?.roles ?? [])}) does not have permission to open this module.
          </p>
        </div>
      )
    }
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
            onAddApplicant={(app) => {
              setApplicants((prev) => [app, ...prev])
              const [firstName, ...rest] = app.name.trim().split(/\s+/)
              void empBridge
                .createAdmission({
                  first_name: firstName || app.name,
                  last_name: rest.join(' ') || '-',
                  date_of_birth: app.dateOfBirth || null,
                  gender: app.gender,
                  target_edition: school.editionScope,
                  target_class_or_programme_id: null,
                  notes: app.notes ?? null,
                })
                .catch((err) => showNotice(err instanceof Error ? err.message : String(err)))
            }}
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
              void empBridge
                .transitionStudent({
                  student_id: id,
                  event_type: status.toLowerCase(),
                  target_class_id: null,
                  target_academic_year_id: null,
                  reason: `Status updated to ${status}`,
                  effective_date: new Date().toISOString().slice(0, 10),
                })
                .catch(() => {})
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
            onUpdateStudentProfile={(id, updates) => {
              setStudents((prev) =>
                prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
              )
              logStudentActivity(
                id,
                'registration',
                'Student Profile Updated',
                `Updated biodata / contact profile`
              )
            }}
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
            onNavigate={(navId) => setActiveNav(navId)}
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
            courses={courses}
            marks={marks}
            onOpenMarksheet={(subject) => navigateTo('exam', { gradingSubject: subject })}
            onAddStaff={(member) => {
              setStaff((prev) => [...prev, member])
              void empBridge
                .createStaff({
                  staff_no: member.employeeNo || null,
                  full_name: member.name,
                  role_category: member.role,
                  phone: member.phone || null,
                  email: member.email || null,
                  qualifications: null,
                })
                .catch((err) => showNotice(err instanceof Error ? err.message : String(err)))
            }}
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

      case 'welcome':
        return (
          <WelcomePageView
            onNavigate={navigateTo}
            onNavigateAttendance={() => navigateTo('attendance')}
            activeStudentCount={activeStudentsCount}
            staffCount={staff.length}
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

  const renderViewForNav = (navId: SidebarItemId) => (
    <ErrorBoundary
      key={navId}
      fallbackTitle="This module encountered an unexpected error"
      onReset={() => setActiveNav('dashboard')}
    >
      {renderModuleBody(navId)}
    </ErrorBoundary>
  )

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

  const canGoBack = navHistoryState.index > 0
  const canGoForward = navHistoryState.index < navHistoryState.entries.length - 1

  const handleGoBack = () => {
    if (!canGoBack) return
    const nextIdx = navHistoryState.index - 1
    const target = navHistoryState.entries[nextIdx]
    if (!target) return
    if (target.nav !== activeNav) {
      isHistoryStepRef.current = true
    }
    setNavHistoryState((prev) => ({ ...prev, index: nextIdx }))
    navigateTo(target.nav, target.options)
  }

  const handleGoForward = () => {
    if (!canGoForward) return
    const nextIdx = navHistoryState.index + 1
    const target = navHistoryState.entries[nextIdx]
    if (!target) return
    if (target.nav !== activeNav) {
      isHistoryStepRef.current = true
    }
    setNavHistoryState((prev) => ({ ...prev, index: nextIdx }))
    navigateTo(target.nav, target.options)
  }

  goBackRef.current = handleGoBack
  goForwardRef.current = handleGoForward

  const handleSelectDomain = (domainId: WorkbenchDomainId) => {
    if (domainId === activeDomain) {
      setSidebarOpen((prev) => !prev)
      return
    }
    setActiveDomain(domainId)
    setSidebarOpen(true)
  }

  const floatingWindowSummaries = floatingWindows.map((w) => ({
    id: w.id,
    title: w.title,
    minimized: w.minimized,
    isActive: focusedFloatingId === w.id,
  }))

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#0F2744] text-[var(--color-ink)] print:bg-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--color-surface)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <TopCommandBar
        activeNav={activeNav}
        openWindows={openWindows}
        minimizedWindows={minimizedWindows}
        floatingWindows={floatingWindowSummaries}
        windowMode={windowMode}
        sidebarOpen={sidebarOpen}
        showOpenWindowsBar={showOpenWindowsBar}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        canTileSplit={canTileSplit}
        allMinimized={allMinimized}
        aiDrawerOpen={aiDrawerOpen}
        capacity={desktopCapacity}
        onGoBack={handleGoBack}
        onGoForward={handleGoForward}
        onNavigate={navigateTo}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onOpenMobileMenu={() => setMobileSidebarOpen(true)}
        onOpenQuickFind={() => setQuickFindOpen(true)}
        onOpenAiDrawer={() => setAiDrawerOpen((prev) => !prev)}
        onOpenGlobalSetup={() => setGlobalSetupOpen(true)}
        onReplayWelcome={() => {
          setReplayPendingWelcome(true)
          setSplashVisible(true)
        }}
        onStartWalkthrough={() => setWalkthroughOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onToggleOpenWindowsBar={() => setShowOpenWindowsBar((prev) => !prev)}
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
        onCloseAllFloatingWindows={closeAllFloatingWindows}
        onLogout={() => {
          confirm({
            title: 'Sign out of workspace?',
            description:
              'Your local school data remains saved on this device. You will need to sign back in to continue.',
            tone: 'warning',
            confirmLabel: 'Sign Out',
            onConfirm: () => {
              void empBridge.logout().then(() => setSession(null))
            },
          })
        }}
        onNotice={showNotice}
      />

      <div className="relative flex min-h-0 flex-1 gap-1.5 overflow-hidden bg-[var(--color-chrome)] px-1.5 py-1 print:gap-0 print:bg-white print:p-0">
        <ActivityBar
          activeDomain={activeDomain}
          sidebarOpen={sidebarOpen}
          enabledModules={enabledModules}
          reminders={desktopReminders}
          capacity={desktopCapacity}
          aiDrawerOpen={aiDrawerOpen}
          session={session}
          onSelectDomain={handleSelectDomain}
          onNavigate={navigateTo}
          onOpenQuickFind={() => setQuickFindOpen(true)}
          onOpenAiDrawer={() => setAiDrawerOpen((prev) => !prev)}
          onOpenGlobalSetup={() => setGlobalSetupOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onLogout={() => {
            confirm({
              title: 'Sign out of workspace?',
              description:
                'Your local school data remains saved on this device. You will need to sign back in to continue.',
              tone: 'warning',
              confirmLabel: 'Sign Out',
              onConfirm: () => {
                void empBridge.logout().then(() => setSession(null))
              },
            })
          }}
        />

        <WorkbenchSidebar
          activeDomain={activeDomain}
          activeNav={activeNav}
          openWindows={openWindows}
          minimizedWindows={minimizedWindows}
          floatingWindows={floatingWindowSummaries}
          enabledModules={enabledModules}
          reminders={desktopReminders}
          sidebarOpen={sidebarOpen}
          mobileOpen={mobileSidebarOpen}
          session={session}
          onSelectDomain={(dom) => setActiveDomain(dom)}
          onNavigate={navigateTo}
          onCloseWindow={handleCloseWindow}
          onFocusFloatingWindow={focusFloatingWindow}
          onCloseFloatingWindow={closeFloatingWindow}
          onOpenFloatingModuleWindow={openFloatingModuleWindow}
          onCollapseSidebar={() => setSidebarOpen(false)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onOpenGlobalSetup={() => setGlobalSetupOpen(true)}
        />

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[10px] border border-[var(--color-chrome-border)] bg-[var(--color-canvas)] shadow-xs print:rounded-none print:border-0">
          <WorkspaceTabsBar
            activeNav={activeNav}
            openWindows={openWindows}
            floatingWindows={floatingWindowSummaries}
            showOpenWindowsBar={showOpenWindowsBar}
            windowMode={windowMode}
            canTileSplit={canTileSplit}
            onNavigate={navigateTo}
            onCloseWindow={handleCloseWindow}
            onFocusFloatingWindow={focusFloatingWindow}
            onCloseFloatingWindow={closeFloatingWindow}
            onOpenFloatingModuleWindow={openFloatingModuleWindow}
            onSetWindowMode={handleSetWindowMode}
          />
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

        {/* VS Code-style Docked Right Secondary Side Bar for elshad.ai (Desktop md+) */}
        {aiDrawerOpen && (
          <aside
            aria-label="elshad.ai chat side panel"
            className="no-print hidden w-[340px] shrink-0 flex-col overflow-hidden rounded-[10px] border border-[var(--color-chrome-border)] bg-[var(--color-surface)] shadow-xs md:flex lg:w-[380px]"
          >
            <AiAssistantModule
              compact
              students={students}
              onClose={() => setAiDrawerOpen(false)}
              onOpenSettings={() => {
                setAiDrawerOpen(false)
                navigateTo('website-setting', { settingsTab: 'ai' })
              }}
              onNotice={showNotice}
            />
          </aside>
        )}
      </div>

      {/* Responsive Slide-Out Chat Panel on Mobile (< md) */}
      {aiDrawerOpen && (
        <div className="no-print fixed inset-x-0 top-[38px] bottom-[26px] z-50 flex justify-end md:hidden">
          <div
            className="fixed inset-x-0 top-[38px] bottom-[26px] bg-black/25 backdrop-blur-[1px]"
            onClick={() => setAiDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="elshad.ai chat drawer"
            className="relative z-10 m-1.5 flex w-[calc(100vw-0.75rem)] max-w-md flex-col overflow-hidden rounded-[10px] border border-[var(--color-chrome-border)] bg-[var(--color-surface)] shadow-2xl"
          >
            <AiAssistantModule
              compact
              students={students}
              onClose={() => setAiDrawerOpen(false)}
              onOpenSettings={() => {
                setAiDrawerOpen(false)
                navigateTo('website-setting', { settingsTab: 'ai' })
              }}
              onNotice={showNotice}
            />
          </aside>
        </div>
      )}

      <StatusBar
        enabledModules={enabledModules}
        reminders={desktopReminders}
        capacity={desktopCapacity}
        windowMode={windowMode}
        aiDrawerOpen={aiDrawerOpen}
        onNavigate={navigateTo}
        onOpenAiDrawer={() => setAiDrawerOpen((prev) => !prev)}
        onNotice={showNotice}
      />

      <QuickFindDialog
        open={quickFindOpen}
        onOpenChange={setQuickFindOpen}
        enabledModules={enabledModules}
        students={students}
        staff={staff}
        applicants={applicants}
        courses={courses}
        session={session}
        onNavigate={navigateTo}
      />

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />

      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />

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

      <ConfirmDialog {...confirmDialogProps} />

      {statusMessage && (
        <div
          role={statusTone === 'error' || statusTone === 'warning' ? 'alert' : 'status'}
          aria-live={statusTone === 'error' ? 'assertive' : 'polite'}
          className={cn(
            'no-print fixed bottom-8 right-4 z-[60] flex max-w-md items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-xs text-[var(--color-ink)] shadow-xl border-l-4',
            statusTone === 'error'
              ? 'border-l-[var(--color-danger)]'
              : statusTone === 'warning'
                ? 'border-l-[var(--color-warning)]'
                : statusTone === 'info'
                  ? 'border-l-[var(--color-accent)]'
                  : 'border-l-[var(--color-success)]'
          )}
        >
          {statusTone === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-danger)]" aria-hidden="true" />
          ) : statusTone === 'warning' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
          ) : statusTone === 'info' ? (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="leading-snug font-medium">{statusMessage}</div>
            {(statusNoticeMeta?.destination || statusNoticeMeta?.actionLabel) && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-muted)]">
                {statusNoticeMeta.destination && (
                  <span className="rounded bg-[var(--color-surface-muted)] px-1.5 py-0.5">
                    {statusNoticeMeta.destination}
                  </span>
                )}
                {statusNoticeMeta.actionLabel && statusNoticeMeta.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      statusNoticeMeta.onAction?.()
                      setStatusMessage('')
                      setStatusNoticeMeta(null)
                    }}
                    className="font-semibold text-[var(--color-accent)] underline-offset-2 hover:underline"
                  >
                    {statusNoticeMeta.actionLabel} →
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusMessage('')
              setStatusNoticeMeta(null)
            }}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

export default App
