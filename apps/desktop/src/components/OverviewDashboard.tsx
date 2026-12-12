import { useState } from 'react'
import {
  Banknote,
  BarChart3,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Palette,
  Printer,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react'
import { ExportFormatMenu } from '@/components/ui/export-menu'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import {
  BarComparisonCard,
  DonutBreakdownCard,
  MiniCalendarCard,
  NoticeFeedCard,
  SegmentedBreakdownCard,
  WaveAreaChart,
} from '@/components/ui/overview-charts'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ModuleHeader, SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { TermPhaseBanner } from '@/components/modules/TermControlCenter'
import type { NavigationOptions } from '@/components/Topbar'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { exportDocument, type ExportFormat } from '@/lib/exportEngine'
import type { SidebarItemId } from '@/data/mockAttendance'
import {
  EARNINGS_BY_PERIOD,
  EARNINGS_PERIODS,
  EXPENSES_BARS,
  NOTICE_BOARD_ITEMS,
  TRAFFIC_CHANNELS,
  type EarningsPeriod,
} from '@/data/mockOverview'
import type {
  AcademicTermRecord,
  Applicant,
  EnrollmentRecord,
  ManagedStudent,
  StudentActivityEvent,
} from '@/data/mockSchoolCore'

interface OverviewDashboardProps {
  onNavigateAttendance: () => void
  onNavigate?: (id: SidebarItemId, options?: NavigationOptions) => void
  students?: ManagedStudent[]
  applicants?: Applicant[]
  enrollments?: EnrollmentRecord[]
  academicRecords?: AcademicTermRecord[]
  activityLog?: StudentActivityEvent[]
  staffCount?: number
  activeStudentCount?: number
  capacityLimit?: number
  onNotice: (message: string) => void
}

export function OverviewDashboard({
  onNavigateAttendance,
  onNavigate,
  students = [],
  staffCount = 42,
  activeStudentCount,
  onNotice,
}: OverviewDashboardProps) {
  const { school, terms, formatCurrency } = useSchoolConfig()
  const [earningsPeriod, setEarningsPeriod] = useState<EarningsPeriod>('Jan 20, 2019')
  const [showAnalytics, setShowAnalytics] = useState(false)

  const totalLearners = activeStudentCount ?? students.length ?? 0

  const currentEarnings = EARNINGS_BY_PERIOD[earningsPeriod]

  const handleExportOverview = (format: ExportFormat) => {
    const res = exportDocument(
      {
        filenameBase: `${school.id}-overview-summary`,
        title: `${school.schoolName} — Institution Overview`,
        subtitle: school.currentSession,
        sheetName: 'Overview',
        sections: [
          {
            heading: 'Key Performance Indicators',
            headers: ['Metric', 'Value'],
            rows: [
              [terms.learnerPlural, '150,000'],
              [terms.instructorPlural, '2,250'],
              ['Parents / Guardians', '5,690'],
              ['Earnings', formatCurrency(193000)],
            ],
          },
          {
            heading: 'Expense Breakdown',
            headers: ['Category', 'Amount'],
            rows: EXPENSES_BARS.map((bar) => [
              bar.label,
              formatCurrency(Number(bar.amountLabel.replace(/[^0-9]/g, ''))),
            ]),
          },
        ],
      },
      format
    )
    onNotice(`Exported Overview summary (${res.formatLabel}).`)
  }

  const earningsSeries = currentEarnings.series.map((pt) => ({
    label: pt.day,
    primary: pt.totalCollections,
    secondary: pt.feesCollection,
  }))

  const expenseItems = EXPENSES_BARS.map((bar) => ({
    label: bar.label,
    amountLabel: formatCurrency(Number(bar.amountLabel.replace(/[^0-9]/g, ''))),
    value: bar.valueK,
    color: bar.color,
  }))

  return (
    <div className="space-y-6">
      {/* VS Code-style Centered Welcome & Overview Workspace */}
      <div className="mx-auto max-w-[960px] space-y-8 pt-2">
        {/* Top Hero Banner Card */}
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
                Manage {terms.learnerPlural.toLowerCase()}, daily attendance, fees collection, and academic records offline-first. Jump straight into any workflow below or inspect live institution analytics.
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
                onClick={() => setShowAnalytics((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
              >
                <BarChart3 className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                <span>{showAnalytics ? 'Hide Analytics' : 'View Analytics & Charts'}</span>
              </button>
            </div>
          </div>

          {/* Right-side Miniature Workspace Illustration (matching VS Code Welcome hero) */}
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
                    {totalLearners > 0 ? totalLearners.toLocaleString() : '1,240'}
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
                    onClick: () => onNavigate?.('admission'),
                  },
                  {
                    icon: CalendarCheck,
                    label: 'Mark Daily Attendance...',
                    onClick: onNavigateAttendance,
                  },
                  {
                    icon: Banknote,
                    label: 'Collect Fees & Issue Receipt...',
                    onClick: () => onNavigate?.('fees-collection'),
                  },
                  {
                    icon: BookOpen,
                    label: 'Record Exam Marks...',
                    onClick: () => onNavigate?.('exam'),
                  },
                  {
                    icon: Palette,
                    label: 'Customize Theme & Appearance...',
                    onClick: () => onNavigate?.('website-setting', { settingsTab: 'branding' }),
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
                    name: terms.learnerPlural,
                    path: `${school.shortCode} \\ Registry \\ Active Cohort`,
                    onClick: () => onNavigate?.('students'),
                  },
                  {
                    name: 'Fees Collection',
                    path: `${school.currentSession} \\ ${school.currencyCode} Ledger`,
                    onClick: () => onNavigate?.('fees-collection'),
                  },
                  {
                    name: 'Academics & Terms',
                    path: `${school.currentSession} \\ Subjects & Timetable`,
                    onClick: () => onNavigate?.('academics'),
                  },
                  {
                    name: 'Staff & HR',
                    path: `${staffCount} ${terms.instructorPlural} \\ Payroll`,
                    onClick: () => onNavigate?.('staff-hr'),
                  },
                  {
                    name: 'Reports Center',
                    path: 'Exports \\ PDF, Word & Excel',
                    onClick: () => onNavigate?.('reports'),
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
                onClick={() => onNavigate?.('website-setting', { settingsTab: 'branding' })}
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
                  onClick: () => onNavigate?.('ai-assistant'),
                },
                {
                  icon: Users,
                  title: `${terms.learnerSingular} Lifecycle & Admissions`,
                  badge: 'Core',
                  description: 'Manage applicants, promotions, and cohort transfers',
                  onClick: () => onNavigate?.('admission'),
                },
                {
                  icon: FileSpreadsheet,
                  title: 'Fees Billing & Reconciliation',
                  badge: 'Finance',
                  description: 'Issue receipts, track balances, and export fee statements',
                  onClick: () => onNavigate?.('fees-collection'),
                },
                {
                  icon: SlidersHorizontal,
                  title: 'Institution Setup & Grading Rules',
                  badge: 'Setup',
                  description: 'Configure grading plugins, roles, and academic terms',
                  onClick: () => onNavigate?.('website-setting'),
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
                onClick={() => setShowAnalytics((prev) => !prev)}
                className="inline-flex items-center gap-1 pt-0.5 text-[12px] text-[var(--color-accent)] hover:underline"
              >
                <span>{showAnalytics ? 'Hide analytics...' : 'More analytics & charts...'}</span>
                {showAnalytics ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Expandable Full Institution Analytics & Charts Section */}
      {showAnalytics && (
        <div className="space-y-4 border-t border-[var(--color-border-subtle)] pt-6">
          {/* Unified ERP Module Header */}
          <ModuleHeader
            title="Institution Analytics"
            subtitle={
              <nav aria-label="Breadcrumb">
                <ol className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
                  <li>
                    <a
                      href="#home"
                      onClick={(e) => {
                        e.preventDefault()
                        onNavigateAttendance()
                      }}
                      className="hover:text-[var(--color-ink)]"
                    >
                      Home
                    </a>
                  </li>
                  <li aria-hidden="true">&raquo;</li>
                  <li aria-current="page" className="font-medium text-[var(--color-accent)]">
                    Analytics
                  </li>
                </ol>
              </nav>
            }
            actions={
              <div className="no-print flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  aria-label="Print overview"
                  title="Print overview"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] text-[var(--color-body)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <ExportFormatMenu
                  variant="icon"
                  tooltip="Export Overview (PDF, Word, Excel, CSV)"
                  onExport={handleExportOverview}
                />
                {[
                  {
                    icon: Share2,
                    label: 'Share overview',
                    action: () => onNotice('Overview share link copied.'),
                  },
                  {
                    icon: Copy,
                    label: 'Copy summary',
                    action: () => onNotice('KPI summary copied to clipboard.'),
                  },
                  { icon: FileText, label: 'Open Attendance', action: onNavigateAttendance },
                ].map((btn) => {
                  const Icon = btn.icon
                  return (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={btn.action}
                      aria-label={btn.label}
                      title={btn.label}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] text-[var(--color-body)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )
                })}
              </div>
            }
          />

          {/* Live Term Phase Banner */}
          <TermPhaseBanner onOpenTermCenter={() => onNavigate?.('academics')} />

          {/* Top 4 KPI Cards (Shared KpiCardGrid & KpiCard) */}
          <KpiCardGrid ariaLabel="School metrics">
            <KpiCard
              label={terms.learnerPlural}
              value="150,000"
              icon={Users}
              tone="emerald"
              onClick={() => onNavigate?.('students')}
            />
            <KpiCard
              label={terms.instructorPlural}
              value="2,250"
              icon={UsersRound}
              tone="blue"
              onClick={() => onNavigate?.('staff-hr')}
            />
            <KpiCard
              label={terms.guardianLabel}
              value="5,690"
              icon={UserCheck}
              tone="amber"
              onClick={() => onNavigate?.('messaging')}
            />
            <KpiCard
              label="Earnings"
              value={formatCurrency(193000)}
              icon={Banknote}
              tone="rose"
              onClick={() => onNavigate?.('fees-collection')}
            />
          </KpiCardGrid>

      {/* Rearranged Middle Analytics Row: Earnings (5 cols) + Expenses (4 cols) + Students Donut (3 cols) */}
      <section aria-label="Financial and enrollment analytics" className="grid grid-cols-1 gap-4 @3xl:grid-cols-2 @5xl:grid-cols-12">
        <SurfaceCard className="@3xl:col-span-2 @5xl:col-span-5">
          <SurfaceCardHeader
            title="Earnings"
            onMenuClick={() => onNotice('Earnings report up to date.')}
            menuLabel="Earnings options"
          />

          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-6">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-muted)]">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
                  Total Collections
                </div>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-ink)]">
                  {formatCurrency(Number(currentEarnings.totalLabel.replace(/[^0-9]/g, '')))}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-muted)]">
                  <span className="h-2 w-2 rounded-full bg-[#EF4444]" aria-hidden="true" />
                  Fees Collection
                </div>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-ink)]">
                  {formatCurrency(Number(currentEarnings.feesLabel.replace(/[^0-9]/g, '')))}
                </p>
              </div>
            </div>

            <Select
              value={earningsPeriod}
              onValueChange={(v) => setEarningsPeriod(v as EarningsPeriod)}
            >
              <SelectTrigger aria-label="Select earnings period" className="h-7 px-2.5 text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EARNINGS_PERIODS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mt-4">
            <WaveAreaChart
              series={earningsSeries}
              primaryLabel="Total"
              secondaryLabel="Fees"
            />
          </div>
        </SurfaceCard>

        <BarComparisonCard
          title="Expenses"
          items={expenseItems}
          onMenuClick={() => onNotice('Showing Q1 2019 expense breakdown.')}
          className="@5xl:col-span-4"
        />

        <DonutBreakdownCard
          title={terms.learnerPlural}
          ariaLabel="Students gender split donut chart"
          onMenuClick={() => onNotice('150,000 total enrolled students.')}
          className="@5xl:col-span-3"
          segments={[
            {
              label: 'Female Students',
              value: 45000,
              displayValue: '45,000',
              color: '#2563EB',
            },
            {
              label: 'Male Students',
              value: 105000,
              displayValue: '1,05,000',
              color: '#F59E0B',
            },
          ]}
        />
      </section>

      {/* Rearranged Bottom Operations & Updates Row: Event Calendar + Notice Board + Website Traffic */}
      <section aria-label="Schedule, notices, and traffic" className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
        <MiniCalendarCard onMenuClick={() => onNotice('Event calendar synced.')} />

        <NoticeFeedCard
          title="Notice Board"
          items={NOTICE_BOARD_ITEMS}
          onMenuClick={() => onNavigate?.('messaging')}
        />

        <SegmentedBreakdownCard
          title="Website Traffic"
          headlineLabel="Unique Visitors"
          headlineValue="2,590"
          items={TRAFFIC_CHANNELS}
          onMenuClick={() => onNotice('Website traffic channel summary.')}
        />
      </section>
        </div>
      )}
    </div>
  )
}
