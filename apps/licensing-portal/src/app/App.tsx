import { useState, type FormEvent } from 'react'
import {
  Award,
  CreditCard,
  Download,
  FileKey2,
  Laptop,
  LayoutGrid,
  Menu,
  Package,
  Palette,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  formatUgx,
  portalApi,
  validateOfflineRequestPayload,
  type BillingInvoice,
  type CommercialPackage,
  type PortalOverviewResponse,
  type PortalReleaseManifest,
  type SignedLicenceEnvelope,
  type SubscriptionSummary,
} from '../services/api'

type PortalTab = 'overview' | 'offline' | 'releases' | 'billing'

const THEME_ACCENTS = [
  { name: 'Indigo Royal', accent: '#4c4ae6', soft: '#eeedfd', cta: '#1338be' },
  { name: 'Emerald Forest', accent: '#059669', soft: '#ecfdf5', cta: '#065f46' },
  { name: 'Ocean Teal', accent: '#0284c7', soft: '#e0f2fe', cta: '#0369a1' },
] as const

const DEMO_OVERVIEW: PortalOverviewResponse = {
  institution: {
    id: '01936d2a-8b10-7c4e-9f12-000000000128',
    institution_code: 'INST-000128',
    name: 'LMSTICK Model Academy Kampala',
    country_code: 'UG',
    contact_email: 'director@lmstick.edu',
  },
  licences: [
    {
      id: 'lic-1',
      licence_id_code: 'EDU-UG-0000128',
      edition: 'institution_suite',
      enabled_editions: ['early_childhood', 'primary', 'secondary', 'higher_ed'],
      student_capacity: 1000,
      max_installations: 2,
      licence_type: 'perpetual',
      updates: 'lifetime',
      status: 'active',
      issued_at: '2026-02-01T08:00:00Z',
      modules: [{ module_code: 'people' }, { module_code: 'academics' }, { module_code: 'finance' }],
      installations: [
        {
          id: 'inst-node-1',
          installation_id: '01936d2b-1102-win64-01',
          machine_label: 'BURSAR-DESK-PC',
          activation_mode: 'online',
          status: 'active',
          activation_date: '2026-02-01',
          last_seen_at: '2026-12-02 16:40',
        },
      ],
      transfers: [],
    },
  ],
}

const DEMO_PACKAGES: CommercialPackage[] = [
  {
    id: 'pkg-1',
    code: 'cloud_starter',
    category: 'cloud',
    name: 'Cloud Starter (10 GB R2 Backup)',
    currency_code: 'UGX',
    monthly_price_minor: 55000,
    annual_price_minor: 550000,
    ai_credits_included: 0,
    is_draft_pricing: true,
  },
  {
    id: 'pkg-2',
    code: 'cloud_professional',
    category: 'cloud',
    name: 'Cloud Professional (200 GB Sync + Mobile)',
    currency_code: 'UGX',
    monthly_price_minor: 145000,
    annual_price_minor: 1450000,
    ai_credits_included: 0,
    is_draft_pricing: true,
  },
  {
    id: 'pkg-3',
    code: 'bundle_pro_ai_standard',
    category: 'bundle',
    name: 'Cloud Pro + AI Standard Bundle',
    currency_code: 'UGX',
    monthly_price_minor: 215000,
    annual_price_minor: 2150000,
    ai_credits_included: 500,
    is_draft_pricing: true,
  },
]

const DEMO_SUBSCRIPTIONS: SubscriptionSummary[] = [
  {
    category: 'cloud',
    package_code: 'cloud_professional',
    status: 'active',
    expires_at: '2027-02-01',
    storage_limit_bytes: 200 * 1024 * 1024 * 1024,
  },
  {
    category: 'ai',
    package_code: 'ai_standard',
    status: 'active',
    expires_at: '2027-02-01',
    credits_remaining: 420,
  },
]

const DEMO_INVOICES: BillingInvoice[] = [
  {
    id: 'inv-1',
    invoice_no: 'INV-2026-00042',
    package_code: 'cloud_professional',
    billing_period: 'annual',
    payment_channel: 'mobile_money',
    currency_code: 'UGX',
    subtotal_minor: 1450000,
    proration_credit_minor: 0,
    tax_minor: 261000,
    total_minor: 1711000,
    status: 'paid',
    gateway_tx_ref: 'MTN-UG-883420',
    checkout_url: null,
    created_at: '2026-02-01',
  },
]

export function App() {
  const [apiBaseUrl, setApiBaseUrl] = useState('http://127.0.0.1:8000')
  const [lookupCode, setLookupCode] = useState('INST-000128')
  const [activeTab, setActiveTab] = useState<PortalTab>('overview')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [themeIdx, setThemeIdx] = useState(0)

  const [overview, setOverview] = useState<PortalOverviewResponse | null>(DEMO_OVERVIEW)
  const [isDemoMode, setIsDemoMode] = useState(true)
  const [issuedKeyBanner, setIssuedKeyBanner] = useState<string | null>(null)

  const [reqJson, setReqJson] = useState('')
  const [signedResult, setSignedResult] = useState<SignedLicenceEnvelope | null>(null)
  const [releases, setReleases] = useState<PortalReleaseManifest[]>([])
  const [releaseChannel, setReleaseChannel] = useState<'stable' | 'beta'>('stable')
  const [packages, setPackages] = useState<CommercialPackage[]>(DEMO_PACKAGES)
  const [invoices, setInvoices] = useState<BillingInvoice[]>(DEMO_INVOICES)
  const [subscriptions, setSubscriptions] = useState<SubscriptionSummary[]>(DEMO_SUBSCRIPTIONS)
  const [selectedPackage, setSelectedPackage] = useState('cloud_professional')
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>('monthly')
  const [paymentChannel, setPaymentChannel] = useState<'mobile_money' | 'bank_transfer'>('mobile_money')
  const [transferReason, setTransferReason] = useState('Hardware replacement')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const theme = THEME_ACCENTS[themeIdx] ?? THEME_ACCENTS[0]

  async function handleLookup(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    try {
      const data = await portalApi.lookupInstitution(apiBaseUrl, lookupCode)
      setOverview(data)
      setIsDemoMode(false)
      const [pkgRes, invRes, subRes] = await Promise.all([
        portalApi.listPackages(apiBaseUrl),
        portalApi.listInvoices(apiBaseUrl, data.institution.id),
        portalApi.listSubscriptions(apiBaseUrl, data.institution.id),
      ])
      setPackages(pkgRes.packages)
      setInvoices(invRes.invoices)
      setSubscriptions(subRes.subscriptions)
      setMessage(`Loaded live Cloud registry data for ${data.institution.name}.`)
    } catch (err) {
      setError(
        `${err instanceof Error ? err.message : 'Lookup failed.'} — Showing local preview snapshot (start Laravel Cloud API on ${apiBaseUrl} for live calls).`
      )
    }
  }

  async function handleIssueDemo() {
    setError(null)
    setMessage(null)
    try {
      const created = await portalApi.createDemoInstitution(apiBaseUrl, {
        name: 'Greenhill Model Academy',
        edition: 'institution_suite',
        student_capacity: 1000,
        max_installations: 1,
      })
      setLookupCode(created.institution.institution_code)
      setIssuedKeyBanner(
        `Issued Licence ${created.licence.licence_id_code} · Key (save once): ${created.plain_licence_key}`
      )
      setIsDemoMode(false)
      const data = await portalApi.lookupInstitution(apiBaseUrl, created.institution.id)
      setOverview(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue demo licence (Cloud API offline).')
    }
  }

  async function handleOfflineActivate(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    const check = validateOfflineRequestPayload(reqJson)
    if (!check.valid) {
      setError(check.error ?? 'Invalid .emp-req JSON.')
      return
    }
    try {
      const envelope = await portalApi.activateOffline(apiBaseUrl, reqJson)
      setSignedResult(envelope)
      setMessage('Signed .emp-lic certificate generated. Download and import it on your school PC.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Offline activation failed.')
    }
  }

  function downloadSignedLic() {
    if (!signedResult) return
    const blob = new Blob([JSON.stringify(signedResult, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${signedResult.certificate.licence_id}.emp-lic`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleLoadReleases() {
    setError(null)
    setMessage(null)
    try {
      const data = await portalApi.listReleases(apiBaseUrl, releaseChannel)
      setReleases(data.items)
      setMessage(
        data.items.length === 0
          ? `No published ${releaseChannel} releases found yet.`
          : `Loaded ${data.items.length} signed ${releaseChannel} release(s).`
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load releases.')
    }
  }

  function downloadReleaseManifest(rel: PortalReleaseManifest) {
    const blob = new Blob([JSON.stringify(rel, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `emp-${rel.version}-${rel.channel}.manifest.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault()
    if (!overview) return
    setError(null)
    setMessage(null)
    try {
      const inv = await portalApi.createInvoice(apiBaseUrl, {
        institution_id: overview.institution.id,
        package_code: selectedPackage,
        billing_period: billingPeriod,
        payment_channel: paymentChannel,
      })
      setMessage(
        `Issued invoice ${inv.invoice_no} (${formatUgx(inv.total_minor, inv.currency_code)}). Entitlements activate upon verified payment.`
      )
      const invRes = await portalApi.listInvoices(apiBaseUrl, overview.institution.id)
      setInvoices(invRes.invoices)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invoice creation failed.')
    }
  }

  async function handleTransfer(
    licenceId: string,
    installationId: string,
    transferType: 'voluntary_release' | 'damaged_pc_recovery'
  ) {
    setError(null)
    setMessage(null)
    try {
      const res = await portalApi.requestTransfer(apiBaseUrl, {
        licence_id: licenceId,
        from_installation_id: installationId,
        transfer_type: transferType,
        reason: transferReason,
      })
      setMessage(`Transfer recorded (${res.status}).`)
      if (overview) {
        setOverview(await portalApi.lookupInstitution(apiBaseUrl, overview.institution.id))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed.')
    }
  }

  const totalLicences = overview?.licences.length ?? 0
  const activeLicences = overview?.licences.filter((l) => l.status === 'active').length ?? 0
  const maxSeats = overview?.licences.reduce((sum, l) => sum + l.max_installations, 0) ?? 0
  const usedSeats =
    overview?.licences.reduce(
      (sum, l) => sum + l.installations.filter((i) => i.status === 'active').length,
      0
    ) ?? 0
  const paidInvoices = invoices.filter((i) => i.status === 'paid').length
  const openInvoices = invoices.filter((i) => i.status !== 'paid').length

  const navItems: Array<{ id: PortalTab; label: string; group: string; icon: typeof LayoutGrid }> = [
    { id: 'overview', label: 'Licences & Seats', group: 'Licensing', icon: LayoutGrid },
    { id: 'offline', label: 'Offline Activation', group: 'Licensing', icon: FileKey2 },
    { id: 'releases', label: 'Lifetime Releases', group: 'Distribution', icon: Package },
    { id: 'billing', label: 'Cloud & AI Billing', group: 'Commercial', icon: CreditCard },
  ]

  return (
    <div
      className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]"
      style={
        {
          '--color-accent': theme.accent,
          '--color-accent-soft': theme.soft,
          '--color-cta': theme.cta,
        } as Record<string, string>
      }
    >
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/35 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Dashy Light Collapsible Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--color-border-subtle)] bg-[var(--color-surface)] transition-all duration-200 ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-[248px]'
        } ${mobileOpen ? 'w-[248px] translate-x-0' : 'w-[248px] -translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--color-border-subtle)] px-4">
          <div className={`flex items-center gap-2.5 overflow-hidden ${collapsed ? 'lg:hidden' : ''}`}>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-xs font-extrabold text-white"
              style={{ backgroundColor: theme.accent }}
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="truncate text-[14px] font-bold tracking-tight text-[var(--color-ink)]">
              EMP Licensing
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
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="rounded-[var(--radius-md)] p-1.5 text-[var(--color-muted)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!collapsed && overview && (
          <div className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-3 py-2.5 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
              Selected Institution
            </p>
            <p className="mt-0.5 truncate font-semibold text-[var(--color-ink)]">{overview.institution.name}</p>
            <span
              className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
              style={{ backgroundColor: theme.soft, color: theme.accent }}
            >
              {overview.institution.institution_code} · {isDemoMode ? 'Preview' : 'Live API'}
            </span>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id)
                    setMobileOpen(false)
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-[13px] font-medium transition-colors ${
                    collapsed ? 'lg:justify-center lg:px-2' : ''
                  }`}
                  style={
                    active
                      ? { backgroundColor: theme.soft, color: theme.accent, fontWeight: 600 }
                      : { color: 'var(--color-body)' }
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
                </button>
              )
            })}
          </div>
        </nav>

        {!collapsed && (
          <div className="border-t border-[var(--color-border-subtle)] p-3">
            <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
              <Palette className="h-3 w-3" /> Theme Accent
            </p>
            <div className="flex gap-1.5">
              {THEME_ACCENTS.map((t, i) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setThemeIdx(i)}
                  title={t.name}
                  className={`h-6 flex-1 rounded-[var(--radius-sm)] border ${
                    i === themeIdx ? 'ring-2 ring-slate-900' : 'border-[var(--color-border)]'
                  }`}
                  style={{ backgroundColor: t.accent }}
                />
              ))}
            </div>
          </div>
        )}
      </aside>

      <div className={`flex min-h-screen flex-col transition-all duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-[248px]'}`}>
        {/* Sticky dashy Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 sm:px-6">
          <div className="flex flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleLookup} className="flex flex-1 max-w-md items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
                <input
                  type="text"
                  required
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="Lookup Institution Code or UUID..."
                  className="h-9 w-full rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] pl-9 pr-3 text-xs text-[var(--color-ink)] focus:bg-[var(--color-surface)] focus:outline-none focus:ring-2"
                />
              </div>
              <button
                type="submit"
                className="h-9 rounded-full px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: theme.cta }}
              >
                Lookup
              </button>
            </form>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <input
              type="url"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              aria-label="Cloud API Base URL"
              className="hidden h-9 w-48 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-stripe)] px-2.5 font-mono text-[11px] md:block"
            />
            <button
              type="button"
              onClick={() => void handleIssueDemo()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Issue Demo Key</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 p-4 sm:p-6">
          {error && (
            <div role="alert" className="rounded-[var(--radius-md)] border border-red-200 bg-[var(--color-danger-soft)] px-4 py-2.5 text-xs font-medium text-[var(--color-danger)]">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-[var(--radius-md)] border border-emerald-200 bg-[#DCFCE7] px-4 py-2.5 text-xs font-medium text-[#15803D]">
              {message}
            </div>
          )}
          {issuedKeyBanner && (
            <div className="rounded-[var(--radius-md)] border border-amber-200 bg-[#FEF3C7] px-4 py-2.5 font-mono text-xs text-[#92400E]">
              {issuedKeyBanner}
            </div>
          )}

          {/* Header Row */}
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
                Customer Licensing Portal
              </h1>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                Home &raquo; <span style={{ color: theme.accent }}>{navItems.find((n) => n.id === activeTab)?.label}</span>
              </p>
            </div>
          </div>

          {/* Dashy KPI Strip */}
          {overview && (
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
                  <Award className="h-5 w-5" />
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-[var(--color-muted)]">Active Licences</p>
                  <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{activeLicences} / {totalLicences}</p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DBEAFE] text-[#2563EB]">
                  <Laptop className="h-5 w-5" />
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-[var(--color-muted)]">Machine Seats Used</p>
                  <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{usedSeats} / {maxSeats}</p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-[var(--color-muted)]">Active Add-On Plans</p>
                  <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">
                    {subscriptions.filter((s) => s.status === 'active').length}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5 py-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-[var(--color-muted)]">Invoices (Paid / Open)</p>
                  <p className="mt-1 text-lg font-bold text-[var(--color-ink)]">{paidInvoices} / {openInvoices}</p>
                </div>
              </div>
            </section>
          )}

          {/* TAB CONTENT */}
          {activeTab === 'overview' && overview && (
            <div className="space-y-4">
              {overview.licences.map((lic) => (
                <section
                  key={lic.id}
                  className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--color-ink)]">
                        {lic.licence_id_code} · <span className="capitalize">{lic.edition.replace('_', ' ')}</span>
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                        Capacity: {lic.student_capacity} students · Ownership: {lic.licence_type} · Updates: {lic.updates}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-[11px] font-semibold uppercase text-[#15803D]">
                      {lic.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-subtle)] pt-3">
                    <p className="text-xs font-semibold text-[var(--color-ink)]">
                      Bound Installations (Max {lic.max_installations})
                    </p>
                    <input
                      type="text"
                      value={transferReason}
                      onChange={(e) => setTransferReason(e.target.value)}
                      placeholder="Transfer reason"
                      className="h-8 w-56 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                    />
                  </div>

                  <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                          <th className="px-4 py-2.5 font-semibold">Computer Label</th>
                          <th className="px-4 py-2.5 font-semibold">Installation UUID</th>
                          <th className="px-4 py-2.5 font-semibold">Mode</th>
                          <th className="px-4 py-2.5 font-semibold">Status</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Transfer Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lic.installations.map((inst) => (
                          <tr key={inst.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                            <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                              {inst.machine_label ?? 'Unnamed PC'}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-[var(--color-muted)]">
                              {inst.installation_id}
                            </td>
                            <td className="px-4 py-3 capitalize">{inst.activation_mode}</td>
                            <td className="px-4 py-3 font-semibold uppercase text-[#15803D]">{inst.status}</td>
                            <td className="px-4 py-3 text-right">
                              {inst.status === 'active' && (
                                <div className="inline-flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void handleTransfer(lic.licence_id_code, inst.installation_id, 'voluntary_release')}
                                    className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--color-surface-muted)]"
                                  >
                                    Release PC
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleTransfer(lic.licence_id_code, inst.installation_id, 'damaged_pc_recovery')}
                                    className="rounded-[var(--radius-sm)] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#B45309]"
                                  >
                                    Damaged Recovery
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}

          {activeTab === 'offline' && (
            <form
              onSubmit={handleOfflineActivate}
              className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5"
            >
              <div>
                <h2 className="text-sm font-bold text-[var(--color-ink)]">Offline Activation Assistant (LIC-002)</h2>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  Paste the <code className="font-mono">.emp-req</code> JSON generated by your school computer to mint a signed Ed25519{' '}
                  <code className="font-mono">.emp-lic</code> certificate.
                </p>
              </div>
              <textarea
                required
                rows={8}
                value={reqJson}
                onChange={(e) => setReqJson(e.target.value)}
                placeholder='{"schema_version":1,"licence_key":"EMP-UG-...","institution_name":"...","installation_id":"...","device_fingerprint_hash":"sha256:..."}'
                className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 font-mono text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="h-9 rounded-full px-5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: theme.cta }}
                >
                  Sign Offline Certificate (.emp-lic)
                </button>
                {signedResult && (
                  <button
                    type="button"
                    onClick={downloadSignedLic}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-[#15803D] px-4 text-xs font-semibold text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download {signedResult.certificate.licence_id}.emp-lic
                  </button>
                )}
              </div>
            </form>
          )}

          {activeTab === 'releases' && (
            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[var(--color-ink)]">
                    Lifetime Desktop Releases &amp; Offline USB Installers (UPD-005)
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                    Download verified Cloudflare R2 Windows installers &amp; Ed25519 signed manifests.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={releaseChannel}
                    onChange={(e) => setReleaseChannel(e.target.value === 'beta' ? 'beta' : 'stable')}
                    className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  >
                    <option value="stable">Stable Channel</option>
                    <option value="beta">Beta Channel</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleLoadReleases()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: theme.cta }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Load Releases
                  </button>
                </div>
              </div>

              {releases.length === 0 ? (
                <p className="rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-4 text-xs text-[var(--color-muted)]">
                  Click Load Releases when connected to Cloud API to inspect signed installers.
                </p>
              ) : (
                <div className="divide-y divide-[var(--color-border-subtle)]">
                  {releases.map((rel) => (
                    <div key={`${rel.version}-${rel.channel}`} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--color-ink)]">
                          EMP Desktop v{rel.version} ({rel.channel} · {rel.platform})
                        </p>
                        <p className="font-mono text-[11px] text-[var(--color-muted)]">SHA-256: {rel.sha256}</p>
                      </div>
                      <div className="flex gap-2">
                        <a
                          href={rel.download_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-1.5 font-medium"
                        >
                          <Download className="h-3.5 w-3.5" /> Installer
                        </a>
                        <button
                          type="button"
                          onClick={() => downloadReleaseManifest(rel)}
                          className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-3 py-1.5 font-semibold text-white"
                          style={{ backgroundColor: theme.cta }}
                        >
                          <Download className="h-3.5 w-3.5" /> Manifest
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'billing' && (
            <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
              <h2 className="text-sm font-bold text-[var(--color-ink)]">
                Cloud &amp; AI Subscriptions &amp; Billing Invoices (BIL-001..006)
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {subscriptions.map((sub) => (
                  <div key={sub.category} className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 text-xs">
                    <p className="font-bold uppercase" style={{ color: theme.accent }}>
                      {sub.category} · {sub.package_code}
                    </p>
                    <p className="mt-1 text-[var(--color-body)]">
                      Status: <strong>{sub.status}</strong> · Expires: {sub.expires_at ?? '—'}
                    </p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCreateInvoice} className="grid grid-cols-1 items-end gap-3 rounded-[var(--radius-md)] bg-[var(--color-surface-stripe)] p-4 text-xs sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Package (Draft Pricing)</label>
                  <select
                    value={selectedPackage}
                    onChange={(e) => setSelectedPackage(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5"
                  >
                    {packages.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} — {formatUgx(p.monthly_price_minor, p.currency_code)}/mo
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={billingPeriod}
                    onChange={(e) => setBillingPeriod(e.target.value === 'annual' ? 'annual' : 'monthly')}
                    className="h-9 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                  <select
                    value={paymentChannel}
                    onChange={(e) => setPaymentChannel(e.target.value === 'bank_transfer' ? 'bank_transfer' : 'mobile_money')}
                    className="h-9 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2"
                  >
                    <option value="mobile_money">MoMo</option>
                    <option value="bank_transfer">Bank</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="h-9 rounded-full px-5 font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: theme.cta }}
                >
                  Create Invoice
                </button>
              </form>

              <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                      <th className="px-4 py-2.5 font-semibold">Invoice #</th>
                      <th className="px-4 py-2.5 font-semibold">Package</th>
                      <th className="px-4 py-2.5 font-semibold">Total</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="border-b border-[var(--color-border-subtle)] last:border-b-0">
                        <td className="px-4 py-2.5 font-mono">{inv.invoice_no}</td>
                        <td className="px-4 py-2.5">{inv.package_code} ({inv.billing_period})</td>
                        <td className="px-4 py-2.5 font-semibold">{formatUgx(inv.total_minor, inv.currency_code)}</td>
                        <td className="px-4 py-2.5 uppercase font-semibold text-[#15803D]">{inv.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}
