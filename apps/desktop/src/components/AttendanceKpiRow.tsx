import { CalendarOff, CheckCircle2, Clock, UserX } from 'lucide-react'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import type { AttendanceSummary } from '@/types/attendance'

interface AttendanceKpiRowProps {
  summary: AttendanceSummary
}

export function AttendanceKpiRow({ summary }: AttendanceKpiRowProps) {
  return (
    <KpiCardGrid ariaLabel="Attendance summary">
      <KpiCard label="Total Present" value={summary.present} icon={CheckCircle2} tone="emerald" />
      <KpiCard label="Total Late" value={summary.late} icon={Clock} tone="amber" />
      <KpiCard label="Total Absent" value={summary.absent} icon={UserX} tone="rose" />
      <KpiCard label="Total Holiday" value={summary.holiday} icon={CalendarOff} tone="blue" />
    </KpiCardGrid>
  )
}
