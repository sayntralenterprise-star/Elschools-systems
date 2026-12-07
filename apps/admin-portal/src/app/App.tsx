import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  Cloud,
  FileClock,
  HardDrive,
  LayoutGrid,
  Lock,
  Menu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  adminApi,
  canPerformFinanceAction,
  formatBytes,
  formatRevenueUgx,
  type VendorAuditItem,
  type VendorCredentials,
  type VendorDashboardKpis,
  type VendorInstitutionItem,
  type VendorInvoiceItem,
  type VendorPackageItem,
  type VendorRole,
} from '../services/adminApi'

type AdminTab = 'dashboard' | 'institutions' | 'billing' | 'audit'

const PREVIEW_DASHBOARD: VendorDashboardKpis = {
  institutions_count: 14,
  active_licences_count: 14,
  active_cloud_customers_count: 9,
  active_ai_customers_count: 6,
  pending_transfers_count: 1,
  pending_invoices_count: 2,
  cloud_revenue_minor: 14_200_000,
  ai_revenue_minor: 3_650_000,
  bundle_revenue_minor: 6_450_000,
  total_revenue_minor: 24_300_000,
  total_r2_bytes_used: 18_420_000_000,
  school_data_access: 'NONE_ZERO_ISOLATION',
}

const PREVIEW_INSTITUTIONS: VendorInstitutionItem[] = [
  {
    institution: { id: 'i-1', institution_code: 'INST-000128', name: 'LMSTICK Model Academy', country_code: 'UG' },
    licences: [
      { id: 'l-1', licence_id_code: 'EDU-UG-0000128', edition: 'institution_suite', student_capacity: 1000, status: 'active', transfers: [] },
    ],
    subscriptions: [{ category: 'cloud', package_code: 'cloud_professional', status: 'active' }],
    storage_usage: { backup_bytes_used: 4_200_000_000, document_bytes_used: 1_800_000_000, quota_bytes: 200 * 1024 * 1024 * 1024 },
  },
  {
    institution: { id: 'i-2', institution_code: 'INST-000129', name: 'Kampala Heritage Secondary', country_code: 'UG' },
    licences: [
      { id: 'l-2', licence_id_code: 'EDU-UG-0000129', edition: 'secondary', student_capacity: 800, status: 'active', transfers: [] },
    ],
    subscriptions: [{ category: 'cloud', package_code: 'cloud_standard', status: 'active' }],
    storage_usage: { backup_bytes_used: 2_400_000_000, document_bytes_used: 900_000_000, quota_bytes: 50 * 1024 * 1024 * 1024 },
  },
]

const PREVIEW_INVOICES: VendorInvoiceItem[] = [
  {
    id: 'vi-1',
    invoice_no: 'INV-2026-00042',
    institution_id: 'i-1',
    package_code: 'cloud_professional',
    billing_period: 'annual',
    payment_channel: 'mobile_money',
    currency_code: 'UGX',
    total_minor: 1711000,
    status: 'paid',
    gateway_tx_ref: 'MTN-UG-883420',
    verified_by_vendor_user_id: 'vendor-ops-01',
    created_at: '2026-11-28',
  },
  {
    id: 'vi-2',
    invoice_no: 'INV-2026-00043',
    institution_id: 'i-2',
    package_code: 'cloud_standard',
    billing_period: 'monthly',
    payment_channel: 'bank_transfer',
    currency_code: 'UGX',
    total_minor: 95000,
    status: 'pending_payment',
    gateway_tx_ref: 'BNK-2026-019',
    verified_by_vendor_user_id: null,
    created_at: '2026-12-02',
  },
]

const PREVIEW_PACKAGES: VendorPackageItem[] = [
  {
    id: 'vp-1',
    code: 'cloud_starter',
    category: 'cloud',
    name: 'Cloud Starter (10 GB)',
    currency_code: 'UGX',
    monthly_price_minor: 55000,
    annual_price_minor: 550000,
    is_draft_pricing: true,
    is_active: true,
  },
  {
    id: 'vp-2',
    code: 'cloud_professional',
    category: 'cloud',
    name: 'Cloud Professional (200 GB Sync + Mobile)',
    currency_code: 'UGX',
    monthly_price_minor: 145000,
    annual_price_minor: 1450000,
    is_draft_pricing: true,
    is_active: true,
  },
]

const PREVIEW_AUDITS: VendorAuditItem[] = [
  {
    id: 'va-1',
    institution_id: 'i-1',
    event_type: 'licence.issued',
    actor_type: 'vendor_admin',
    actor_identifier: 'vendor-ops-01',
    metadata: { edition: 'institution_suite', capacity: 1000 },
    occurred_at: '2026-12-01 09:15:00 UTC',
  },
]

export function App() {
  const [baseUrl, setBaseUrl] = useState('http://127.0.0.1:8000')
  const [adminToken, setAdminToken] = useState('emp-dev-vendor-admin-token')
  const [role, setRole] = useState<VendorRole>('finance_admin')
  const [mfaVerified, setMfaVerified] = useState(true)
  const [operatorId, setOperatorId] = useState('vendor-ops-01')

  const [tab, setTab] = useState<AdminTab>('dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [dashboard, setDashboard] = useState<VendorDashboardKpis | null>(PREVIEW_DASHBOARD)
  const [institutions, setInstitutions] = useState<VendorInstitutionItem[]>(PREVIEW_INSTITUTIONS)
  const [invoices, setInvoices] = useState<VendorInvoiceItem[]>(PREVIEW_INVOICES)
  const [packages, setPackages] = useState<VendorPackageItem[]>(PREVIEW_PACKAGES)
  const [auditLogs, setAuditLogs] = useState<VendorAuditItem[]>(PREVIEW_AUDITS)

  const [newInstName, setNewInstName] = useState('')
  const [newEdition, setNewEdition] = useState('institution_suite')
  const [newCapacity, setNewCapacity] = useState(1000)
  const [issuedKey, setIssuedKey] = useState<string | null>(null)

  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => new Date())

  const creds: VendorCredentials = {
    baseUrl,
    adminToken,
    role,
    mfaVerified,
    operatorId,
  }

  const canFinance = canPerformFinanceAction(role, mfaVerified)

  const refreshAll = useCallback(async () => {
    setError(null)
    const currentCreds: VendorCredentials = {
      baseUrl,
      adminToken,
      role,
      mfaVerified,
      operatorId,
    }
    try {
      const [dash, insts, bill, logs] = await Promise.all([
        adminApi.getDashboard(currentCreds),
        adminApi.listInstitutions(currentCreds),
        adminApi.listBilling(currentCreds),
        adminApi.listAuditLogs(currentCreds),
      ])
      setDashboard(dash)
      setInstitutions(insts.items)
      setInvoices(bill.invoices)
      setPackages(bill.packages)
      setAuditLogs(logs.items)
      setLastUpdated(new Date())
    } catch {
      setNotice(`Showing local Vendor Admin preview (connect Cloud API on ${baseUrl} for live telemetry).`)
    }
  }, [adminToken, baseUrl, mfaVerified, operatorId, role])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  async function handleIssueInstitution(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    try {
      const res = await adminApi.issueInstitutionLicence(creds, {
        name: newInstName,
        edition: newEdition,
        student_capacity: Number(newCapacity),
        max_installations: 1,
      })
      setIssuedKey(`${res.licence.licence_id_code} · Save once: ${res.plain_licence_key}`)
      setNewInstName('')
      await refreshAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed issuing licence.')
    }
  }

  async function handleManualVerify(invoiceId: string) {
    setError(null)
    try {
      await adminApi.verifyManualPayment(creds, invoiceId, 'Verified via Vendor Finance Admin Portal')
      setNotice('Manual payment verified and subscriptions activated.')
      await refreshAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.')
    }
  }

  async function handleRefund(invoiceId: string) {
    setError(null)
    try {
      await adminApi.refundInvoice(creds, invoiceId, 'Audited refund via Vendor Finance Admin Portal')
      setNotice('Invoice refunded and Cloud/AI subscriptions suspended.')
      await refreshAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refund failed.')
    }
  }

  async function handleUpdateDraftPrice(code: string, currentPrice: number) {
    const next = currentPrice + 5000
    setError(null)
    try {
      await adminApi.updatePackagePrice(creds, code, next)
      setNotice(`Updated draft pricing for ${code} to ${formatRevenueUgx(next)}/mo.`)
      await refreshAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Price update failed.')
    }
  }

  const editionCounts = institutions.reduce<Record<string, number>>((acc, item) => {
    const edition = item.licences[0]?.edition ?? 'institution_suite'
    acc[edition] = (acc[edition] ?? 0) + 1
    return acc
  }, {})
  const editionOrder: Array<{ key: string; label: string }> = [
    { key: 'institution_suite', label: 'Institution Suite' },
    { key: 'secondary', label: 'Secondary Edition' },
    { key: 'primary', label: 'Primary Edition' },
    { key: 'early_childhood', label: 'Early Childhood' },
    { key: 'higher_ed', label: 'Higher Education' },
  ]
  const rankedEditions = editionOrder
    .map((ed) => ({ key: ed.key, label: ed.label, count: editionCounts[ed.key] ?? 0 }))
    .sort((a, b) => b.count - a.count)
  const maxEditionCount = Math.max(1, ...rankedEditions.map((e) => e.count))

  const paidInvoicesCount = invoices.filter((i) => i.status === 'paid').length
  const pendingInvoicesCount = invoices.filter((i) => i.status === 'pending_payment').length
  const refundedInvoicesCount = invoices.filter((i) => i.status === 'refunded').length
  const totalInvoicesCount = invoices.length
  const invoicePaidPct = totalInvoicesCount > 0 ? Math.round((paidInvoicesCount / totalInvoicesCount) * 100) : 0

  const invoiceSlices = [
    { label: 'Paid', count: paidInvoicesCount, color: '#2563EB' },
    { label: 'Pending', count: pendingInvoicesCount, color: '#F59E0B' },
    { label: 'Refunded', count: refundedInvoicesCount, color: '#DC2626' },
  ]
  const radius = 50
  const circumference = 2 * Math.PI * radius
  let donutCum = 0

  const updatedTimeText = lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutGrid }> = [
    { id: 'dashboard', label: 'Executive Overview', icon: LayoutGrid },
    { id: 'institutions', label: 'Institutions & Licences', icon: Building2 },
    { id: 'billing', label: 'Billing & Draft Pricing', icon: Banknote },
    { id: 'audit', label: 'Vendor Audit Trail', icon: FileClock },
  ]

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/35 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Dashy Light Collapsible Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--color-border-subtle)] bg-[var(--color-surface)] transition-all duration-200 ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-[248px]'
        } ${mobileMenuOpen ? 'w-[248px] translate-x-0' : 'w-[248px] -translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--color-border-subtle)] px-4">
          <div className={`flex items-center gap-2.5 overflow-hidden ${collapsed ? 'lg:hidden' : ''}`}>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white">
              <Lock className="h-4 w-4" />
            </span>
            <span className="truncate text-[14px] font-bold tracking-tight text-[var(--color-ink)]">
              Vendor Admin
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="hidden rounded-[var(--radius-md)] p-1.5 text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] lg:inline-flex"
          >
            <Menu className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
            className="rounded-[var(--radius-md)] p-1.5 text-[var(--color-muted)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!collapsed && (
          <div className="space-y-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3 py-2.5 text-xs">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
              Operator Role (RBAC)
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as VendorRole)}
              className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs font-medium text-[var(--color-ink)]"
            >
              <option value="super_admin">super_admin</option>
              <option value="finance_admin">finance_admin</option>
              <option value="support_agent">support_agent</option>
              <option value="release_manager">release_manager</option>
            </select>
            <label className="flex items-center gap-2 text-[11px] font-medium text-[var(--color-body)]">
              <input
                type="checkbox"
                checked={mfaVerified}
                onChange={(e) => setMfaVerified(e.target.checked)}
              />
              MFA Verified Session
            </label>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id)
                    setMobileMenuOpen(false)
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--color-accent-soft)] font-semibold text-[var(--color-accent)]'
                      : 'text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
                  } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
                </button>
              )
            })}
          </div>
        </nav>
      </aside>

      <div className={`flex min-h-screen flex-col transition-all duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-[248px]'}`}>
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 sm:px-6 text-xs">
          <div className="flex flex-1 items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              aria-label="API URL"
              className="h-8 w-44 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 font-mono text-[11px]"
            />
            <input
              type="password"
              value={adminToken}
              onChange={(e) => setAdminToken(e.target.value)}
              aria-label="Vendor Admin Token"
              className="hidden h-8 w-36 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 font-mono text-[11px] sm:block"
            />
            <input
              type="text"
              value={operatorId}
              onChange={(e) => setOperatorId(e.target.value)}
              aria-label="Operator ID"
              className="hidden h-8 w-28 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 font-mono text-[11px] md:block"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-semibold text-[#15803D] xl:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              Zero School-Data (ADM-002)
            </span>
            <span className="hidden items-center gap-1 text-[11px] text-[var(--color-muted)] sm:inline-flex">
              <Clock className="h-3.5 w-3.5" />
              {updatedTimeText}
            </span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--color-cta)] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-cta-hover)]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 p-4 sm:p-6">
          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-4 py-2.5 text-xs font-medium text-[var(--color-danger)]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs text-[var(--color-body)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--color-success)] shrink-0" />
              <span>{notice}</span>
            </div>
          )}
          {issuedKey && (
            <div className="rounded-[var(--radius-md)] border border-amber-200 bg-[#FEF3C7] px-4 py-2.5 font-mono text-xs text-[#92400E]">
              {issuedKey}
            </div>
          )}

          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
                Vendor Commercial Console
              </h1>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                Home &raquo; <span className="font-medium text-[var(--color-accent)]">{navItems.find((n) => n.id === tab)?.label}</span>
              </p>
            </div>
          </div>

          {tab === 'dashboard' && dashboard && (
            <div className="space-y-5">
              {/* Dashy 4 Round-Icon KPI Cards */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
                    <Banknote className="h-5 w-5" />
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-[var(--color-muted)]">Verified Revenue</p>
                    <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{formatRevenueUgx(dashboard.total_revenue_minor)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DBEAFE] text-[#2563EB]">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-[var(--color-muted)]">Active Licences</p>
                    <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{dashboard.active_licences_count} / {dashboard.institutions_count}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706]">
                    <Cloud className="h-5 w-5" />
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-[var(--color-muted)]">Cloud / AI Customers</p>
                    <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{dashboard.active_cloud_customers_count} / {dashboard.active_ai_customers_count}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
                    <HardDrive className="h-5 w-5" />
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-[var(--color-muted)]">Cloudflare R2 Used</p>
                    <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{formatBytes(dashboard.total_r2_bytes_used)}</p>
                  </div>
                </div>
              </section>

              {/* Charts Row */}
              <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 xl:col-span-7">
                  <h2 className="text-sm font-semibold text-[var(--color-ink)]">Institutions by Edition Scope</h2>
                  <p className="mt-0.5 text-xs text-[var(--color-muted)]">Active licensed deployments across all 5 EMP editions</p>
                  <div className="mt-4 space-y-3">
                    {rankedEditions.map((item, idx) => {
                      const pct = Math.round((item.count / maxEditionCount) * 100)
                      return (
                        <div key={item.key} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-[var(--color-body)]">{item.label}</span>
                            <span className="font-bold text-[var(--color-ink)]">{item.count}</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${item.count > 0 ? Math.max(4, pct) : 0}%`,
                                backgroundColor: idx === 0 ? 'var(--color-accent)' : '#60A5FA',
                              }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 xl:col-span-5">
                  <h2 className="text-sm font-semibold text-[var(--color-ink)]">Commercial Invoice Status ({invoicePaidPct}% Paid)</h2>
                  <div className="flex items-center justify-center py-4">
                    <div className="relative h-36 w-36">
                      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                        <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--color-surface-muted)" strokeWidth="18" />
                        {totalInvoicesCount > 0 &&
                          invoiceSlices.map((s) => {
                            const frac = s.count / totalInvoicesCount
                            const dash = frac * circumference
                            const offset = -donutCum * circumference
                            donutCum += frac
                            if (s.count === 0) return null
                            return (
                              <circle
                                key={s.label}
                                cx="70"
                                cy="70"
                                r={radius}
                                fill="none"
                                stroke={s.color}
                                strokeWidth="18"
                                strokeDasharray={`${dash} ${circumference}`}
                                strokeDashoffset={offset}
                              />
                            )
                          })}
                      </svg>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 border-t border-[var(--color-border-subtle)] pt-3 text-xs">
                    {invoiceSlices.map((s) => (
                      <div key={s.label}>
                        <div className="mb-1 h-1 w-7 rounded-full" style={{ backgroundColor: s.color }} />
                        <p className="text-[11px] text-[var(--color-muted)]">{s.label}</p>
                        <p className="font-bold text-[var(--color-ink)]">{s.count}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}

          {tab === 'institutions' && (
            <div className="space-y-4">
              <form
                onSubmit={handleIssueInstitution}
                className="grid grid-cols-1 items-end gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 text-xs sm:grid-cols-4"
              >
                <div>
                  <label className="mb-1 block font-semibold">Institution Name</label>
                  <input
                    type="text"
                    required
                    value={newInstName}
                    onChange={(e) => setNewInstName(e.target.value)}
                    placeholder="e.g. Mengo Senior School"
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Edition</label>
                  <select
                    value={newEdition}
                    onChange={(e) => setNewEdition(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5"
                  >
                    <option value="institution_suite">Institution Suite</option>
                    <option value="early_childhood">Early Childhood</option>
                    <option value="primary">Primary</option>
                    <option value="secondary">Secondary</option>
                    <option value="higher_ed">Higher Ed</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Student Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={newCapacity}
                    onChange={(e) => setNewCapacity(Number(e.target.value))}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[var(--color-cta)] px-5 font-semibold text-white transition-colors hover:bg-[var(--color-cta-hover)]"
                >
                  Issue Licence
                </button>
              </form>

              <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                      <th className="px-4 py-3 font-semibold">Institution</th>
                      <th className="px-4 py-3 font-semibold">Licences</th>
                      <th className="px-4 py-3 font-semibold">Cloud R2 Footprint</th>
                      <th className="px-4 py-3 text-right font-semibold">Transfer Requests</th>
                    </tr>
                  </thead>
                  <tbody>
                    {institutions.map((item) => (
                      <tr key={item.institution.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--color-ink)]">{item.institution.name}</p>
                          <p className="font-mono text-[11px] text-[var(--color-muted)]">{item.institution.institution_code}</p>
                        </td>
                        <td className="px-4 py-3">
                          {item.licences.map((lic) => (
                            <div key={lic.id} className="font-mono text-[11px]">
                              {lic.licence_id_code} · {lic.edition} ({lic.student_capacity} cap)
                            </div>
                          ))}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-body)]">
                          Backups {formatBytes(item.storage_usage.backup_bytes_used)} · Docs {formatBytes(item.storage_usage.document_bytes_used)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {item.licences.flatMap((lic) =>
                            lic.transfers
                              .filter((t) => t.status === 'pending_vendor_approval')
                              .map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => void adminApi.approveTransfer(creds, t.id).then(refreshAll)}
                                  className="rounded-[var(--radius-sm)] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#B45309]"
                                >
                                  Approve Transfer
                                </button>
                              ))
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'billing' && (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                      <th className="px-4 py-3 font-semibold">Invoice #</th>
                      <th className="px-4 py-3 font-semibold">Package</th>
                      <th className="px-4 py-3 font-semibold">Total</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Finance Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                        <td className="px-4 py-3 font-mono">{inv.invoice_no}</td>
                        <td className="px-4 py-3">{inv.package_code} ({inv.payment_channel})</td>
                        <td className="px-4 py-3 font-semibold">{formatRevenueUgx(inv.total_minor)}</td>
                        <td className="px-4 py-3 uppercase font-semibold">{inv.status}</td>
                        <td className="px-4 py-3 text-right space-x-2">
                          {canFinance && inv.status === 'pending_payment' && (
                            <button
                              type="button"
                              onClick={() => void handleManualVerify(inv.id)}
                              className="rounded-full bg-[var(--color-cta)] px-3.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[var(--color-cta-hover)]"
                            >
                              Verify Payment
                            </button>
                          )}
                          {canFinance && inv.status === 'paid' && (
                            <button
                              type="button"
                              onClick={() => void handleRefund(inv.id)}
                              className="rounded-[var(--radius-sm)] border border-red-200 px-3 py-1 text-[11px] font-semibold text-[var(--color-danger)]"
                            >
                              Refund
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 text-xs">
                <h2 className="mb-3 text-sm font-bold text-[var(--color-ink)]">Editable Draft Commercial Packages (PRD §18)</h2>
                <div className="divide-y divide-[var(--color-border-subtle)]">
                  {packages.map((p) => (
                    <div key={p.code} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <span className="font-semibold text-[var(--color-ink)]">{p.name}</span>{' '}
                        <code className="text-[var(--color-muted)]">({p.code})</code>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold">{formatRevenueUgx(p.monthly_price_minor)}/mo</span>
                        {canFinance && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateDraftPrice(p.code, p.monthly_price_minor)}
                            className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 py-1 hover:bg-[var(--color-surface-muted)]"
                          >
                            +5,000 UGX Draft
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Occurred</th>
                    <th className="px-4 py-3 font-semibold">Event</th>
                    <th className="px-4 py-3 font-semibold">Actor</th>
                    <th className="px-4 py-3 font-semibold">Metadata</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((a) => (
                    <tr key={a.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                      <td className="px-4 py-2.5 font-mono text-[11px]">{a.occurred_at}</td>
                      <td className="px-4 py-2.5 font-semibold">{a.event_type}</td>
                      <td className="px-4 py-2.5">{a.actor_type} ({a.actor_identifier ?? 'system'})</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--color-muted)]">{JSON.stringify(a.metadata)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
