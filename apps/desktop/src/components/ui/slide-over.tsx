import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const SlideOver = DialogPrimitive.Root
export const SlideOverTrigger = DialogPrimitive.Trigger
export const SlideOverClose = DialogPrimitive.Close

export const SlideOverOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-black/35 backdrop-blur-[1px] transition-opacity',
      className
    )}
    {...props}
  />
))
SlideOverOverlay.displayName = 'SlideOverOverlay'

export const SlideOverContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    size?: 'md' | 'lg' | 'xl'
  }
>(({ className, children, size = 'lg', ...props }, ref) => {
  const widthClass =
    size === 'md'
      ? 'max-w-[calc(100vw-0.75rem)] sm:max-w-md'
      : size === 'xl'
        ? 'max-w-[calc(100vw-0.75rem)] sm:max-w-xl lg:max-w-2xl'
        : 'max-w-[calc(100vw-0.75rem)] sm:max-w-lg lg:max-w-xl'

  return (
    <DialogPrimitive.Portal>
      <SlideOverOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-2xl sm:p-6',
          widthClass,
          className
        )}
        {...props}
      >
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">{children}</div>
        <DialogPrimitive.Close
          aria-label="Close slide-over panel"
          className="absolute right-4 top-4 rounded-[var(--radius-sm)] p-1.5 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
})
SlideOverContent.displayName = 'SlideOverContent'

export function SlideOverHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'mb-4 border-b border-[var(--color-border)] pb-3 pr-8 space-y-1',
        className
      )}
      {...props}
    />
  )
}

export const SlideOverTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold text-[var(--color-ink)]', className)}
    {...props}
  />
))
SlideOverTitle.displayName = 'SlideOverTitle'

export const SlideOverDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-[var(--color-muted)]', className)}
    {...props}
  />
))
SlideOverDescription.displayName = 'SlideOverDescription'
