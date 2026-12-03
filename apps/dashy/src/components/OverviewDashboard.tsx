import { useMemo, useState } from 'react'
import {
  Award,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Download,
  FileText,
  HardDrive,
  MoreHorizontal,
  Printer,
  RefreshCw,
  Share2,
  UserCheck,
  Users,
  UsersRound,
} from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  EARNINGS_BY_PERIOD,
  EARNINGS_PERIODS,
  EXPENSES_BARS,
  NOTICE_BOARD_ITEMS,
  TRAFFIC_CHANNELS,
  type EarningsPeriod,
  type EarningsPoint,
} from '@/data/mockOverview'
import type { SidebarItemId } from '@/data/mockAttendance'
import type { NavigationOptions } from '@/components/Topbar'
import { cn } from '@/lib/utils'

interface OverviewDashboardProps {
  onNavigateAttendance: () => void
  onNavigate?: (id: SidebarItemId, options?: NavigationOptions) => void
  activeStudentCount?: number
  capacityLimit?: number
  onNotice: (message: string) => void
}

function buildSmoothAreaPath(
  points: { x: number; y: number }[],
  baselineY: number
): string {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return ''
  let d = `M ${first.x} ${first.y}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i]
    const p1 = points[i + 1]
    if (!p0 || !p1) continue
    const midX = (p0.x + p1.x) / 2
    d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`
  }
  d += ` L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`
  return d
}

function EarningsWaveChart({ series }: { series: EarningsPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const width = 460
  const height = 190
  const padLeft = 36
  const padRight = 14
  const padTop = 14
  const padBottom = 28
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom
  const baselineY = padTop + plotH

  const mapPoints = (key: 'totalCollections' | 'feesCollection') =>
    series.map((pt, i) => ({
      x: padLeft + (i / (series.length - 1)) * plotW,
      y: padTop + plotH - (pt[key] / 100) * plotH,
    }))

  const totalPoints = mapPoints('totalCollections')
  const feesPoints = mapPoints('feesCollection')
  const totalPath = buildSmoothAreaPath(totalPoints, baselineY)
  const feesPath = buildSmoothAreaPath(feesPoints, baselineY)

  const yTicks = [0, 25, 50, 75, 100]

  const hoveredPoint = hoveredIdx !== null ? series[hoveredIdx] : undefined

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-48 w-full overflow-visible">
        {/* Horizontal grid lines */}
        {yTicks.map((tick) => {
          const y = padTop + plotH - (tick / 100) * plotH
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--color-border-subtle)"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[var(--color-muted)] text-[10px]"
              >
                {tick === 0 ? '0' : `${tick}k`}
              </text>
            </g>
          )
        })}

        {/* Total Collections (deep blue) */}
        <path d={totalPath} fill="#2563EB" fillOpacity="0.88" />
        {/* Fees Collection (soft light blue foreground wave) */}
        <path d={feesPath} fill="#DCE8FD" fillOpacity="0.92" />

        {/* X-axis labels and hover targets */}
        {series.map((pt, i) => {
          const x = padLeft + (i / (series.length - 1)) * plotW
          const tPt = totalPoints[i]
          const fPt = feesPoints[i]
          return (
            <g
              key={pt.day}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect x={x - 20} y={padTop} width={40} height={plotH} fill="transparent" />
              {hoveredIdx === i && tPt && fPt && (
                <>
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={baselineY}
                    stroke="var(--color-accent)"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle cx={x} cy={tPt.y} r="4" fill="#2563EB" stroke="#fff" strokeWidth="1.5" />
                  <circle cx={x} cy={fPt.y} r="4" fill="#60A5FA" stroke="#fff" strokeWidth="1.5" />
                </>
              )}
              <text
                x={x}
                y={height - 6}
                textAnchor="middle"
                className="fill-[var(--color-muted)] text-[10px]"
              >
                {pt.day}
              </text>
            </g>
          )
        })}
      </svg>

      {hoveredPoint && (
        <div className="pointer-events-none absolute right-2 top-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] shadow-md">
          <p className="font-semibold text-[var(--color-ink)]">{hoveredPoint.day}</p>
          <p className="text-[#2563EB]">Total: ${hoveredPoint.totalCollections}k</p>
          <p className="text-[var(--color-muted)]">Fees: ${hoveredPoint.feesCollection}k</p>
        </div>
      )}
    </div>
  )
}

function StudentsDonutChart() {
  const size = 148
  const stroke = 20
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  // 45,000 female (30%) vs 105,000 male (70%)
  const femaleRatio = 0.3
  const femaleLen = circumference * femaleRatio
  const maleLen = circumference * (1 - femaleRatio)

  return (
    <div className="flex items-center justify-center py-2">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Students gender split donut chart">
        <g transform={`rotate(-110 ${size / 2} ${size / 2})`}>
          {/* Male Students (Amber) */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F59E0B"
            strokeWidth={stroke}
            strokeDasharray={`${maleLen - 3} ${circumference}`}
            strokeDashoffset={-femaleLen}
          />
          {/* Female Students (Blue) */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#2563EB"
            strokeWidth={stroke}
            strokeDasharray={`${femaleLen - 3} ${circumference}`}
            strokeDashoffset={0}
          />
        </g>
      </svg>
    </div>
  )
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export function OverviewDashboard({
  onNavigateAttendance,
  onNavigate,
  activeStudentCount = 4,
  capacityLimit = 1000,
  onNotice,
}: OverviewDashboardProps) {
  const { school, terms, gradingPlugin, formatCurrency } = useSchoolConfig()
  const [earningsPeriod, setEarningsPeriod] = useState<EarningsPeriod>('Jan 20, 2019')
  const [calendarMode, setCalendarMode] = useState<'Day' | 'Week' | 'Month'>('Month')
  const [calendarDate, setCalendarDate] = useState<{ year: number; month: number }>({
    year: 2025,
    month: 11, // December (0-indexed)
  })
  const [selectedDay, setSelectedDay] = useState<number>(29)

  const currentEarnings = EARNINGS_BY_PERIOD[earningsPeriod]

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(calendarDate.year, calendarDate.month, 1).getDay()
    const daysInMonth = new Date(calendarDate.year, calendarDate.month + 1, 0).getDate()
    const daysInPrevMonth = new Date(calendarDate.year, calendarDate.month, 0).getDate()

    const cells: { day: number; inCurrentMonth: boolean }[] = []

    for (let i = firstDayOfMonth - 1; i >= 0; i -= 1) {
      cells.push({ day: daysInPrevMonth - i, inCurrentMonth: false })
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ day: d, inCurrentMonth: true })
    }
    const remaining = 35 - cells.length > 0 ? 35 - cells.length : 42 - cells.length
    for (let d = 1; d <= Math.max(0, remaining); d += 1) {
      cells.push({ day: d, inCurrentMonth: false })
    }
    return cells.slice(0, 35)
  }, [calendarDate])

  const stepMonth = (delta: number) => {
    setCalendarDate((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  const handleExportOverviewCsv = () => {
    const lines = [
      'Metric,Value',
      'Students,150000',
      'Teachers,2250',
      'Parents,5690',
      'Earnings,$193000',
    ].join('\n')
    const blob = new Blob([lines], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'lmstick-overview-summary.csv'
    link.click()
    URL.revokeObjectURL(url)
    onNotice('Downloaded Overview summary CSV.')
  }

  const kpiCards = [
    {
      label: terms.learnerPlural,
      value: '150000',
      icon: Users,
      bg: 'bg-[#DCFCE7]',
      fg: 'text-[#16A34A]',
    },
    {
      label: terms.instructorPlural,
      value: '2250',
      icon: UsersRound,
      bg: 'bg-[#DBEAFE]',
      fg: 'text-[#2563EB]',
    },
    {
      label: terms.guardianLabel,
      value: '5690',
      icon: UserCheck,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#D97706]',
    },
    {
      label: 'Earnings',
      value: formatCurrency(193000),
      icon: Banknote,
      bg: 'bg-[#FEE2E2]',
      fg: 'text-[#DC2626]',
    },
  ] as const

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
              {school.schoolName} · Overview
            </h1>
            <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
              {gradingPlugin.name}
            </span>
          </div>
          <nav aria-label="Breadcrumb" className="mt-1">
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
        </div>

        <div className="no-print flex items-center gap-1.5">
          {[
            { icon: Printer, label: 'Print overview', action: () => window.print() },
            { icon: Download, label: 'Download overview CSV', action: handleExportOverviewCsv },
            { icon: Share2, label: 'Share overview', action: () => onNotice('Overview share link copied.') },
            { icon: Copy, label: 'Copy summary', action: () => onNotice('KPI summary copied to clipboard.') },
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
      </div>

      {/* Top 4 KPI Cards */}
      <section aria-label="School metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4"
            >
              <div className={cn('flex h-12 w-12 items-center justify-center rounded-full', card.bg, card.fg)}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-[var(--color-muted)]">{card.label}</p>
                <p className="mt-1 text-lg font-bold tracking-tight text-[var(--color-ink)]">
                  {card.value}
                </p>
              </div>
            </div>
          )
        })}
      </section>

      {/* Middle Row: Earnings + Expenses + Students */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Earnings */}
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Earnings</h2>
            <button
              type="button"
              aria-label="Earnings options"
              onClick={() => onNotice('Earnings report up to date.')}
              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-6">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-muted)]">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
                  Total Collections
                </div>
                <p className="mt-0.5 text-sm font-bold text-[var(--color-ink)]">
                  {formatCurrency(Number(currentEarnings.totalLabel.replace(/[^0-9]/g, '')))}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-muted)]">
                  <span className="h-2 w-2 rounded-full bg-[#EF4444]" aria-hidden="true" />
                  Fees Collection
                </div>
                <p className="mt-0.5 text-sm font-bold text-[var(--color-ink)]">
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
            <EarningsWaveChart series={currentEarnings.series} />
          </div>
        </div>

        {/* Expenses */}
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 xl:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Expenses</h2>
            <button
              type="button"
              aria-label="Expenses options"
              onClick={() => onNotice('Showing Q1 2019 expense breakdown.')}
              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {EXPENSES_BARS.map((bar) => (
              <div key={bar.label}>
                <p className="text-[10px] text-[var(--color-muted)]">{bar.label}</p>
                <p className="mt-0.5 text-xs font-bold text-[var(--color-ink)]">
                  {formatCurrency(Number(bar.amountLabel.replace(/[^0-9]/g, '')))}
                </p>
                <div
                  className="mt-1.5 h-1 w-8 rounded-full"
                  style={{ backgroundColor: bar.color }}
                />
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-end gap-3">
            <div className="flex h-36 flex-col justify-between text-right text-[10px] text-[var(--color-muted)]">
              <span>150k</span>
              <span>125k</span>
              <span>100k</span>
              <span>75k</span>
              <span>50k</span>
              <span>25k</span>
            </div>
            <div className="grid h-36 flex-1 grid-cols-3 items-end gap-3 border-b border-l border-[var(--color-border-subtle)] px-3 pt-2">
              {EXPENSES_BARS.map((bar) => (
                <div key={bar.label} className="flex h-full items-end justify-center">
                  <div
                    title={`${bar.label}: ${bar.amountLabel}`}
                    className="w-full max-w-[34px] rounded-t-xs transition-opacity hover:opacity-85"
                    style={{
                      height: `${(bar.valueK / 150) * 100}%`,
                      backgroundColor: bar.color,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Students Donut */}
        <div className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 xl:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Students</h2>
            <button
              type="button"
              aria-label="Students options"
              onClick={() => onNotice('150,000 total enrolled students.')}
              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <StudentsDonutChart />

          <div className="grid grid-cols-2 divide-x divide-[var(--color-border-subtle)] pt-2">
            <div className="pr-3">
              <div className="mb-1.5 h-1 w-7 rounded-full bg-[#2563EB]" />
              <p className="text-[11px] text-[var(--color-muted)]">Female Students</p>
              <p className="mt-0.5 text-sm font-bold text-[var(--color-ink)]">45,000</p>
            </div>
            <div className="pl-4">
              <div className="mb-1.5 h-1 w-7 rounded-full bg-[#F59E0B]" />
              <p className="text-[11px] text-[var(--color-muted)]">Male Students</p>
              <p className="mt-0.5 text-sm font-bold text-[var(--color-ink)]">1,05,000</p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Row: Event Calendar + Website Traffic + Notice Board */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Event Calendar */}
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Event Calendar</h2>
            <button
              type="button"
              aria-label="Calendar options"
              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between">
            <p className="text-xs font-semibold text-[var(--color-ink)]">
              {MONTH_NAMES[calendarDate.month]} {calendarDate.year}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => stepMonth(-1)}
                className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => stepMonth(1)}
                className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Day / Week / Month Segmented Pill */}
          <div className="mt-3 flex justify-center">
            <div className="inline-flex rounded-full bg-[var(--color-surface-muted)] p-0.5">
              {(['Day', 'Week', 'Month'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCalendarMode(mode)}
                  className={cn(
                    'rounded-full px-3.5 py-1 text-[11px] font-medium transition-colors',
                    calendarMode === mode
                      ? 'bg-[#EC1D63] text-white'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {calendarMode === 'Month' ? (
            <div className="mt-3">
              <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-[var(--color-ink)]">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="py-1.5">
                    {wd}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 text-center text-[11px]">
                {calendarCells.map((cell, idx) => {
                  const isSelected = cell.inCurrentMonth && cell.day === selectedDay
                  return (
                    <button
                      key={`${idx}-${cell.day}`}
                      type="button"
                      disabled={!cell.inCurrentMonth}
                      onClick={() => cell.inCurrentMonth && setSelectedDay(cell.day)}
                      className={cn(
                        'mx-auto flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] transition-colors',
                        !cell.inCurrentMonth && 'text-[var(--color-muted)]/40',
                        cell.inCurrentMonth &&
                          !isSelected &&
                          'text-[var(--color-body)] hover:bg-[var(--color-surface-muted)]',
                        isSelected && 'bg-[#FEF3C7] font-semibold text-[#D97706]'
                      )}
                    >
                      {cell.day}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-4 text-center text-xs text-[var(--color-muted)]">
              <p className="font-semibold text-[var(--color-ink)]">
                {MONTH_NAMES[calendarDate.month]} {selectedDay}, {calendarDate.year} ({calendarMode} view)
              </p>
              <p className="mt-1">Science Department assembly scheduled at 10:00 AM.</p>
            </div>
          )}
        </div>

        {/* Website Traffic */}
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Website Traffic</h2>
            <button
              type="button"
              aria-label="Website traffic options"
              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3">
            <p className="text-[11px] text-[var(--color-muted)]">Unique Visitors</p>
            <p className="mt-0.5 text-lg font-bold text-[var(--color-ink)]">2,590</p>
          </div>

          {/* Multi-segment bar */}
          <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
            {TRAFFIC_CHANNELS.map((ch) => (
              <div
                key={ch.name}
                style={{ width: `${ch.percent}%`, backgroundColor: ch.color }}
                title={`${ch.name}: ${ch.percent}%`}
              />
            ))}
          </div>

          <ul className="mt-4 divide-y divide-[var(--color-border-subtle)]">
            {TRAFFIC_CHANNELS.map((ch) => (
              <li key={ch.name} className="flex items-center justify-between py-2.5 text-xs">
                <span className="flex items-center gap-2 font-medium text-[var(--color-body)]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: ch.color }}
                    aria-hidden="true"
                  />
                  {ch.name}
                </span>
                <span className="font-semibold text-[var(--color-ink)]">{ch.count}</span>
                <span className="w-9 text-right text-[var(--color-muted)]">{ch.percent}%</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Notice Board */}
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Notice Board</h2>
            <button
              type="button"
              aria-label="Notice board options"
              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 max-h-60 space-y-4 overflow-y-auto pr-2">
            {NOTICE_BOARD_ITEMS.map((item) => (
              <article
                key={item.id}
                className="border-b border-[var(--color-border-subtle)] pb-3 last:border-b-0 last:pb-0"
              >
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
                  style={{ backgroundColor: item.badgeColor }}
                >
                  {item.date}
                </span>
                <h3 className="mt-1.5 text-xs font-semibold text-[var(--color-ink)]">{item.title}</h3>
                <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                  {item.author} / {item.timeAgo}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Compact EMP Offline Engine & Entitlements Compliance Bar */}
      <section
        aria-label="Local engine and compliance status"
        className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-3.5 text-xs"
      >
        <div className="flex items-center gap-2 font-semibold text-[#15803D]">
          <Database className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
          <span>
            Offline-First Engine Ready · {school.editionScope.replace('_', ' ').toUpperCase()} ({school.currencyCode})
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
      </section>
    </div>
  )
}
