import { describe, expect, it } from 'vitest'
import { GRADING_PLUGINS } from './gradingEngine'
import {
  getDefaultErpTaxonomy,
  getMasterEnrollmentPeriods,
  getNextProgressionLevel,
  resolveEffectiveGradingPlugin,
} from './erpTaxonomy'

describe('erpTaxonomy — institutional master data & pluggable evaluation', () => {
  it('provides distinct editable master taxonomies by institution type', () => {
    const uni = getDefaultErpTaxonomy('university-college')
    const sec = getDefaultErpTaxonomy('secondary-school')
    const tvet = getDefaultErpTaxonomy('tvet-vocational')

    expect(uni.departments).toContain('Computing')
    expect(uni.academicPeriods[0]?.label).toContain('Semester')
    expect(sec.departments).toContain('Science')
    expect(sec.academicPeriods[0]?.label).toContain('Term')
    expect(tvet.academicPeriods[0]?.label).toContain('Module')
  })

  it('formats master enrollment periods prioritizing current & active year', () => {
    const tax = getDefaultErpTaxonomy('university-college')
    const periods = getMasterEnrollmentPeriods(tax)
    expect(periods[0]).toBe('2025/2026 - Semester 1')
    expect(periods).toContain('2025/2026 - Semester 2')
    expect(periods).toContain('2024/2025 - Semester 2')
  })

  it('computes dynamic class/program progression from arbitrary ordered levels', () => {
    const uniLevels = ['Year 1 · BSCS', 'Year 2 · BSCS', 'Year 3 · BSCS']
    expect(getNextProgressionLevel('Year 1 · BSCS', uniLevels)).toBe('Year 2 · BSCS')
    expect(getNextProgressionLevel('Year 3 · BSCS', uniLevels)).toBe('Graduated')

    const ugSecondary = ['Senior 1', 'Senior 2', 'Senior 3', 'Senior 4']
    expect(getNextProgressionLevel('senior 2', ugSecondary)).toBe('Senior 3')
    expect(getNextProgressionLevel('Unknown Level', ugSecondary)).toBe('Graduated')
  })

  it('evaluates student scores dynamically against custom grading scale bands', () => {
    const base = GRADING_PLUGINS['letter-gpa-4']
    const custom = resolveEffectiveGradingPlugin(base, [
      { grade: 'DIST', min: 80, max: 100, points: '5.0', remark: 'Distinction' },
      { grade: 'PASS', min: 50, max: 79, points: '3.0', remark: 'Pass' },
      { grade: 'FAIL', min: 0, max: 49, points: '0.0', remark: 'Retake' },
    ])

    expect(custom.evaluate(84, false, 50)).toEqual({
      grade: 'DIST',
      points: '5.0',
      remark: 'Distinction',
      passed: true,
    })
    expect(custom.evaluate(45, false, 50).grade).toBe('FAIL')
    expect(custom.evaluate(45, false, 50).passed).toBe(false)
    expect(custom.evaluate(0, true, 50).grade).toBe('ABS')
  })
})
