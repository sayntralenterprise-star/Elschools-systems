import {
  Award,
  CheckCircle2,
  Pencil,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import type { NavigationOptions } from '@/components/Topbar'
import { Button } from '@/components/ui/button'
import { ModuleHeader, SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import {
  SCHOOL_MODULES,
  WORKSPACE_DISPLAY_NAMES,
  isSidebarItemVisibleForEdition,
  resolveActiveWorkspace,
  type EnabledModulesMap,
  type ModuleId,
} from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'
import type { CapacityStatus } from '@/services/ipc'

interface MyInstitutionModuleProps {
  activeStudentCount: number
  capacityLimit: number
  capacityStatus: CapacityStatus
  staffCount: number
  enabledModules: EnabledModulesMap
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onNavigateHome: () => void
}

const KEY_MODULE_IDS: readonly ModuleId[] = [
  'admissions',
  'students',
  'early-childhood',
  'academics',
  'attendance',
  'fees',
  'staff-hr',
  'ai-assistant',
  'platform-ops',
]

export function MyInstitutionModule({
  activeStudentCount,
  capacityLimit,
  capacityStatus,
  staffCount,
  enabledModules,
  onNavigate,
  onNavigateHome,
}: MyInstitutionModuleProps) {
  const { school, terms, gradingPlugin } = useSchoolConfig()
  const activeWorkspace = resolveActiveWorkspace(school.editionScope, school.activeLevelFilter)
  const workspaceTitle = `${WORKSPACE_DISPLAY_NAMES[activeWorkspace]} Workspace`

  const featuredModules = SCHOOL_MODULES.filter((m) => KEY_MODULE_IDS.includes(m.id))

  return (
    <div className="space-y-4">
      <ModuleHeader
        title={school.schoolName}
        badge={workspaceTitle}
        breadcrumb={{ current: 'My Institution', onHome: onNavigateHome }}
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => onNavigate('website-setting', { settingsTab: 'branding' })}
            className="h-9 rounded-[var(--radius-md)] px-4"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Institution
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Column: Institution Information & Connected Modules */}
        <div className="min-w-0 space-y-4 lg:col-span-8">
          <SurfaceCard as="section" className="space-y-4">
            <SurfaceCardHeader
              title="INSTITUTION INFORMATION"
              subtitle="Registered school identity, administration, and academic framework"
              action={
                <button
                  type="button"
                  aria-label="Edit institution details"
                  title="Edit institution details"
                  onClick={() => onNavigate('website-setting', { settingsTab: 'branding' })}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] text-[var(--color-body)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              }
            />

            <div className="grid grid-cols-1 gap-6 border-t border-[var(--color-border-subtle)] pt-4 sm:grid-cols-2">
              <dl className="space-y-2.5 text-xs">
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">
                    Institution Name
                  </dt>
                  <dd className="col-span-3 font-semibold text-[var(--color-ink)]">
                    {school.schoolName}
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">Short Code</dt>
                  <dd className="col-span-3 font-mono font-semibold text-[var(--color-accent)]">
                    {school.shortCode}
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">Motto</dt>
                  <dd className="col-span-3 text-[var(--color-body)]">{school.motto}</dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">
                    Primary Admin
                  </dt>
                  <dd className="col-span-3 font-medium text-[var(--color-ink)]">
                    {school.adminName}
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">Admin Role</dt>
                  <dd className="col-span-3 text-[var(--color-body)]">{school.adminRole}</dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">
                    Current Session
                  </dt>
                  <dd className="col-span-3 font-medium text-[var(--color-ink)]">
                    {school.currentSession}
                  </dd>
                </div>
              </dl>

              <dl className="space-y-2.5 text-xs">
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">
                    Active Workspace
                  </dt>
                  <dd className="col-span-3 font-semibold text-[var(--color-ink)]">
                    {workspaceTitle}
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">
                    Institution Type
                  </dt>
                  <dd className="col-span-3 capitalize text-[var(--color-body)]">
                    {school.institutionType.replace('-', ' ')}
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">
                    Grading Scale
                  </dt>
                  <dd className="col-span-3 text-[var(--color-body)]">{gradingPlugin.name}</dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">Pass Mark</dt>
                  <dd className="col-span-3 tabular-nums text-[var(--color-body)]">
                    {school.passMark}% ({school.sessionType})
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">Currency</dt>
                  <dd className="col-span-3 font-semibold text-[var(--color-ink)]">
                    {school.currencyCode}
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <dt className="col-span-2 text-right text-[var(--color-muted)]">
                    Payment Rails
                  </dt>
                  <dd className="col-span-3 text-[var(--color-body)]">
                    {school.paymentMethods.join(', ')}
                  </dd>
                </div>
              </dl>
            </div>
          </SurfaceCard>

          <SurfaceCard as="section" className="space-y-4">
            <SurfaceCardHeader
              title="MANAGE YOUR MODULES & SERVICES"
              subtitle="Connected academic, care, and operational suites for this institution"
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('website-setting', { settingsTab: 'modules' })}
                  className="text-xs font-semibold text-[var(--color-accent)] hover:underline"
                >
                  Configure All &rarr;
                </button>
              }
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {featuredModules.map((mod) => {
                const enabled = enabledModules[mod.id] ?? true
                const inWorkspace = mod.sidebarIds.some((sid) =>
                  isSidebarItemVisibleForEdition(
                    sid,
                    school.editionScope,
                    school.activeLevelFilter
                  )
                )
                const available = enabled && inWorkspace
                const targetNav = mod.sidebarIds[0]
                return (
                  <button
                    key={mod.id}
                    type="button"
                    disabled={!available || !targetNav}
                    onClick={() => {
                      if (available && targetNav) {
                        onNavigate(targetNav)
                      }
                    }}
                    className={cn(
                      'flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-3 text-left transition-colors',
                      available && targetNav
                        ? 'bg-[var(--color-surface-stripe)]/60 hover:border-[var(--color-border)] hover:bg-[var(--color-surface-muted)]/60'
                        : 'cursor-not-allowed bg-[var(--color-surface-muted)]/40 opacity-65'
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--color-ink)]">
                        {mod.name}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          available
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]'
                        )}
                      >
                        {!enabled ? 'Disabled' : inWorkspace ? 'Active' : 'Other Workspace'}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[var(--color-muted)]">
                      {mod.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </SurfaceCard>
        </div>

        {/* Right Column: Account Management & Product / Licence Details */}
        <div className="min-w-0 space-y-4 lg:col-span-4">
          <SurfaceCard as="section" className="space-y-4">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => onNavigate('website-setting', { settingsTab: 'branding' })}
              className="h-9 w-full rounded-[var(--radius-md)]"
            >
              Manage Institution Settings
            </Button>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[var(--color-border-subtle)] pt-3 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('website-setting', { settingsTab: 'academic' })}
                className="text-left font-medium text-[var(--color-body)] hover:text-[var(--color-accent)] hover:underline"
              >
                &middot; Academic &amp; ID Policy
              </button>
              <button
                type="button"
                onClick={() => onNavigate('website-setting', { settingsTab: 'roles' })}
                className="text-left font-medium text-[var(--color-body)] hover:text-[var(--color-accent)] hover:underline"
              >
                &middot; Users &amp; Roles
              </button>
              <button
                type="button"
                onClick={() => onNavigate('platform-ops', { platformTab: 'backups' })}
                className="text-left font-medium text-[var(--color-body)] hover:text-[var(--color-accent)] hover:underline"
              >
                &middot; Backups &amp; Export
              </button>
              <button
                type="button"
                onClick={() => onNavigate('platform-ops', { platformTab: 'cloud' })}
                className="text-left font-medium text-[var(--color-body)] hover:text-[var(--color-accent)] hover:underline"
              >
                &middot; Cloud Sync
              </button>
            </div>
          </SurfaceCard>

          <SurfaceCard as="section" className="space-y-4">
            <SurfaceCardHeader
              title="PRODUCT INFORMATION"
              action={<Award className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />}
            />

            <dl className="space-y-2.5 border-t border-[var(--color-border-subtle)] pt-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[var(--color-muted)]">Product Name</dt>
                <dd className="text-right font-semibold text-[var(--color-ink)]">
                  EduManage Pro Desktop
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[var(--color-muted)]">Workspace</dt>
                <dd className="text-right font-medium text-[var(--color-body)]">{workspaceTitle}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[var(--color-muted)]">Licence #</dt>
                <dd className="text-right font-mono font-semibold text-[var(--color-ink)]">
                  EMP-PERP-{school.shortCode}-2026
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[var(--color-muted)]">Active {terms.learnerPlural}</dt>
                <dd className="text-right tabular-nums font-medium text-[var(--color-ink)]">
                  {activeStudentCount} / {capacityLimit}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[var(--color-muted)]">Staff Roster</dt>
                <dd className="text-right tabular-nums font-medium text-[var(--color-ink)]">
                  {staffCount} members
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <dt className="text-[var(--color-muted)]">Activation</dt>
                <dd>
                  {capacityStatus === 'blocked_over_110' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#B91C1C]">
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      CAPACITY EXCEEDED
                    </span>
                  ) : capacityStatus !== 'ok' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#B45309]">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      UPGRADE SOON
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#15803D]">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ACTIVATED
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </SurfaceCard>
        </div>
      </div>
    </div>
  )
}
