import * as React from 'react'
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
      {children}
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
}: {
  colSpan: number
  message: string
}) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className="px-4 py-10 text-center text-xs text-[var(--color-muted)]"
      >
        {message}
      </td>
    </tr>
  )
}
