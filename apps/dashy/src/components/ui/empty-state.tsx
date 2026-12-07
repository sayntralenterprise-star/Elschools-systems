import type { ReactNode } from 'react'
import { Inbox, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
  bordered?: boolean
  className?: string
}

/** Consistent, minimalist empty state for lists, card grids, and blank sections. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  compact = false,
  bordered = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'px-4 py-6' : 'px-6 py-10',
        bordered &&
          'rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-stripe)]/60',
        className
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[var(--color-muted)]',
          compact ? 'h-9 w-9' : 'h-11 w-11'
        )}
      >
        <Icon className={cn(compact ? 'h-4 w-4' : 'h-5 w-5')} aria-hidden="true" />
      </div>
      <p
        className={cn(
          'mt-3 font-semibold text-[var(--color-ink)]',
          compact ? 'text-xs' : 'text-sm'
        )}
      >
        {title}
      </p>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--color-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  )
}
