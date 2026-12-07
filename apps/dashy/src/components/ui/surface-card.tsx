import type { ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SurfaceCardProps {
  as?: 'div' | 'section'
  padding?: 'none' | 'sm' | 'md'
  ariaLabel?: string
  className?: string
  children: ReactNode
}

const PADDING_CLASS: Record<NonNullable<SurfaceCardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
}

/** Standard ERP surface card matching Overview's border, radius, and surface tokens. */
export function SurfaceCard({
  as = 'div',
  padding = 'md',
  ariaLabel,
  className,
  children,
}: SurfaceCardProps) {
  const Component = as
  return (
    <Component
      aria-label={ariaLabel}
      className={cn(
        'rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)]',
        PADDING_CLASS[padding],
        className
      )}
    >
      {children}
    </Component>
  )
}

interface SurfaceCardHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  onMenuClick?: () => void
  menuLabel?: string
  className?: string
}

/** Consistent card header row with title, optional subtitle, and action or options trigger. */
export function SurfaceCardHeader({
  title,
  subtitle,
  action,
  onMenuClick,
  menuLabel,
  className,
}: SurfaceCardHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between gap-2', className)}>
      <div className="min-w-0">
        <h2 className="truncate text-sm font-semibold text-[var(--color-ink)]">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 truncate text-[11px] text-[var(--color-muted)]">{subtitle}</p>
        )}
      </div>
      {action ??
        (onMenuClick ? (
          <button
            type="button"
            aria-label={menuLabel ?? `${typeof title === 'string' ? title : 'Card'} options`}
            onClick={onMenuClick}
            className="shrink-0 rounded p-1 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null)}
    </div>
  )
}

interface ModuleHeaderProps {
  title: ReactNode
  count?: number | string
  badge?: ReactNode
  breadcrumb?: {
    current: string
    onHome?: () => void
  }
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
}

/** Unified ERP module page header with title, optional count/badge, breadcrumb, subtitle, and actions. */
export function ModuleHeader({
  title,
  count,
  badge,
  breadcrumb,
  subtitle,
  actions,
  className,
}: ModuleHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-3 @md:flex-row @md:items-center',
        className
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">{title}</h1>
          {count !== undefined && (
            <span className="inline-flex items-center rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[var(--color-muted)]">
              {count}
            </span>
          )}
          {badge && (
            <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
              {badge}
            </span>
          )}
        </div>
        {breadcrumb && (
          <nav aria-label="Breadcrumb" className="mt-1">
            <ol className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
              <li>
                <a
                  href="#home"
                  onClick={(e) => {
                    e.preventDefault()
                    breadcrumb.onHome?.()
                  }}
                  className="hover:text-[var(--color-ink)]"
                >
                  Home
                </a>
              </li>
              <li aria-hidden="true">&raquo;</li>
              <li aria-current="page" className="font-medium text-[var(--color-accent)]">
                {breadcrumb.current}
              </li>
            </ol>
          </nav>
        )}
        {subtitle && <div className="mt-1 text-xs text-[var(--color-muted)]">{subtitle}</div>}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>
      )}
    </div>
  )
}
