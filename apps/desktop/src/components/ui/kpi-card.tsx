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
  onClick,
  className,
}: KpiCardProps) {
  const inner = (
    <>
      <div
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full @2xl:h-11 @2xl:w-11',
          TONE_CLASSES[tone]
        )}
      >
        <Icon className="h-4 w-4 @2xl:h-5 @2xl:w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1 text-right">
        <p className="truncate text-xs font-medium text-[var(--color-muted)]">{label}</p>
        <p className="mt-0.5 truncate text-base font-bold tracking-tight tabular-nums text-[var(--color-ink)] @2xl:text-lg">
          {value}
        </p>
      </div>
    </>
  )

  const baseClass =
    'flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-3.5'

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
      className={cn('grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-4 @4xl:gap-4', className)}
    >
      {children}
    </section>
  )
}
