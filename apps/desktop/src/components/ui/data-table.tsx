import * as React from 'react'
import { Inbox, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export function DataTableShell({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)]',
        className
      )}
    >
      <div className="w-full overflow-x-auto">{children}</div>
    </div>
  )
}

export function DataTable({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <table className={cn('w-full border-collapse text-left text-xs', className)}>
      {children}
    </table>
  )
}

export function DataTableHead({ children }: { children: React.ReactNode }) {
  return (
    <thead>
      <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]/60">
        {children}
      </tr>
    </thead>
  )
}

export function DataTableTh({
  className,
  align = 'left',
  children,
}: {
  className?: string
  align?: 'left' | 'right'
  children: React.ReactNode
}) {
  return (
    <th
      scope="col"
      className={cn(
        'whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]',
        align === 'right' && 'text-right',
        className
      )}
    >
      {children}
    </th>
  )
}

export function DataTableRow({
  className,
  interactive = false,
  onClick,
  children,
}: {
  className?: string
  interactive?: boolean
  onClick?: () => void
  children: React.ReactNode
}) {
  return (
    <tr
      onClick={onClick}
      className={cn(
        'border-b border-[var(--color-border-subtle)] transition-colors last:border-b-0 hover:bg-[var(--color-surface-stripe)]/80',
        interactive && 'cursor-pointer',
        className
      )}
    >
      {children}
    </tr>
  )
}

export function DataTableEmpty({
  colSpan,
  message,
  description,
  icon: Icon = Inbox,
  action,
}: {
  colSpan: number
  message: string
  description?: string
  icon?: LucideIcon
  action?: React.ReactNode
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center">
        <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[var(--color-muted)]">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-xs font-semibold text-[var(--color-ink)]">{message}</p>
          {description && (
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-muted)]">
              {description}
            </p>
          )}
          {action && <div className="mt-3 flex flex-wrap justify-center gap-2">{action}</div>}
        </div>
      </td>
    </tr>
  )
}
