import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline'
  size?: 'sm' | 'md' | 'icon'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
          variant === 'primary' &&
            'rounded-full bg-[var(--color-cta)] text-white hover:bg-[var(--color-cta-hover)]',
          variant === 'secondary' &&
            'rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] text-[var(--color-ink)] hover:bg-[var(--color-border)]',
          variant === 'outline' &&
            'rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:bg-[var(--color-surface-muted)]',
          variant === 'ghost' &&
            'rounded-[var(--radius-md)] text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]',
          size === 'sm' && 'h-8 px-3 text-xs',
          size === 'md' && 'h-10 px-5 text-sm',
          size === 'icon' && 'h-9 w-9 rounded-[var(--radius-md)]',
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'
