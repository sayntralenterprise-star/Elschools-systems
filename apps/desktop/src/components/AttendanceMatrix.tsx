import { CalendarDays } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PERIOD_OPTIONS } from '@/data/mockAttendance'
import { cn } from '@/lib/utils'
import {
  MONTHS,
  type AttendanceCode,
  type AttendanceFilter,
  type AttendanceYearMatrix,
  type MonthName,
} from '@/types/attendance'

interface AttendanceMatrixProps {
  matrix: AttendanceYearMatrix
  selectedYear: number
  selectedMonth: MonthName
  selectedPeriodLabel: string
  onPeriodChange: (label: string) => void
  filter: AttendanceFilter
  onFilterChange: (filter: AttendanceFilter) => void
  searchQuery: string
}

const CODE_STYLES: Record<AttendanceCode, string> = {
  P: 'text-[var(--color-accent)]',
  L: 'text-[var(--color-ink)] font-semibold',
  A: 'text-[var(--color-danger)] font-medium',
  H: 'text-[var(--color-holiday)]',
}

const FILTER_OPTIONS: { value: Exclude<AttendanceFilter, 'ALL'>; label: string }[] = [
  { value: 'P', label: 'Present' },
  { value: 'A', label: 'Absent' },
  { value: 'L', label: 'Late' },
]

export function AttendanceMatrix({
  matrix,
  selectedMonth,
  selectedPeriodLabel,
  onPeriodChange,
  filter,
  onFilterChange,
  searchQuery,
}: AttendanceMatrixProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase()

  const visibleMonths = normalizedQuery
    ? MONTHS.filter((m) => m.toLowerCase().includes(normalizedQuery))
    : [...MONTHS]

  const isCodeQuery =
    normalizedQuery === 'p' ||
    normalizedQuery === 'l' ||
    normalizedQuery === 'a' ||
    normalizedQuery === 'h' ||
    normalizedQuery === 'present' ||
    normalizedQuery === 'late' ||
    normalizedQuery === 'absent' ||
    normalizedQuery === 'holiday'

  const effectiveMonths = visibleMonths.length > 0 && !isCodeQuery ? visibleMonths : [...MONTHS]

  const allDays = Array.from({ length: 31 }, (_, i) => i + 1)
  const dayNumberQuery = /^\d+$/.test(normalizedQuery) ? Number(normalizedQuery) : null
  const visibleDays =
    dayNumberQuery !== null && dayNumberQuery >= 1 && dayNumberQuery <= 31
      ? allDays.filter((d) => String(d).includes(normalizedQuery))
      : allDays

  const codeMatchFromSearch: AttendanceCode | null =
    normalizedQuery === 'p' || normalizedQuery === 'present'
      ? 'P'
      : normalizedQuery === 'l' || normalizedQuery === 'late'
        ? 'L'
        : normalizedQuery === 'a' || normalizedQuery === 'absent'
          ? 'A'
          : normalizedQuery === 'h' || normalizedQuery === 'holiday'
            ? 'H'
            : null

  return (
    <div className="space-y-4">
      {/* Legend & Filter Controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--color-ink)]">
          <span>
            Present: <span className="font-semibold text-[var(--color-accent)]">P</span>
          </span>
          <span>
            Late: <span className="font-semibold text-[var(--color-ink)]">L</span>
          </span>
          <span>
            Absent: <span className="font-semibold text-[var(--color-danger)]">A</span>
          </span>
          <span>
            Holiday: <span className="font-semibold text-[var(--color-holiday)]">H</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Interactive Radio Filter */}
          <div
            role="radiogroup"
            aria-label="Highlight attendance status"
            className="flex items-center gap-3"
          >
            {FILTER_OPTIONS.map((option) => {
              const isSelected = filter === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onFilterChange(isSelected ? 'ALL' : option.value)}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--color-body)] transition-colors hover:text-[var(--color-ink)]"
                >
                  <span
                    className={cn(
                      'flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors',
                      isSelected
                        ? 'border-[var(--color-accent)]'
                        : 'border-[var(--color-muted)]'
                    )}
                    aria-hidden="true"
                  >
                    {isSelected && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
                    )}
                  </span>
                  <span className={cn(isSelected && 'font-medium text-[var(--color-ink)]')}>
                    {option.label}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Period Selector */}
          <Select value={selectedPeriodLabel} onValueChange={onPeriodChange}>
            <SelectTrigger aria-label="Select month and year">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-[var(--color-muted)]" aria-hidden="true" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              {PERIOD_OPTIONS.map((period) => (
                <SelectItem key={period.label} value={period.label}>
                  {period.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 31 x 12 Attendance Matrix Table */}
      <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
        <table className="w-full table-fixed border-collapse text-center text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
              <th
                scope="col"
                className="w-12 bg-[var(--color-surface)] px-1.5 py-2.5 text-left text-[11px] font-semibold text-[var(--color-ink)]"
              >
                Day
              </th>
              {effectiveMonths.map((month) => {
                const isSelectedMonth = month === selectedMonth
                return (
                  <th
                    key={month}
                    scope="col"
                    title={month}
                    className={cn(
                      'px-1 py-2.5 text-[11px] font-semibold text-[var(--color-ink)]',
                      isSelectedMonth && 'bg-[var(--color-accent-soft)]/50 text-[var(--color-accent)]'
                    )}
                  >
                    {month.slice(0, 3)}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {visibleDays.length === 0 ? (
              <tr>
                <td
                  colSpan={effectiveMonths.length + 1}
                  className="px-4 py-8 text-center text-xs text-[var(--color-muted)]"
                >
                  No attendance rows match "{searchQuery}".
                </td>
              </tr>
            ) : (
              visibleDays.map((day, idx) => (
                <tr
                  key={day}
                  className={cn(
                    'border-b border-[var(--color-border-subtle)] last:border-b-0',
                    idx % 2 === 0
                      ? 'bg-[var(--color-surface-stripe)]'
                      : 'bg-[var(--color-surface)]'
                  )}
                >
                  <th
                    scope="row"
                    className={cn(
                      'px-1.5 py-2 text-left text-[11px] font-medium tabular-nums text-[var(--color-muted)]',
                      idx % 2 === 0
                        ? 'bg-[var(--color-surface-stripe)]'
                        : 'bg-[var(--color-surface)]'
                    )}
                  >
                    {day}
                  </th>
                  {effectiveMonths.map((month) => {
                    const code = matrix[month]?.[day] ?? null
                    const isSelectedMonth = month === selectedMonth

                    const activeHighlightCode = codeMatchFromSearch ?? (filter !== 'ALL' ? filter : null)
                    const isDimmed =
                      activeHighlightCode !== null && code !== null && code !== activeHighlightCode

                    return (
                      <td
                        key={`${month}-${day}`}
                        className={cn(
                          'px-1 py-2 text-[11px] transition-opacity',
                          isSelectedMonth && 'bg-[var(--color-accent-soft)]/30',
                          code ? CODE_STYLES[code] : 'text-[var(--color-muted)]/40',
                          isDimmed && 'opacity-20'
                        )}
                      >
                        {code ?? '—'}
                      </td>
                    )
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
