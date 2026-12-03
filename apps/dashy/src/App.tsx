import { useCallback, useEffect, useState } from 'react'
import { LoginScreen, SetupWizardView } from '@/components/AuthScreens'
import { CreateAttendanceModal } from '@/components/CreateAttendanceModal'
import { OverviewDashboard } from '@/components/OverviewDashboard'
import { Sidebar } from '@/components/Sidebar'
import { Topbar, type NavigationOptions } from '@/components/Topbar'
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
import { PlatformOpsModule, type PlatformTabId } from '@/components/modules/PlatformOpsModule'
import { ReportsModule } from '@/components/modules/ReportsModule'
import { SettingsModule, type SettingsTabId } from '@/components/modules/SettingsModule'
import { StaffHrModule } from '@/components/modules/StaffHrModule'
import { StudentsModule } from '@/components/modules/StudentsModule'
import { TimetableModule } from '@/components/modules/TimetableModule'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_ATTENDANCE_BY_YEAR,
  PERIOD_OPTIONS,
  type SidebarItemId,
} from '@/data/mockAttendance'
import {
  INITIAL_APPLICANTS,
  INITIAL_PERMISSION_REQUESTS,
  INITIAL_STAFF,
  INITIAL_STUDENTS,
  type Applicant,
  type ManagedStudent,
  type PermissionRequestItem,
  type StaffMember,
  type StudentStatus,
} from '@/data/mockSchoolCore'
import {
  SCHOOL_MODULES,
  getDefaultEnabledModules,
  isSidebarItemEnabled,
  type EnabledModulesMap,
  type ModuleId,
} from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'
import { empBridge, isTauriRuntime } from '@/services/empBridge'
import type { AuthSession, BootstrapStatus, EntitlementSnapshot } from '@/services/ipc'
import type { AttendanceByYear, AttendanceCode, MonthName } from '@/types/attendance'

export function App() {
  const { school, updateSchool, setLockedEdition } = useSchoolConfig()
  const enabledModules = school.enabledModules

  const [bootStatus, setBootStatus] = useState<BootstrapStatus | null>(null)
  const [session, setSession] = useState<AuthSession | null>(null)
  const [authReady, setAuthReady] = useState<boolean>(!isTauriRuntime())
  const [entitlements, setEntitlements] = useState<EntitlementSnapshot | null>(null)

  const [activeNav, setActiveNav] = useState<SidebarItemId>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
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
  const [commTab, setCommTab] = useState<'notices' | 'broadcast' | 'inquiries'>('broadcast')
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('branding')
  const [platformTab, setPlatformTab] = useState<PlatformTabId>('licensing')

  // Shared Core School Operations State
  const [applicants, setApplicants] = useState<Applicant[]>(INITIAL_APPLICANTS)
  const [students, setStudents] = useState<ManagedStudent[]>(INITIAL_STUDENTS)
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
  }, [activeNav, enabledModules, school.editionScope, school.activeLevelFilter])

  const activePeriod =
    PERIOD_OPTIONS.find((p) => p.label === selectedPeriodLabel) ?? PERIOD_OPTIONS[0]!

  const showNotice = (msg: string) => {
    setStatusMessage(msg)
  }

  const navigateTo = (navId: SidebarItemId, options?: NavigationOptions) => {
    if (options?.studentId) setSelectedStudentId(options.studentId)
    if (options?.commTab) setCommTab(options.commTab)
    if (options?.settingsTab) setSettingsTab(options.settingsTab)
    if (options?.platformTab) setPlatformTab(options.platformTab)
    setActiveNav(navId)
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

  const handleEnrollApplicant = (applicant: Applicant): string => {
    const nextNum = 2156 + students.length
    const studentNumber = `${school.shortCode}-2025-${nextNum}`
    const [classLevel, deptPart] = applicant.applyingFor.split(' - ')
    setApplicants((prev) =>
      prev.map((a) =>
        a.id === applicant.id ? { ...a, status: 'Enrolled', studentNumber } : a
      )
    )
    setStudents((prev) => [
      {
        id: String(nextNum),
        studentNumber,
        name: applicant.name,
        gender: applicant.gender,
        dateOfBirth: applicant.dateOfBirth,
        department: deptPart || 'Science',
        classLevel: classLevel || school.classLevels[0] || 'Grade 10',
        stream: 'Section A',
        status: 'Active',
        guardianName: applicant.guardianName,
        guardianRelation: 'Guardian',
        guardianPhone: applicant.guardianPhone,
        email: applicant.email,
        address: `${school.schoolName} Campus`,
        bloodGroup: 'O+',
        allergies: 'None',
        emergencyContactName: applicant.guardianName,
        emergencyContactPhone: applicant.guardianPhone,
        admissionDate: '2025-04-15',
        gpa: 'N/A',
        feeBalance: 1450,
        customFields: applicant.customFields,
      },
      ...prev,
    ])
    return studentNumber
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

  const renderMainView = () => {
    switch (activeNav) {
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
            capacityStatus={entitlements?.capacity_status ?? 'ok'}
            canCreateStudent={entitlements?.can_create_student ?? true}
            capacitySummary={
              entitlements
                ? `${entitlements.active_student_count}/${entitlements.student_capacity_limit}`
                : undefined
            }
            onOpenLicensing={() => navigateTo('platform-ops', { platformTab: 'licensing' })}
            onAddApplicant={(app) => setApplicants((prev) => [app, ...prev])}
            onUpdateApplicant={(id, updater) =>
              setApplicants((prev) => prev.map((a) => (a.id === id ? updater(a) : a)))
            }
            onEnrollApplicant={handleEnrollApplicant}
            onNotice={showNotice}
          />
        )

      case 'students':
        return (
          <StudentsModule
            students={students}
            selectedStudentId={selectedStudentId}
            onSelectStudentId={setSelectedStudentId}
            onUpdateStatus={(id: string, status: StudentStatus) =>
              setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)))
            }
            onUpdateStudentCustomField={(id, fieldId, value) =>
              setStudents((prev) =>
                prev.map((s) =>
                  s.id === id
                    ? { ...s, customFields: { ...(s.customFields ?? {}), [fieldId]: value } }
                    : s
                )
              )
            }
            onOpenAttendance={() => setActiveNav('attendance')}
            onOpenFees={() => setActiveNav('fees-collection')}
            onOpenHealth={() => setActiveNav('health-sickbay')}
            onNotice={showNotice}
          />
        )

      case 'early-childhood':
        return <EarlyChildhoodModule students={students} onNotice={showNotice} />

      case 'academics':
        return (
          <AcademicsModule
            students={students}
            onPromoteStudent={(id, nextClass) =>
              setStudents((prev) =>
                prev.map((s) =>
                  s.id === id
                    ? nextClass === 'Graduated'
                      ? { ...s, status: 'Graduated' }
                      : { ...s, classLevel: nextClass }
                    : s
                )
              )
            }
            onNotice={showNotice}
          />
        )

      case 'higher-ed':
        return <HigherEdModule students={students} onNotice={showNotice} />

      case 'timetable':
        return <TimetableModule onNotice={showNotice} />

      case 'homework':
        return <HomeworkModule onNotice={showNotice} />

      case 'exam':
        return (
          <ExamsModule
            onOpenGradeSettings={() => navigateTo('website-setting', { settingsTab: 'academic' })}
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
        return <HealthSickbayModule students={students} onNotice={showNotice} />

      case 'messaging':
        return <CommunicationModule initialTab={commTab} onNotice={showNotice} />

      case 'fees-collection':
        return <FeesModule onNotice={showNotice} />

      case 'staff-hr':
        return (
          <StaffHrModule
            staff={staff}
            onAddStaff={(member) => setStaff((prev) => [...prev, member])}
            onNotice={showNotice}
          />
        )

      case 'reports':
        return <ReportsModule onNotice={showNotice} />

      case 'ai-assistant':
        return <AiAssistantModule students={students} onNotice={showNotice} />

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
        return (
          <OverviewDashboard
            onNavigateAttendance={() => setActiveNav('attendance')}
            onNavigate={navigateTo}
            activeStudentCount={activeStudentsCount}
            capacityLimit={entitlements?.student_capacity_limit ?? 1000}
            onNotice={showNotice}
          />
        )
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--color-surface)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Sidebar
        activeItem={activeNav}
        enabledModules={enabledModules}
        onSelectItem={(id) => navigateTo(id)}
        onManageSchools={() => navigateTo('website-setting', { settingsTab: 'embed' })}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={() => {
          void empBridge.logout().then(() => setSession(null))
        }}
      />

      <div
        className={cn(
          'flex min-h-screen flex-col transition-all duration-[var(--duration-normal)]',
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[248px]'
        )}
      >
        <Topbar
          enabledModules={enabledModules}
          students={students}
          onNavigate={navigateTo}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickActionNotice={showNotice}
        />

        <main id="main-content" className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <div role="status" aria-live="polite" className="mb-3 empty:hidden">
            {statusMessage && (
              <div className="no-print flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs text-[var(--color-body)] shadow-xs">
                <span>{statusMessage}</span>
                <button
                  type="button"
                  onClick={() => setStatusMessage('')}
                  className="font-medium text-[var(--color-accent)] hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          {renderMainView()}
        </main>
      </div>

      <CreateAttendanceModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        defaultYear={activePeriod.year}
        defaultMonth={activePeriod.month}
        onSave={handleSaveEntry}
      />
    </div>
  )
}

export default App
