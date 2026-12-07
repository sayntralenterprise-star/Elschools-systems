import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { cn } from '@/lib/utils'

export interface WaveAreaSeriesPoint {
  label: string
  primary: number
  secondary: number
  subLabel?: string
  meta?: string
}

function buildSmoothLinePath(points: { x: number; y: number }[]): string {
  const first = points[0]
  if (!first) return ''
  let d = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i]
    const p1 = points[i + 1]
    if (!p0 || !p1) continue
    const midX = (p0.x + p1.x) / 2
    d += ` C ${midX.toFixed(1)} ${p0.y.toFixed(1)}, ${midX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`
  }
  return d
}

function buildSmoothAreaPath(points: { x: number; y: number }[], baselineY: number): string {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return ''
  return `${buildSmoothLinePath(points)} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`
}

interface WaveAreaChartProps {
  series: WaveAreaSeriesPoint[]
  primaryLabel?: string
  secondaryLabel?: string
  valueSuffix?: string
  valuePrefix?: string
  threshold?: number
  thresholdLabel?: string
  showLegend?: boolean
}

/** Reusable dual-series smooth wave area chart with optional threshold, legend, and hover tooltip. */
export function WaveAreaChart({
  series,
  primaryLabel = 'Total',
  secondaryLabel = 'Fees',
  valuePrefix = '$',
  valueSuffix = 'k',
  threshold,
  thresholdLabel,
  showLegend = false,
}: WaveAreaChartProps) {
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

  const mapPoints = (key: 'primary' | 'secondary') =>
    series.map((pt, i) => ({
      x: series.length <= 1 ? padLeft + plotW / 2 : padLeft + (i / (series.length - 1)) * plotW,
      y: padTop + plotH - (Math.min(100, Math.max(0, pt[key])) / 100) * plotH,
    }))

  const primaryPoints = mapPoints('primary')
  const secondaryPoints = mapPoints('secondary')
  const primaryAreaPath = buildSmoothAreaPath(primaryPoints, baselineY)
  const secondaryAreaPath = buildSmoothAreaPath(secondaryPoints, baselineY)
  const primaryLinePath = buildSmoothLinePath(primaryPoints)
  const secondaryLinePath = buildSmoothLinePath(secondaryPoints)

  const yTicks = [0, 25, 50, 75, 100]
  const activeIdx = hoveredIdx !== null ? hoveredIdx : series.length > 0 ? series.length - 1 : null
  const activePoint = activeIdx !== null ? series[activeIdx] : undefined
  const thresholdY =
    threshold !== undefined
      ? padTop + plotH - (Math.min(100, Math.max(0, threshold)) / 100) * plotH
      : null

  return (
    <div className="space-y-2.5">
      <div className="relative w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-48 w-full overflow-visible">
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
                  {tick === 0 ? '0' : `${tick}${valueSuffix}`}
                </text>
              </g>
            )
          })}

          {series.length > 1 && (
            <>
              <path d={primaryAreaPath} fill="#2563EB" fillOpacity="0.82" />
              <path d={secondaryAreaPath} fill="#DCE8FD" fillOpacity="0.9" />
              <path d={primaryLinePath} fill="none" stroke="#1D4ED8" strokeWidth="1.75" />
              <path d={secondaryLinePath} fill="none" stroke="#60A5FA" strokeWidth="1.5" />
            </>
          )}

          {thresholdY !== null && (
            <>
              <line
                x1={padLeft}
                y1={thresholdY}
                x2={width - padRight}
                y2={thresholdY}
                stroke="#F59E0B"
                strokeDasharray="4 4"
                strokeWidth="1.2"
              />
              {thresholdLabel && (
                <text
                  x={width - padRight}
                  y={thresholdY - 4}
                  textAnchor="end"
                  className="fill-[#B45309] text-[9px] font-semibold"
                >
                  {thresholdLabel}
                </text>
              )}
            </>
          )}

          {series.map((pt, i) => {
            const x =
              series.length <= 1
                ? padLeft + plotW / 2
                : padLeft + (i / (series.length - 1)) * plotW
            const pPt = primaryPoints[i]
            const sPt = secondaryPoints[i]
            const isHighlighted = activeIdx === i
            return (
              <g
                key={`${pt.label}-${i}`}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect x={x - 20} y={padTop} width={40} height={plotH} fill="transparent" />
                {isHighlighted && pPt && sPt && (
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
                    <circle
                      cx={x}
                      cy={pPt.y}
                      r="4"
                      fill="#2563EB"
                      stroke="#fff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={x}
                      cy={sPt.y}
                      r="4"
                      fill="#60A5FA"
                      stroke="#fff"
                      strokeWidth="1.5"
                    />
                  </>
                )}
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-[var(--color-muted)] text-[10px]"
                >
                  {pt.label}
                </text>
              </g>
            )
          })}
        </svg>

        {hoveredIdx !== null && activePoint && (
          <div className="pointer-events-none absolute right-2 top-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] shadow-md">
            <p className="font-semibold text-[var(--color-ink)]">
              {activePoint.subLabel ?? activePoint.label}
            </p>
            <p className="text-[#2563EB]">
              {primaryLabel}: {valuePrefix}
              {activePoint.primary}
              {valueSuffix}
            </p>
            <p className="text-[var(--color-muted)]">
              {secondaryLabel}: {valuePrefix}
              {activePoint.secondary}
              {valueSuffix}
            </p>
            {activePoint.meta && (
              <p className="mt-0.5 text-[10px] text-[var(--color-muted)]">{activePoint.meta}</p>
            )}
          </div>
        )}
      </div>

      {showLegend && activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[var(--color-ink)]">
              {activePoint.subLabel ?? activePoint.label}
            </span>
            <span className="font-semibold text-[#2563EB]">
              {primaryLabel}: {valuePrefix}
              {activePoint.primary}
              {valueSuffix}
            </span>
            <span className="font-medium text-[var(--color-body)]">
              {secondaryLabel}: {valuePrefix}
              {activePoint.secondary}
              {valueSuffix}
            </span>
            {activePoint.meta && (
              <span className="text-[var(--color-muted)]">{activePoint.meta}</span>
            )}
          </div>
          <div className="flex items-center gap-3 text-[10px] text-[var(--color-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
              {primaryLabel}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#60A5FA]" aria-hidden="true" />
              {secondaryLabel}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

export interface BarComparisonItem {
  label: string
  amountLabel: string
  value: number
  color: string
}

interface BarComparisonCardProps {
  title: string
  items: BarComparisonItem[]
  maxValue?: number
  yTicks?: string[]
  onMenuClick?: () => void
  className?: string
}

/** Shared vertical bar comparison card (e.g. quarterly Expenses or monthly disbursement comparisons). */
export function BarComparisonCard({
  title,
  items,
  maxValue = 150,
  yTicks = ['150k', '125k', '100k', '75k', '50k', '25k'],
  onMenuClick,
  className,
}: BarComparisonCardProps) {
  return (
    <SurfaceCard className={className}>
      <SurfaceCardHeader title={title} onMenuClick={onMenuClick} />

      <div className="mt-4 grid grid-cols-1 gap-2.5 @xs:grid-cols-3">
        {items.map((bar) => (
          <div key={bar.label} className="min-w-0">
            <p className="truncate text-[11px] text-[var(--color-muted)]">{bar.label}</p>
            <p className="mt-0.5 truncate text-xs font-bold tabular-nums text-[var(--color-ink)]">
              {bar.amountLabel}
            </p>
            <div className="mt-1.5 h-1 w-8 rounded-full" style={{ backgroundColor: bar.color }} />
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-end gap-3">
        <div className="flex h-36 flex-col justify-between text-right text-[10px] text-[var(--color-muted)]">
          {yTicks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <div
          className="grid h-36 flex-1 items-end gap-3 border-b border-l border-[var(--color-border-subtle)] px-3 pt-2"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))` }}
        >
          {items.map((bar) => (
            <div key={bar.label} className="flex h-full items-end justify-center">
              <div
                title={`${bar.label}: ${bar.amountLabel}`}
                className="w-full max-w-[34px] rounded-t-xs transition-opacity hover:opacity-85"
                style={{
                  height: `${Math.min(100, Math.max(0, (bar.value / maxValue) * 100))}%`,
                  backgroundColor: bar.color,
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </SurfaceCard>
  )
}

export interface DonutSegment {
  label: string
  value: number
  displayValue: string
  color: string
}

interface DonutBreakdownCardProps {
  title: string
  segments: [DonutSegment, DonutSegment]
  ariaLabel?: string
  onMenuClick?: () => void
  className?: string
}

/** Shared two-segment donut summary card (used for student gender split and cohort ratios). */
export function DonutBreakdownCard({
  title,
  segments,
  ariaLabel = 'Distribution donut chart',
  onMenuClick,
  className,
}: DonutBreakdownCardProps) {
  const size = 148
  const stroke = 20
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const total = Math.max(1, segments[0].value + segments[1].value)
  const firstRatio = segments[0].value / total
  const firstLen = circumference * firstRatio
  const secondLen = circumference * (1 - firstRatio)

  return (
    <SurfaceCard className={cn('flex flex-col justify-between', className)}>
      <SurfaceCardHeader title={title} onMenuClick={onMenuClick} />

      <div className="flex items-center justify-center py-2">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel}>
          <g transform={`rotate(-110 ${size / 2} ${size / 2})`}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segments[1].color}
              strokeWidth={stroke}
              strokeDasharray={`${Math.max(0, secondLen - 3)} ${circumference}`}
              strokeDashoffset={-firstLen}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segments[0].color}
              strokeWidth={stroke}
              strokeDasharray={`${Math.max(0, firstLen - 3)} ${circumference}`}
              strokeDashoffset={0}
            />
          </g>
        </svg>
      </div>

      <div className="grid grid-cols-2 divide-x divide-[var(--color-border-subtle)] pt-2">
        <div className="pr-3">
          <div className="mb-1.5 h-1 w-7 rounded-full" style={{ backgroundColor: segments[0].color }} />
          <p className="text-[11px] text-[var(--color-muted)]">{segments[0].label}</p>
          <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-ink)]">
            {segments[0].displayValue}
          </p>
        </div>
        <div className="pl-4">
          <div className="mb-1.5 h-1 w-7 rounded-full" style={{ backgroundColor: segments[1].color }} />
          <p className="text-[11px] text-[var(--color-muted)]">{segments[1].label}</p>
          <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-ink)]">
            {segments[1].displayValue}
          </p>
        </div>
      </div>
    </SurfaceCard>
  )
}

export interface SegmentedBreakdownItem {
  name: string
  count?: string
  percent: number
  color: string
}

interface SegmentedBreakdownCardProps {
  title: string
  headlineLabel?: string
  headlineValue?: string
  items: readonly SegmentedBreakdownItem[]
  onMenuClick?: () => void
  className?: string
}

/** Shared stacked multi-segment horizontal bar + breakdown list (used on Overview & Reports). */
export function SegmentedBreakdownCard({
  title,
  headlineLabel,
  headlineValue,
  items,
  onMenuClick,
  className,
}: SegmentedBreakdownCardProps) {
  return (
    <SurfaceCard className={className}>
      <SurfaceCardHeader title={title} onMenuClick={onMenuClick} />

      {(headlineLabel || headlineValue) && (
        <div className="mt-3">
          {headlineLabel && <p className="text-[11px] text-[var(--color-muted)]">{headlineLabel}</p>}
          {headlineValue && (
            <p className="mt-0.5 text-lg font-bold tabular-nums text-[var(--color-ink)]">
              {headlineValue}
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
        {items.map((item) => (
          <div
            key={item.name}
            style={{ width: `${item.percent}%`, backgroundColor: item.color }}
            title={`${item.name}: ${item.percent}%`}
          />
        ))}
      </div>

      <ul className="mt-4 divide-y divide-[var(--color-border-subtle)]">
        {items.map((item) => (
          <li key={item.name} className="flex items-center justify-between gap-2 py-2.5 text-xs">
            <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--color-body)]">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span className="truncate">{item.name}</span>
            </span>
            <div className="flex shrink-0 items-center gap-3">
              {item.count !== undefined && (
                <span className="font-semibold tabular-nums text-[var(--color-ink)]">
                  {item.count}
                </span>
              )}
              <span className="w-9 text-right tabular-nums text-[var(--color-muted)]">
                {item.percent}%
              </span>
            </div>
          </li>
        ))}
      </ul>
    </SurfaceCard>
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

interface MiniCalendarCardProps {
  title?: string
  initialYear?: number
  initialMonth?: number
  initialSelectedDay?: number
  dayEventNote?: string
  onMenuClick?: () => void
  className?: string
}

/** Shared interactive event calendar card with Day / Week / Month views. */
export function MiniCalendarCard({
  title = 'Event Calendar',
  initialYear = 2025,
  initialMonth = 11,
  initialSelectedDay = 29,
  dayEventNote = 'Science Department assembly scheduled at 10:00 AM.',
  onMenuClick,
  className,
}: MiniCalendarCardProps) {
  const [calendarMode, setCalendarMode] = useState<'Day' | 'Week' | 'Month'>('Month')
  const [calendarDate, setCalendarDate] = useState<{ year: number; month: number }>({
    year: initialYear,
    month: initialMonth,
  })
  const [selectedDay, setSelectedDay] = useState<number>(initialSelectedDay)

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

  return (
    <SurfaceCard className={className}>
      <SurfaceCardHeader title={title} onMenuClick={onMenuClick} />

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
            {MONTH_NAMES[calendarDate.month]} {selectedDay}, {calendarDate.year} ({calendarMode}{' '}
            view)
          </p>
          <p className="mt-1">{dayEventNote}</p>
        </div>
      )}
    </SurfaceCard>
  )
}

export interface NoticeFeedItem {
  id: string
  date: string
  badgeColor: string
  title: string
  author: string
  timeAgo: string
}

interface NoticeFeedListProps {
  items: readonly NoticeFeedItem[]
  variant?: 'compact' | 'card'
  className?: string
}

/** Shared notice feed item list used in Overview's Notice Board and CommunicationModule. */
export function NoticeFeedList({ items, variant = 'compact', className }: NoticeFeedListProps) {
  if (variant === 'card') {
    return (
      <div className={cn('space-y-3', className)}>
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4"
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
    )
  }

  return (
    <div className={cn('mt-3 max-h-60 space-y-4 overflow-y-auto pr-2', className)}>
      {items.map((item) => (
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
  )
}

interface NoticeFeedCardProps {
  title?: string
  items: readonly NoticeFeedItem[]
  onMenuClick?: () => void
  className?: string
}

/** Shared Notice Board surface card wrapping SurfaceCardHeader + NoticeFeedList. */
export function NoticeFeedCard({
  title = 'Notice Board',
  items,
  onMenuClick,
  className,
}: NoticeFeedCardProps) {
  return (
    <SurfaceCard className={className}>
      <SurfaceCardHeader title={title} onMenuClick={onMenuClick} />
      <NoticeFeedList items={items} variant="compact" />
    </SurfaceCard>
  )
}

export const CHART_PALETTE = [
  '#2563EB',
  '#2DD4BF',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#10B981',
  '#0EA5E9',
  '#F97316',
] as const

export interface PieSliceItem {
  id: string
  label: string
  sublabel?: string
  value: number
  displayValue: string
  deltaLabel?: string
  deltaPositive?: boolean
  color: string
}

interface PieBreakdownChartProps {
  items: readonly PieSliceItem[]
  ariaLabel?: string
  className?: string
}

/** Interactive SVG pie chart paired with synchronized breakdown legend rows. */
export function PieBreakdownChart({
  items,
  ariaLabel = 'Distribution pie chart',
  className,
}: PieBreakdownChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  if (items.length === 0) return null

  const size = 188
  const cx = size / 2
  const cy = size / 2
  const radius = 78
  const total = Math.max(
    1,
    items.reduce((sum, item) => sum + Math.max(0, item.value), 0)
  )

  let startAngle = -Math.PI / 2
  const slices = items.map((item, idx) => {
    const portion = Math.max(0, item.value) / total
    const sweep = portion * Math.PI * 2
    const endAngle = startAngle + sweep
    const midAngle = startAngle + sweep / 2
    const x1 = cx + radius * Math.cos(startAngle)
    const y1 = cy + radius * Math.sin(startAngle)
    const x2 = cx + radius * Math.cos(endAngle)
    const y2 = cy + radius * Math.sin(endAngle)
    const largeArc = sweep > Math.PI ? 1 : 0
    const path = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
    startAngle = endAngle
    return {
      item,
      idx,
      path,
      dx: Math.cos(midAngle) * 5,
      dy: Math.sin(midAngle) * 5,
    }
  })

  const activeSlice = hoveredIdx !== null ? items[hoveredIdx] : items[0]

  return (
    <div className={cn('grid grid-cols-1 items-center gap-5 sm:grid-cols-12', className)}>
      <div className="flex flex-col items-center justify-center sm:col-span-5">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaLabel}
          className="overflow-visible"
        >
          {slices.length === 1 ? (
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill={slices[0]!.item.color}
              stroke="#ffffff"
              strokeWidth="2"
              onMouseEnter={() => setHoveredIdx(0)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer transition-opacity"
            />
          ) : (
            slices.map(({ item, idx, path, dx, dy }) => {
              const isHovered = hoveredIdx === idx
              const isDimmed = hoveredIdx !== null && hoveredIdx !== idx
              return (
                <path
                  key={item.id}
                  d={path}
                  fill={item.color}
                  stroke="#ffffff"
                  strokeWidth="2"
                  transform={isHovered ? `translate(${dx.toFixed(1)}, ${dy.toFixed(1)})` : undefined}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={cn(
                    'cursor-pointer transition-all duration-150',
                    isDimmed && 'opacity-70'
                  )}
                >
                  <title>
                    {item.label}: {item.displayValue}
                  </title>
                </path>
              )
            })
          )}
        </svg>

        {activeSlice && (
          <div className="mt-2 flex items-center gap-1.5 rounded-full bg-[var(--color-surface-stripe)] px-3 py-1 text-[11px]">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: activeSlice.color }}
              aria-hidden="true"
            />
            <span className="font-semibold text-[var(--color-ink)]">{activeSlice.label}</span>
            <span className="font-bold tabular-nums text-[var(--color-ink)]">
              {activeSlice.displayValue}
            </span>
          </div>
        )}
      </div>

      <ul className="divide-y divide-[var(--color-border-subtle)] sm:col-span-7">
        {items.map((item, idx) => {
          const isHovered = hoveredIdx === idx
          return (
            <li
              key={item.id}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={cn(
                'flex items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-2 text-xs transition-colors',
                isHovered && 'bg-[var(--color-surface-stripe)]'
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--color-ink)]">{item.label}</p>
                  {item.sublabel && (
                    <p className="truncate text-[10px] text-[var(--color-muted)]">{item.sublabel}</p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {item.deltaLabel && (
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                      item.deltaPositive
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#FEE2E2] text-[#B91C1C]'
                    )}
                  >
                    {item.deltaLabel}
                  </span>
                )}
                <span className="font-bold tabular-nums text-[var(--color-ink)]">
                  {item.displayValue}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
