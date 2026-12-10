import { useState } from 'react'
import {
  Award,
  Banknote,
  Copy,
  Database,
  FileText,
  HardDrive,
  Printer,
  RefreshCw,
  Share2,
  UserCheck,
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
  activeStudentCount = 4,
  capacityLimit = 1000,
  onNotice,
}: OverviewDashboardProps) {
  const { school, terms, formatCurrency } = useSchoolConfig()
  const [earningsPeriod, setEarningsPeriod] = useState<EarningsPeriod>('Jan 20, 2019')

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
    <div className="space-y-4">
      {/* Unified ERP Module Header */}
      <ModuleHeader
        title="Overview"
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
                Overview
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

      {/* Compact EMP Offline Engine & Entitlements Compliance Bar */}
      <SurfaceCard
        as="section"
        padding="none"
        ariaLabel="Local engine and compliance status"
        className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
      >
        <div className="flex items-center gap-2 font-semibold text-[#15803D]">
          <Database className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
          <span>
            Offline-First Engine Ready · {school.editionScope.replace('_', ' ').toUpperCase()} (
            {school.currencyCode})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[var(--color-body)]">
          <button
            type="button"
            onClick={() => onNavigate?.('platform-ops', { platformTab: 'backups' })}
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[var(--color-accent)]"
          >
            <HardDrive className="h-3.5 w-3.5" />
            Backups &amp; FR-102 Export
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('platform-ops', { platformTab: 'cloud' })}
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[var(--color-accent)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Cloudflare R2 &amp; Sync
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('platform-ops', { platformTab: 'licensing' })}
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[var(--color-accent)]"
          >
            <Award className="h-3.5 w-3.5" />
            Licence: Perpetual ({activeStudentCount}/{capacityLimit} cap)
          </button>
        </div>
      </SurfaceCard>
    </div>
  )
}
