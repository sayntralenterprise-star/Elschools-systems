import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  FileType,
  Table,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IconActionTooltipButton } from '@/components/ui/row-actions'
import type { ExportFormat } from '@/lib/exportEngine'
import { cn } from '@/lib/utils'

interface MenuCoords {
  right: number
  top?: number
  bottom?: number
}

interface ExportFormatMenuProps {
  onExport: (format: ExportFormat) => void
  variant?: 'icon' | 'button'
  buttonTone?: 'primary' | 'outline'
  label?: string
  tooltip?: string
  icon?: LucideIcon
  disabled?: boolean
  className?: string
}

const FORMAT_ITEMS: Array<{
  id: ExportFormat
  label: string
  hint: string
  icon: LucideIcon
}> = [
  { id: 'pdf', label: 'Export PDF', hint: '.pdf', icon: FileText },
  { id: 'docx', label: 'Export Word', hint: '.docx', icon: FileType },
  { id: 'xlsx', label: 'Export Excel', hint: '.xlsx', icon: FileSpreadsheet },
  { id: 'csv', label: 'Export CSV', hint: '.csv', icon: Table },
]

export function ExportFormatMenu({
  onExport,
  variant = 'icon',
  buttonTone = 'outline',
  label = 'Export',
  tooltip = 'Export (PDF, Word, Excel, CSV)',
  icon = Download,
  disabled = false,
  className,
}: ExportFormatMenuProps) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<MenuCoords>({ right: 16, top: 0 })
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const toggleMenu = () => {
    if (disabled) return
    if (open) {
      setOpen(false)
      return
    }
    const rect = triggerRef.current?.getBoundingClientRect()
    if (!rect) {
      setOpen(true)
      return
    }
    const openUpward = window.innerHeight - rect.bottom < 190
    setCoords({
      right: Math.max(8, window.innerWidth - rect.right),
      top: openUpward ? undefined : rect.bottom + 4,
      bottom: openUpward ? window.innerHeight - rect.top + 4 : undefined,
    })
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (ev: MouseEvent) => {
      const target = ev.target as Node
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return
      }
      setOpen(false)
    }

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    const handleScroll = () => setOpen(false)

    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [open])

  const TriggerIcon = icon

  return (
    <div className={cn('inline-flex', className)} onClick={(e) => e.stopPropagation()}>
      {variant === 'icon' ? (
        <IconActionTooltipButton
          buttonRef={triggerRef}
          label={tooltip}
          icon={icon}
          tone="secondary"
          disabled={disabled}
          expanded={open}
          hasPopup="menu"
          onClick={toggleMenu}
        />
      ) : (
        <Button
          ref={triggerRef}
          type="button"
          size="sm"
          variant={buttonTone}
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={toggleMenu}
          className="h-9 rounded-[var(--radius-md)] px-3.5"
        >
          <TriggerIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
          <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
        </Button>
      )}

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={tooltip}
          style={{
            position: 'fixed',
            right: coords.right,
            top: coords.top,
            bottom: coords.bottom,
          }}
          className="z-50 min-w-[185px] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1 shadow-lg"
        >
          {FORMAT_ITEMS.map((item) => {
            const ItemIcon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onExport(item.id)
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs font-medium text-[var(--color-body)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
              >
                <span className="inline-flex items-center gap-2">
                  <ItemIcon className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
                  {item.label}
                </span>
                <span className="font-mono text-[10px] text-[var(--color-muted)]">{item.hint}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
