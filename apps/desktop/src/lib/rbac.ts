import type { SidebarItemId } from '@/data/mockAttendance'
import type { AuthSession } from '@/services/ipc'

const BURSAR_ALLOWED = new Set<SidebarItemId>([
  'welcome',
  'dashboard',
  'my-institution',
  'students',
  'fees-collection',
  'reports',
  'messaging',
  'ai-assistant',
])

const TEACHER_ALLOWED = new Set<SidebarItemId>([
  'welcome',
  'dashboard',
  'my-institution',
  'students',
  'attendance',
  'academics',
  'higher-ed',
  'timetable',
  'homework',
  'exam',
  'health-sickbay',
  'messaging',
  'reports',
  'ai-assistant',
])

const CAREGIVER_ALLOWED = new Set<SidebarItemId>([
  'welcome',
  'dashboard',
  'my-institution',
  'students',
  'attendance',
  'health-sickbay',
  'messaging',
  'ec-pickup',
  'ec-milestones',
  'ec-care',
  'ec-allergies',
])

export function canAccessNav(
  navId: SidebarItemId,
  session: AuthSession | null | undefined
): boolean {
  if (!session) return true
  const roles = session.roles ?? []
  if (roles.includes('owner_director') || roles.includes('admin_registrar')) {
    return true
  }

  let allowed = false
  if (roles.includes('bursar') && BURSAR_ALLOWED.has(navId)) allowed = true
  if (roles.includes('teacher_lecturer') && TEACHER_ALLOWED.has(navId)) allowed = true
  if (roles.includes('caregiver') && CAREGIVER_ALLOWED.has(navId)) allowed = true

  // Fallback for custom roles with explicit permissions
  if (!allowed && roles.length === 0) return true
  return allowed
}

export function getRoleDisplayLabel(roles: string[]): string {
  if (roles.includes('owner_director')) return 'Owner / Director'
  if (roles.includes('admin_registrar')) return 'Admin / Registrar'
  if (roles.includes('bursar')) return 'Bursar / Finance'
  if (roles.includes('teacher_lecturer')) return 'Teacher / Lecturer'
  if (roles.includes('caregiver')) return 'Early Childhood Caregiver'
  return roles[0] ?? 'Staff'
}
