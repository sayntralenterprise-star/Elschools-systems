import { BellRing, Check, Clock, X } from 'lucide-react'
import { StaffCheckInView } from '@/components/modules/StaffCheckInView'
import { Button } from '@/components/ui/button'
import type { PermissionRequestItem, StaffMember } from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface AttendanceSubViewsProps {
  mode: 'staff' | 'permissions'
  staff: StaffMember[]
  permissions: PermissionRequestItem[]
  onUpdatePermission: (id: string, status: 'Approved' | 'Declined') => void
  onNotifyParent: (id: string, studentName: string) => void
  onNotice: (message: string) => void
}

export function AttendanceSubViews({
  mode,
  staff,
  permissions,
  onUpdatePermission,
  onNotifyParent,
  onNotice,
}: AttendanceSubViewsProps) {
  if (mode === 'staff') {
    return <StaffCheckInView staff={staff} onNotice={onNotice} />
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
      <div className="mb-4">
        <h2 className="text-sm font-bold text-[var(--color-ink)]">
          Late Arrivals, Early Departures & Permission Requests
        </h2>
        <p className="text-xs text-[var(--color-muted)]">
          Review absence reasons, approve gate passes, and trigger parent absenteeism notifications.
        </p>
      </div>

      <div className="space-y-3">
        {permissions.map((req) => (
          <div
            key={req.id}
            className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 sm:flex-row sm:items-center"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[var(--color-ink)]">
                  {req.studentName}
                </span>
                <span className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                  {req.type}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--color-muted)]">
                  <Clock className="h-3 w-3" />
                  {req.date}
                </span>
              </div>
              <p className="text-xs text-[var(--color-body)]">Reason: {req.reason}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={req.parentNotified}
                onClick={() => onNotifyParent(req.id, req.studentName)}
              >
                <BellRing className="h-3.5 w-3.5" />
                {req.parentNotified ? 'Parent Notified' : 'Notify Parent'}
              </Button>

              {req.status === 'Pending' ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onUpdatePermission(req.id, 'Approved')}
                  >
                    <Check className="h-3.5 w-3.5 text-[var(--color-success)]" />
                    Approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onUpdatePermission(req.id, 'Declined')}
                  >
                    <X className="h-3.5 w-3.5 text-[var(--color-danger)]" />
                    Decline
                  </Button>
                </>
              ) : (
                <span
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[11px] font-semibold',
                    req.status === 'Approved'
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                  )}
                >
                  {req.status}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
