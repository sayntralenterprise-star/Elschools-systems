import { describe, expect, it } from 'vitest'
import { buildTermChecklists, computeTermPhase } from './termLifecycle'

describe('termLifecycle', () => {
  it('detects beginning, middle, and end of term phases from dates', () => {
    const beg = computeTermPhase('2026-02-02', '2026-05-01', '2026-02-09')
    expect(beg.phase).toBe('beginning')
    expect(beg.currentWeek).toBeLessThanOrEqual(2)

    const mid = computeTermPhase('2026-02-02', '2026-05-01', '2026-03-16')
    expect(mid.phase).toBe('middle')

    const end = computeTermPhase('2026-02-02', '2026-05-01', '2026-04-28')
    expect(end.phase).toBe('end')
  })

  it('builds checklist items across all three term phases', () => {
    const items = buildTermChecklists({
      activeStudentsCount: 25,
      enrolledInPeriodCount: 25,
      subjectCount: 8,
      timetableCount: 12,
      invoiceCount: 25,
      staffCount: 10,
      lockedAssessmentsCount: 3,
      totalAssessmentsCount: 3,
      reportCardsCount: 25,
      payrollRunsCount: 1,
    })
    expect(items.filter((i) => i.phase === 'beginning')).toHaveLength(4)
    expect(items.filter((i) => i.phase === 'middle')).toHaveLength(4)
    expect(items.filter((i) => i.phase === 'end')).toHaveLength(4)
    expect(items.find((i) => i.id === 'beg-enrol')?.status).toBe('done')
    expect(items.find((i) => i.id === 'end-lock')?.status).toBe('done')
  })
})
