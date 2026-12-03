import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { getDaysInMonth } from '@/data/mockAttendance'
import { MONTHS, type AttendanceCode, type MonthName } from '@/types/attendance'

interface CreateAttendanceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultYear: number
  defaultMonth: MonthName
  onSave: (entry: { year: number; month: MonthName; day: number; code: AttendanceCode }) => void
}

const STATUS_OPTIONS: { code: AttendanceCode; label: string }[] = [
  { code: 'P', label: 'Present (P)' },
  { code: 'L', label: 'Late (L)' },
  { code: 'A', label: 'Absent (A)' },
  { code: 'H', label: 'Holiday (H)' },
]

export function CreateAttendanceModal({
  open,
  onOpenChange,
  defaultYear,
  defaultMonth,
  onSave,
}: CreateAttendanceModalProps) {
  const [year, setYear] = useState<number>(defaultYear)
  const [month, setMonth] = useState<MonthName>(defaultMonth)
  const [day, setDay] = useState<string>('15')
  const [code, setCode] = useState<AttendanceCode>('P')
  const [error, setError] = useState<string>('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const parsedDay = Number(day)
    const maxDays = getDaysInMonth(year, month)

    if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
      setError('Enter a valid day number between 1 and 31.')
      return
    }

    if (parsedDay > maxDays) {
      setError(`${month} ${year} only has ${maxDays} days.`)
      return
    }

    setError('')
    onSave({ year, month, day: parsedDay, code })
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setYear(defaultYear)
          setMonth(defaultMonth)
          setError('')
        }
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Attendance Entry</DialogTitle>
          <DialogDescription>
            Add or update a daily attendance status for Mitchell C. Shay (ID: 2150).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="attendance-year"
                className="mb-1.5 block text-xs font-medium text-[var(--color-body)]"
              >
                Year
              </label>
              <select
                id="attendance-year"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
              >
                <option value={2025}>2025</option>
                <option value={2024}>2024</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="attendance-month"
                className="mb-1.5 block text-xs font-medium text-[var(--color-body)]"
              >
                Month
              </label>
              <select
                id="attendance-month"
                value={month}
                onChange={(e) => setMonth(e.target.value as MonthName)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="attendance-day"
                className="mb-1.5 block text-xs font-medium text-[var(--color-body)]"
              >
                Day of Month
              </label>
              <input
                id="attendance-day"
                type="number"
                min={1}
                max={31}
                value={day}
                onChange={(e) => setDay(e.target.value)}
                aria-describedby={error ? 'attendance-day-error' : undefined}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="attendance-code"
                className="mb-1.5 block text-xs font-medium text-[var(--color-body)]"
              >
                Status
              </label>
              <select
                id="attendance-code"
                value={code}
                onChange={(e) => setCode(e.target.value as AttendanceCode)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p
              id="attendance-day-error"
              role="alert"
              className="rounded-[var(--radius-sm)] bg-[var(--color-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--color-danger)]"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" className="h-9 px-4">
              Save Entry
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
