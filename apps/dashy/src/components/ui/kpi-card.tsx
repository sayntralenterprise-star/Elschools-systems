import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type KpiTone = 'emerald' | 'blue' | 'amber' | 'rose' | 'violet' | 'slate'

const TONE_CLASSES: Record<KpiTone, string> = {
  emerald: 'bg-[#DCFCE7] text-[#16A34A]',
  blue: 'bg-[#DBEAFE] text-[#2563EB]',
  amber: 'bg-[#FEF3C7] text-[#D97706]',
  rose: 'bg-[#FEE2E2] text-[#DC2626]',
  violet: 'bg-[#EDE9FE] text-[#7C3AED]',
  slate: 'bg-[var(--color-surface-muted)] text-[var(--color-ink)]',
}

interface KpiCardProps {
  label: string
  value: ReactNode
  icon: LucideIcon
  tone?: KpiTone
  helper?: ReactNode
  onClick?: () => void
  className?: string
}

/** Shared Overview-style KPI summary card with circular tinted icon badge and right-aligned metric. */
export function KpiCard({
  label,
  value,
  icon: Icon,
  tone = 'blue',
  helper,
  onClick,
  className,
}: KpiCardProps) {
  const inner = (
    <>
      <div
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center rounded-full',
          TONE_CLASSES[tone]
        )}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0 text-right">
        <p className="truncate text-xs font-medium text-[var(--color-muted)]">{label}</p>
        <p className="mt-1 text-lg font-bold tracking-tight tabular-nums text-[var(--color-ink)]">
          {value}
        </p>
        {helper && (
          <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--color-muted)]">
            {helper}
          </p>
        )}
      </div>
    </>
  )

  const baseClass =
    'flex items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4'

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          baseClass,
          'w-full cursor-pointer text-left transition-colors hover:border-[var(--color-border)] hover:bg-[var(--color-surface-stripe)]/40',
          className
        )}
      >
        {inner}
      </button>
    )
  }

  return <div className={cn(baseClass, className)}>{inner}</div>
}

interface KpiCardGridProps {
  ariaLabel?: string
  className?: string
  children: ReactNode
}

/** Responsive 4-column KPI grid using the system 8pt/16px gap rhythm. */
export function KpiCardGrid({ ariaLabel = 'Key metrics', className, children }: KpiCardGridProps) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4', className)}
    >
      {children}
    </section>
  )
}
