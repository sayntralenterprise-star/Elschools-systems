import { useEffect, useRef, useState } from 'react'
import { MoreVertical, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type RowActionTone = 'primary' | 'secondary' | 'success' | 'danger'

export interface RowActionItem {
  id: string
  label: string
  icon: LucideIcon
  onClick: () => void
  tone?: RowActionTone
  disabled?: boolean
  inMenu?: boolean
  dividerBefore?: boolean
}

export function partitionRowActions(actions: RowActionItem[]): {
  inline: RowActionItem[]
  menu: RowActionItem[]
} {
  const inline: RowActionItem[] = []
  const menu: RowActionItem[] = []
  for (const act of actions) {
    if (act.inMenu) {
      menu.push(act)
    } else {
      inline.push(act)
    }
  }
  return { inline, menu }
}

const TONE_CLASS: Record<RowActionTone, string> = {
  primary:
    'bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-pressed)] shadow-xs',
  success: 'bg-[#15803D] text-white hover:bg-[#166534] shadow-xs',
  danger:
    'text-[var(--color-danger)] border border-transparent hover:border-red-200 hover:bg-[var(--color-danger-soft)]',
  secondary:
    'border border-[var(--color-border-subtle)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]',
}

interface IconActionTooltipButtonProps {
  label: string
  icon: LucideIcon
  onClick: () => void
  tone?: RowActionTone
  disabled?: boolean
  expanded?: boolean
  hasPopup?: 'menu'
  buttonRef?: React.RefObject<HTMLButtonElement | null>
}

export function IconActionTooltipButton({
  label,
  icon: Icon,
  onClick,
  tone = 'secondary',
  disabled = false,
  expanded,
  hasPopup,
  buttonRef,
}: IconActionTooltipButtonProps) {
  return (
    <div className="group relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-expanded={expanded}
        aria-haspopup={hasPopup}
        onClick={(e) => {
          e.stopPropagation()
          if (!disabled) onClick()
        }}
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-md)] transition-all disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]/40',
          TONE_CLASS[tone]
        )}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--color-ink)] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {label}
      </span>
    </div>
  )
}

interface TableRowActionsProps {
  actions: RowActionItem[]
  menuLabel?: string
}

interface MenuCoords {
  right: number
  top?: number
  bottom?: number
}

export function TableRowActions({
  actions,
  menuLabel = 'More actions',
}: TableRowActionsProps) {
  const { inline, menu } = partitionRowActions(actions)
  const [menuOpen, setMenuOpen] = useState(false)
  const [coords, setCoords] = useState<MenuCoords>({ right: 16, top: 0 })
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const toggleMenu = () => {
    if (menuOpen) {
      setMenuOpen(false)
      return
    }
    const rect = triggerRef.current?.getBoundingClientRect()
    if (!rect) {
      setMenuOpen(true)
      return
    }
    const openUpward = window.innerHeight - rect.bottom < 220
    setCoords({
      right: Math.max(8, window.innerWidth - rect.right),
      top: openUpward ? undefined : rect.bottom + 4,
      bottom: openUpward ? window.innerHeight - rect.top + 4 : undefined,
    })
    setMenuOpen(true)
  }

  useEffect(() => {
    if (!menuOpen) return

    const handlePointerDown = (ev: MouseEvent) => {
      const target = ev.target as Node
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return
      }
      setMenuOpen(false)
    }

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setMenuOpen(false)
        triggerRef.current?.focus()
      }
    }

    const handleScroll = () => setMenuOpen(false)

    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [menuOpen])

  if (inline.length === 0 && menu.length === 0) return null

  return (
    <div
      className="inline-flex items-center justify-end gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      {inline.map((action) => (
        <IconActionTooltipButton
          key={action.id}
          label={action.label}
          icon={action.icon}
          tone={action.tone ?? 'secondary'}
          disabled={action.disabled}
          onClick={action.onClick}
        />
      ))}

      {menu.length > 0 && (
        <>
          <IconActionTooltipButton
            buttonRef={triggerRef}
            label={menuLabel}
            icon={MoreVertical}
            tone="secondary"
            expanded={menuOpen}
            hasPopup="menu"
            onClick={toggleMenu}
          />

          {menuOpen && (
            <div
              ref={menuRef}
              role="menu"
              aria-label={menuLabel}
              style={{
                position: 'fixed',
                right: coords.right,
                top: coords.top,
                bottom: coords.bottom,
              }}
              className="z-50 min-w-[185px] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1 shadow-lg"
            >
              {menu.map((item) => {
                const ItemIcon = item.icon
                return (
                  <div key={item.id}>
                    {item.dividerBefore && (
                      <div className="my-1 border-t border-[var(--color-border-subtle)]" />
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      onClick={(e) => {
                        e.stopPropagation()
                        setMenuOpen(false)
                        if (!item.disabled) item.onClick()
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-40',
                        item.tone === 'danger'
                          ? 'text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]'
                          : 'text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]'
                      )}
                    >
                      <ItemIcon
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          item.tone === 'danger'
                            ? 'text-[var(--color-danger)]'
                            : 'text-[var(--color-muted)]'
                        )}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
