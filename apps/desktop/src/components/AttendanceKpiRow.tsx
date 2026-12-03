import { SquareCheckBig } from 'lucide-react'
import type { AttendanceSummary } from '@/types/attendance'

interface AttendanceKpiRowProps {
  summary: AttendanceSummary
}

export function AttendanceKpiRow({ summary }: AttendanceKpiRowProps) {
  const cards = [
    { label: 'Total Present', value: summary.present },
    { label: 'Total Late', value: summary.late },
    { label: 'Total Absent', value: summary.absent },
    { label: 'Total Holiday', value: summary.holiday },
  ] as const

  return (
    <section aria-label="Attendance summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="flex items-center justify-between rounded-[var(--radius-lg)] bg-[var(--color-surface-muted)] px-5 py-4"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[var(--color-body)]">{card.label}</p>
            <p className="text-xl font-semibold tracking-tight text-[var(--color-ink)]">
              {card.value}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-ink)]">
            <SquareCheckBig className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      ))}
    </section>
  )
}
