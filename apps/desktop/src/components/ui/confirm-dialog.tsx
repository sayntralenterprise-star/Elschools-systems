import { useState } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

export interface ConfirmRequest {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'warning' | 'primary'
  onConfirm: () => void
}

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'warning' | 'primary'
  onConfirm: () => void
}

/** Reusable Yes/No confirmation modal for destructive or irreversible actions. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Yes, Continue',
  cancelLabel = 'No, Cancel',
  tone = 'danger',
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                tone === 'danger'
                  ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                  : tone === 'warning'
                    ? 'bg-[#FEF3C7] text-[#B45309]'
                    : 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
              )}
            >
              {tone === 'primary' ? (
                <Info className="h-4 w-4" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base">{title}</DialogTitle>
              <DialogDescription className="mt-1 text-xs leading-relaxed">
                {description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="primary"
            className={cn(
              tone === 'danger' && 'bg-[var(--color-danger)] hover:opacity-90',
              tone === 'warning' && 'bg-[var(--color-warning)] hover:opacity-90'
            )}
            onClick={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Hook that manages ConfirmDialog state with zero boilerplate per module. */
export function useConfirmDialog() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null)

  const confirm = (next: ConfirmRequest) => {
    setRequest(next)
  }

  const confirmDialogProps: ConfirmDialogProps = {
    open: Boolean(request),
    onOpenChange: (open) => {
      if (!open) setRequest(null)
    },
    title: request?.title ?? '',
    description: request?.description ?? '',
    confirmLabel: request?.confirmLabel,
    cancelLabel: request?.cancelLabel,
    tone: request?.tone ?? 'danger',
    onConfirm: () => request?.onConfirm(),
  }

  return { confirm, confirmDialogProps }
}
