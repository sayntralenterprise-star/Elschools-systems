import { describe, expect, it } from 'vitest'
import { canAccessNav, getRoleDisplayLabel } from './rbac'
import type { AuthSession } from '@/services/ipc'

const makeSession = (roles: string[]): AuthSession => ({
  user_id: 'u1',
  institution_id: 'inst-1',
  username: 'user1',
  full_name: 'Test User',
  roles,
  permissions: [],
  must_change_password: false,
})

describe('rbac — Role-Based Access Control', () => {
  it('grants full access to owner_director and admin_registrar', () => {
    const dir = makeSession(['owner_director'])
    expect(canAccessNav('fees-collection', dir)).toBe(true)
    expect(canAccessNav('website-setting', dir)).toBe(true)
    expect(canAccessNav('platform-ops', dir)).toBe(true)
    expect(canAccessNav('exam', dir)).toBe(true)
  })

  it('restricts teacher_lecturer from finance, HR, settings, and platform ops', () => {
    const teacher = makeSession(['teacher_lecturer'])
    expect(canAccessNav('exam', teacher)).toBe(true)
    expect(canAccessNav('attendance', teacher)).toBe(true)
    expect(canAccessNav('homework', teacher)).toBe(true)
    expect(canAccessNav('fees-collection', teacher)).toBe(false)
    expect(canAccessNav('staff-hr', teacher)).toBe(false)
    expect(canAccessNav('website-setting', teacher)).toBe(false)
    expect(canAccessNav('platform-ops', teacher)).toBe(false)
  })

  it('restricts bursar to finance/reports and blocks academic marksheets and settings', () => {
    const bursar = makeSession(['bursar'])
    expect(canAccessNav('fees-collection', bursar)).toBe(true)
    expect(canAccessNav('reports', bursar)).toBe(true)
    expect(canAccessNav('exam', bursar)).toBe(false)
    expect(canAccessNav('homework', bursar)).toBe(false)
    expect(canAccessNav('website-setting', bursar)).toBe(false)
  })

  it('formats human-readable role labels', () => {
    expect(getRoleDisplayLabel(['bursar'])).toBe('Bursar / Finance')
    expect(getRoleDisplayLabel(['teacher_lecturer'])).toBe('Teacher / Lecturer')
  })
})
