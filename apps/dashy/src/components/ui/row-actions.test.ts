import { describe, expect, it } from 'vitest'
import { Check, Eye, FileText, Trash2 } from 'lucide-react'
import { partitionRowActions, type RowActionItem } from './row-actions'

describe('row-actions — partitionRowActions', () => {
  it('separates inline primary/secondary actions from overflow menu items while preserving order', () => {
    const noop = () => {}
    const items: RowActionItem[] = [
      { id: 'view', label: 'Open Record', icon: Eye, tone: 'primary', onClick: noop },
      { id: 'admit', label: 'Admit', icon: Check, tone: 'success', onClick: noop },
      { id: 'letter', label: 'Letter', icon: FileText, inMenu: true, onClick: noop },
      {
        id: 'delete',
        label: 'Withdraw',
        icon: Trash2,
        tone: 'danger',
        inMenu: true,
        dividerBefore: true,
        onClick: noop,
      },
    ]

    const { inline, menu } = partitionRowActions(items)
    expect(inline.map((a) => a.id)).toEqual(['view', 'admit'])
    expect(menu.map((a) => a.id)).toEqual(['letter', 'delete'])
    expect(menu[1]?.dividerBefore).toBe(true)
    expect(menu[1]?.tone).toBe('danger')
  })

  it('handles empty and menu-only lists gracefully', () => {
    expect(partitionRowActions([])).toEqual({ inline: [], menu: [] })

    const onlyMenu = partitionRowActions([
      { id: 'only', label: 'View', icon: Eye, inMenu: true, onClick: () => {} },
    ])
    expect(onlyMenu.inline).toHaveLength(0)
    expect(onlyMenu.menu).toHaveLength(1)
  })
})
