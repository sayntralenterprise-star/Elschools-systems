import { useState, type FormEvent } from 'react'
import { Building2, Lock, ShieldCheck } from 'lucide-react'
import { SchoolBrandMark } from '@/components/Avatars'
import { Button } from '@/components/ui/button'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { AuthSession, BootstrapStatus, InstitutionView, SetupWizardInput } from '@/services/ipc'
import { empBridge, isTauriRuntime } from '@/services/empBridge'

interface LoginScreenProps {
  status: BootstrapStatus | null
  onSignedIn: (session: AuthSession) => void
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'string' && err.trim()) return err
  if (typeof err === 'object' && err !== null) {
    const obj = err as { message?: unknown; user_action?: unknown }
    const msg = typeof obj.message === 'string' ? obj.message : ''
    const action = typeof obj.user_action === 'string' ? obj.user_action : ''
    if (msg && action && action !== msg) return `${msg} ${action}`
    if (msg) return msg
  }
  return fallback
}

export function LoginScreen({ status, onSignedIn }: LoginScreenProps) {
  const { school } = useSchoolConfig()
  const [username, setUsername] = useState(isTauriRuntime() ? '' : 'director')
  const [password, setPassword] = useState(isTauriRuntime() ? '' : 'demo1234')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const sess = await empBridge.login(username, password)
      onSignedIn(sess)
    } catch (err) {
      setError(extractErrorMessage(err, 'Sign-in failed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] p-4 text-[var(--color-ink)]">
      <div className="w-full max-w-md space-y-5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <SchoolBrandMark
            shortCode={school.shortCode}
            logoUrl={school.logoUrl}
            schoolName={school.schoolName}
            className="h-11 w-11"
          />
          <h1 className="mt-3 text-lg font-bold tracking-tight text-[var(--color-ink)]">
            {status?.institution?.name ?? 'EduManage Pro'}
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Sign in to your school workspace · {(status?.bundled_edition ?? school.editionScope).replace('_', ' ')}
          </p>
        </div>

        {error && (
          <div className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--color-danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">Username</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-sm focus:ring-2 focus:ring-[var(--color-accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-sm focus:ring-2 focus:ring-[var(--color-accent)] focus:outline-none"
            />
          </div>
          <Button type="submit" variant="primary" disabled={busy} className="h-10 w-full">
            <Lock className="h-4 w-4" />
            {busy ? 'Verifying...' : 'Sign In Offline'}
          </Button>
        </form>
      </div>
    </div>
  )
}

interface SetupWizardProps {
  status: BootstrapStatus
  onComplete: (inst: InstitutionView, session: AuthSession) => void
}

export function SetupWizardView({ status, onComplete }: SetupWizardProps) {
  const locked = status.bundled_edition
  const [form, setForm] = useState<SetupWizardInput>({
    institution_name: '',
    registration_number: '',
    country_code: 'UG',
    edition_scope: locked ?? 'institution_suite',
    currency_code: 'UGX',
    timezone: 'Africa/Kampala',
    phone: '',
    email: '',
    physical_address: '',
    academic_year_name: '2026',
    academic_year_start: '2026-02-02',
    academic_year_end: '2026-12-04',
    term_name: 'Term 1',
    term_start: '2026-02-02',
    term_end: '2026-05-01',
    admin_full_name: '',
    admin_username: '',
    admin_password: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const [inst, sess] = await empBridge.completeSetup(form)
      onComplete(inst, sess)
    } catch (err) {
      setError(extractErrorMessage(err, 'Setup failed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] p-4 text-[var(--color-ink)]">
      <div className="w-full max-w-2xl overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-sm">
        <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] px-6 py-5">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)]">
              <ShieldCheck className="h-4 w-4" /> First-Time Institution Setup
            </p>
            <h1 className="mt-1 text-xl font-bold text-[var(--color-ink)]">Configure Local School Engine</h1>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <Building2 className="h-5 w-5" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6 text-xs">
          {error && (
            <div className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-3 py-2 font-medium text-[var(--color-danger)]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Institution Name *</label>
              <input
                type="text"
                required
                value={form.institution_name}
                onChange={(e) => setForm({ ...form, institution_name: e.target.value })}
                placeholder="e.g. Greenhill Schools Kampala"
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Edition Scope</label>
              <select
                disabled={Boolean(locked)}
                value={form.edition_scope}
                onChange={(e) => setForm({ ...form, edition_scope: e.target.value as SetupWizardInput['edition_scope'] })}
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5"
              >
                <option value="institution_suite">Institution Suite (All Levels)</option>
                <option value="early_childhood">Early Childhood</option>
                <option value="primary">Primary School</option>
                <option value="secondary">Secondary School</option>
                <option value="higher_ed">Higher Education</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Director Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Sarah Namukasa"
                value={form.admin_full_name}
                onChange={(e) => setForm({ ...form, admin_full_name: e.target.value })}
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Admin Username (min 3 chars) *</label>
              <input
                type="text"
                required
                minLength={3}
                placeholder="e.g. director"
                value={form.admin_username}
                onChange={(e) => setForm({ ...form, admin_username: e.target.value })}
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold">Admin Password (min 8 chars) *</label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Enter a strong password (at least 8 characters)"
                value={form.admin_password}
                onChange={(e) => setForm({ ...form, admin_password: e.target.value })}
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Initializing Database...' : 'Complete Setup & Launch'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
