import { describe, expect, it } from 'vitest'
import { getDefaultEnabledModules, isSidebarItemEnabled } from '@/data/moduleRegistry'
import { INITIAL_SCHOOL_TENANTS, INSTITUTION_BLUEPRINTS } from '@/data/schoolPresets'
import { GRADING_PLUGINS, UGANDA_DRAFT_RULE_PACKS } from '@/lib/gradingEngine'
import { evaluateCapacityBand } from '@/services/empBridge'

describe('5-Edition Dashy Unification & EMP Domain Rules', () => {
  it('covers all 5 EMP edition scopes in presets and blueprints', () => {
    const tenantScopes = new Set(INITIAL_SCHOOL_TENANTS.map((t) => t.editionScope))
    const blueprintScopes = new Set(INSTITUTION_BLUEPRINTS.map((b) => b.editionScope))
    for (const expected of ['early_childhood', 'primary', 'secondary', 'higher_ed', 'institution_suite'] as const) {
      expect(tenantScopes.has(expected)).toBe(true)
      expect(blueprintScopes.has(expected)).toBe(true)
    }
  })

  it('provides all 5 Uganda draft_unverified rule packs and evaluates grades cleanly', () => {
    const codes = UGANDA_DRAFT_RULE_PACKS.map((p) => p.code)
    expect(codes).toEqual([
      'UG_PLE_DRAFT',
      'UG_UCE_CBC_DRAFT',
      'UG_UCE_LEGACY_DRAFT',
      'UG_UACE_DRAFT',
      'UG_HIGHER_ED_GPA_DRAFT',
    ])
    expect(UGANDA_DRAFT_RULE_PACKS.every((p) => p.ruleStatus === 'draft_unverified')).toBe(true)
    expect(GRADING_PLUGINS['ug-ple-draft'].evaluate(92, false, 45).grade).toBe('D1')
    expect(GRADING_PLUGINS['ug-uace-draft'].evaluate(82, false, 40).points).toBe('6')
  })

  it('scopes edition sidebar links cleanly without disabling shared core modules', () => {
    const enabled = getDefaultEnabledModules()
    const ecPages = ['ec-pickup', 'ec-milestones', 'ec-care', 'ec-allergies'] as const
    for (const page of ecPages) {
      expect(isSidebarItemEnabled(page, enabled, 'early_childhood', 'early_childhood')).toBe(true)
      expect(isSidebarItemEnabled(page, enabled, 'institution_suite', 'early_childhood')).toBe(true)
      expect(isSidebarItemEnabled(page, enabled, 'primary', 'primary')).toBe(false)
      expect(isSidebarItemEnabled(page, enabled, 'secondary', 'secondary')).toBe(false)
      expect(isSidebarItemEnabled(page, enabled, 'higher_ed', 'higher_ed')).toBe(false)
      expect(isSidebarItemEnabled(page, enabled, 'institution_suite', 'secondary')).toBe(false)
    }

    for (const nonEcPage of ['exam', 'homework', 'timetable', 'higher-ed'] as const) {
      expect(isSidebarItemEnabled(nonEcPage, enabled, 'early_childhood', 'early_childhood')).toBe(false)
      expect(isSidebarItemEnabled(nonEcPage, enabled, 'institution_suite', 'early_childhood')).toBe(false)
    }

    // Primary workspace: exam & homework enabled; timetable & higher-ed hidden
    expect(isSidebarItemEnabled('exam', enabled, 'institution_suite', 'primary')).toBe(true)
    expect(isSidebarItemEnabled('homework', enabled, 'institution_suite', 'primary')).toBe(true)
    expect(isSidebarItemEnabled('timetable', enabled, 'institution_suite', 'primary')).toBe(false)
    expect(isSidebarItemEnabled('higher-ed', enabled, 'institution_suite', 'primary')).toBe(false)

    // Secondary workspace: exam, homework & timetable enabled; higher-ed & EC hidden
    expect(isSidebarItemEnabled('exam', enabled, 'institution_suite', 'secondary')).toBe(true)
    expect(isSidebarItemEnabled('homework', enabled, 'institution_suite', 'secondary')).toBe(true)
    expect(isSidebarItemEnabled('timetable', enabled, 'institution_suite', 'secondary')).toBe(true)
    expect(isSidebarItemEnabled('higher-ed', enabled, 'institution_suite', 'secondary')).toBe(false)

    // Higher Ed workspace: higher-ed, exam & timetable enabled; homework & health-sickbay hidden
    expect(isSidebarItemEnabled('higher-ed', enabled, 'higher_ed', 'higher_ed')).toBe(true)
    expect(isSidebarItemEnabled('higher-ed', enabled, 'institution_suite', 'higher_ed')).toBe(true)
    expect(isSidebarItemEnabled('exam', enabled, 'institution_suite', 'higher_ed')).toBe(true)
    expect(isSidebarItemEnabled('timetable', enabled, 'institution_suite', 'higher_ed')).toBe(true)
    expect(isSidebarItemEnabled('homework', enabled, 'institution_suite', 'higher_ed')).toBe(false)
    expect(isSidebarItemEnabled('health-sickbay', enabled, 'institution_suite', 'higher_ed')).toBe(false)
  })

  it('enforces LIC-005 soft capacity bands cleanly', () => {
    expect(evaluateCapacityBand(800, 1000, true).status).toBe('ok')
    expect(evaluateCapacityBand(920, 1000, true).status).toBe('warn_90')
    expect(evaluateCapacityBand(1050, 1000, true)).toEqual({
      status: 'grace_100_to_110',
      canCreateStudent: true,
      remaining: 0,
    })
    expect(evaluateCapacityBand(1120, 1000, true)).toEqual({
      status: 'blocked_over_110',
      canCreateStudent: false,
      remaining: 0,
    })
  })
})
