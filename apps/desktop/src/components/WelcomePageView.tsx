import {
  Banknote,
  BarChart3,
  BookOpen,
  CalendarCheck,
  FileSpreadsheet,
  GraduationCap,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserPlus,
  Users,
} from 'lucide-react'
import type { NavigationOptions } from '@/components/Topbar'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'

interface WelcomePageViewProps {
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onNavigateAttendance: () => void
  activeStudentCount?: number
  staffCount?: number
}

export function WelcomePageView({
  onNavigate,
  onNavigateAttendance,
  activeStudentCount = 0,
  staffCount = 42,
}: WelcomePageViewProps) {
  const { school, terms } = useSchoolConfig()

  return (
    <div className="mx-auto max-w-[960px] space-y-8 py-2">
      {/* Top Hero Banner Card (VS Code Welcome style) */}
      <section
        aria-label="Workspace welcome banner"
        className="flex flex-col justify-between gap-6 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 sm:flex-row sm:items-center"
      >
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-xs font-semibold text-[var(--color-ink)]">
              {school.schoolName}
            </span>
            <span className="rounded-[4px] bg-[var(--color-accent)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
              {school.currentSession}
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-[22px]">
              All your school operations, in one workspace
            </h1>
            <p className="max-w-xl text-[13px] leading-relaxed text-[var(--color-muted)]">
              Manage {terms.learnerPlural.toLowerCase()}, daily attendance, fees collection, and
              academic records offline-first. Jump straight into any workflow below or open the
              Overview Dashboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onNavigateAttendance}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-cta)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-cta-hover)]"
            >
              Mark Today&apos;s Attendance
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
            >
              <BarChart3 className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
              <span>Open Overview Dashboard</span>
            </button>
          </div>
        </div>

        {/* Right-side Miniature Workspace Illustration */}
        <div
          aria-hidden="true"
          className="hidden w-[240px] shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5 shadow-sm md:block"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[var(--color-border-subtle)] pb-1.5">
            <div className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[var(--color-border)]" />
              <span className="h-2 w-2 rounded-full bg-[var(--color-border)]" />
              <span className="h-2 w-2 rounded-full bg-[var(--color-border)]" />
            </div>
            <span className="rounded bg-[var(--color-cta)] px-1.5 py-0.5 text-[9px] font-bold text-white">
              {school.shortCode}
            </span>
          </div>
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-5 space-y-1.5 border-r border-[var(--color-border-subtle)] pr-2">
              <div className="h-2 w-full rounded bg-[var(--color-accent)]/70" />
              <div className="h-1.5 w-4/5 rounded bg-[var(--color-border)]" />
              <div className="h-1.5 w-3/5 rounded bg-[var(--color-border)]" />
              <div className="h-1.5 w-4/5 rounded bg-[var(--color-border)]" />
              <div className="h-1.5 w-2/3 rounded bg-[var(--color-border)]" />
            </div>
            <div className="col-span-7 space-y-1.5">
              <div className="flex items-center justify-between rounded bg-[var(--color-surface)] px-1.5 py-1 text-[9px] font-medium text-[var(--color-ink)]">
                <span>{terms.learnerPlural}</span>
                <span className="font-mono text-[var(--color-accent)]">
                  {activeStudentCount > 0 ? activeStudentCount.toLocaleString() : '1,240'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded bg-[var(--color-surface)] px-1.5 py-1 text-[9px] font-medium text-[var(--color-ink)]">
                <span>{terms.instructorPlural}</span>
                <span className="font-mono text-[var(--color-success)]">{staffCount}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-[var(--color-surface)] px-1.5 py-1 text-[9px] font-medium text-[var(--color-ink)]">
                <span>Currency</span>
                <span className="font-mono text-[var(--color-muted)]">{school.currencyCode}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column VS Code Welcome Grid: Start + Recent (Left) | Walkthroughs (Right) */}
      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        {/* Left Column: Start & Recent */}
        <div className="space-y-8">
          <section aria-label="Start actions">
            <h2 className="mb-3 text-[15px] font-medium text-[var(--color-ink)]">Start</h2>
            <ul className="space-y-2.5">
              {[
                {
                  icon: UserPlus,
                  label: `Enroll New ${terms.learnerSingular}...`,
                  onClick: () => onNavigate('admission'),
                },
                {
                  icon: CalendarCheck,
                  label: 'Mark Daily Attendance...',
                  onClick: onNavigateAttendance,
                },
                {
                  icon: Banknote,
                  label: 'Collect Fees & Issue Receipt...',
                  onClick: () => onNavigate('fees-collection'),
                },
                {
                  icon: BookOpen,
                  label: 'Record Exam Marks...',
                  onClick: () => onNavigate('exam'),
                },
                {
                  icon: Palette,
                  label: 'Customize Theme & Appearance...',
                  onClick: () => onNavigate('website-setting', { settingsTab: 'branding' }),
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="group inline-flex items-center gap-2.5 text-left text-[13px] text-[var(--color-accent)] transition-colors hover:underline"
                    >
                      <Icon className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          <section aria-label="Recent workspaces">
            <h2 className="mb-3 text-[15px] font-medium text-[var(--color-ink)]">Recent</h2>
            <ul className="space-y-2">
              {[
                {
                  name: 'Overview Dashboard',
                  path: `${school.shortCode} \\ KPIs & Analytics`,
                  onClick: () => onNavigate('dashboard'),
                },
                {
                  name: terms.learnerPlural,
                  path: `${school.shortCode} \\ Registry \\ Active Cohort`,
                  onClick: () => onNavigate('students'),
                },
                {
                  name: 'Fees Collection',
                  path: `${school.currentSession} \\ ${school.currencyCode} Ledger`,
                  onClick: () => onNavigate('fees-collection'),
                },
                {
                  name: 'Academics & Terms',
                  path: `${school.currentSession} \\ Subjects & Timetable`,
                  onClick: () => onNavigate('academics'),
                },
                {
                  name: 'Reports Center',
                  path: 'Exports \\ PDF, Word & Excel',
                  onClick: () => onNavigate('reports'),
                },
              ].map((recent) => (
                <li key={recent.name}>
                  <button
                    type="button"
                    onClick={recent.onClick}
                    className="flex w-full items-baseline gap-3 text-left text-[13px] transition-colors hover:opacity-85"
                  >
                    <span className="shrink-0 text-[var(--color-accent)] hover:underline">
                      {recent.name}
                    </span>
                    <span className="truncate text-[12px] text-[var(--color-muted)]">
                      {recent.path}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Right Column: Walkthroughs */}
        <section aria-label="Walkthroughs">
          <h2 className="mb-3 text-[15px] font-medium text-[var(--color-ink)]">Walkthroughs</h2>
          <div className="space-y-2.5">
            {/* Featured Walkthrough Card with Bottom Progress Bar */}
            <button
              type="button"
              onClick={() => onNavigate('website-setting', { settingsTab: 'branding' })}
              className="group relative w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3.5 pb-4 text-left transition-colors hover:border-[var(--color-border)] hover:bg-[var(--color-surface-stripe)]"
            >
              <div className="flex items-start gap-2.5">
                <Star
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[var(--color-ink)]">
                    Get started with {school.shortCode}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[var(--color-muted)]">
                    Customize your theme, configure {school.currentSession}, and manage modules
                  </p>
                </div>
              </div>
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--color-border-subtle)]"
              >
                <div className="h-full w-2/3 bg-[var(--color-accent)]" />
              </div>
            </button>

            {/* Stacked Walkthrough Cards */}
            {[
              {
                icon: Sparkles,
                title: 'elshad.ai School Assistant',
                badge: 'New',
                description: 'Draft parent circulars, summarize attendance, and query records',
                onClick: () => onNavigate('ai-assistant'),
              },
              {
                icon: Users,
                title: `${terms.learnerSingular} Lifecycle & Admissions`,
                badge: 'Core',
                description: 'Manage applicants, promotions, and cohort transfers',
                onClick: () => onNavigate('admission'),
              },
              {
                icon: FileSpreadsheet,
                title: 'Fees Billing & Reconciliation',
                badge: 'Finance',
                description: 'Issue receipts, track balances, and export fee statements',
                onClick: () => onNavigate('fees-collection'),
              },
              {
                icon: SlidersHorizontal,
                title: 'Institution Setup & Grading Rules',
                badge: 'Setup',
                description: 'Configure grading plugins, roles, and academic terms',
                onClick: () => onNavigate('website-setting'),
              },
            ].map((card) => {
              const Icon = card.icon
              return (
                <button
                  key={card.title}
                  type="button"
                  onClick={card.onClick}
                  className="flex w-full items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3 text-left transition-colors hover:border-[var(--color-border)] hover:bg-[var(--color-surface-stripe)]"
                >
                  <Icon
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-medium text-[var(--color-ink)]">
                        {card.title}
                      </span>
                      <span className="shrink-0 rounded-[4px] bg-[var(--color-accent)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                        {card.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--color-muted)]">
                      {card.description}
                    </p>
                  </div>
                </button>
              )
            })}

            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-1 pt-0.5 text-[12px] text-[var(--color-accent)] hover:underline"
            >
              More... (Open Overview Dashboard)
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
