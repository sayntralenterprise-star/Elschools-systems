import { useState, type ReactNode } from 'react'
import {
  Banknote,
  BookOpen,
  CalendarCheck2,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardCheck,
  DatabaseBackup,
  GraduationCap,
  LayoutGrid,
  Menu,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Users,
  UsersRound,
  WifiOff,
  X,
} from 'lucide-react'
import {
  COMPARISON_ROWS,
  EDITIONS,
  FAQS,
  PRICING_PILLARS,
  SHARED_CORE_FEATURES,
  type EditionId,
} from '../data/editions'

const PORTAL_URL = 'http://localhost:5174/'

const PRIMARY_BTN =
  'inline-flex items-center justify-center rounded-full bg-[var(--color-cta)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-cta-hover)]'

const SECONDARY_BTN =
  'inline-flex items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]'

function Section({
  id,
  surface = false,
  children,
}: {
  id: string
  surface?: boolean
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className={`border-b border-[var(--color-border-subtle)] py-16 sm:py-24 ${
        surface ? 'bg-[var(--color-surface)]' : 'bg-[var(--color-canvas)]'
      }`}
    >
      <div className="mx-auto max-w-6xl px-6">{children}</div>
    </section>
  )
}

function SectionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
}) {
  return (
    <div className="max-w-2xl space-y-3">
      {eyebrow && (
        <span className="inline-flex items-center rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-accent)]">
          {eyebrow}
        </span>
      )}
      <h2 className="text-3xl font-bold tracking-tight text-[var(--color-ink)]">{title}</h2>
      {subtitle && <p className="text-base leading-7 text-[var(--color-body)]">{subtitle}</p>}
    </div>
  )
}

function Nav() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6 sm:gap-6">
        <a
          href="#top"
          className="inline-flex shrink-0 items-center gap-2.5 text-base font-bold tracking-tight text-[var(--color-ink)]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white">
            <GraduationCap className="h-4 w-4" />
          </span>
          <span>EduManage Pro</span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 text-sm font-medium text-[var(--color-body)] md:flex"
        >
          <a href="#editions" className="transition-colors hover:text-[var(--color-accent)]">
            Editions
          </a>
          <a href="#features" className="transition-colors hover:text-[var(--color-accent)]">
            Features
          </a>
          <a href="#compare" className="transition-colors hover:text-[var(--color-accent)]">
            Compare
          </a>
          <a href="#pricing" className="transition-colors hover:text-[var(--color-accent)]">
            Pricing
          </a>
          <a href="#faq" className="transition-colors hover:text-[var(--color-accent)]">
            FAQ
          </a>
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          <a href={PORTAL_URL} target="_blank" rel="noreferrer" className={SECONDARY_BTN}>
            Sign in
          </a>
          <a href="#contact" className={PRIMARY_BTN}>
            Get started
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-expanded={mobileNavOpen}
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-2 text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] md:hidden"
        >
          {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileNavOpen && (
        <div className="space-y-3 border-t border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-6 py-4 md:hidden">
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col space-y-2 text-sm font-medium text-[var(--color-body)]"
          >
            {[
              { href: '#editions', label: 'Editions' },
              { href: '#features', label: 'Features' },
              { href: '#compare', label: 'Compare' },
              { href: '#pricing', label: 'Pricing' },
              { href: '#faq', label: 'FAQ' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="rounded-[var(--radius-md)] px-2 py-1.5 transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex flex-col gap-2.5 border-t border-[var(--color-border-subtle)] pt-3 sm:flex-row">
            <a href={PORTAL_URL} target="_blank" rel="noreferrer" className={SECONDARY_BTN}>
              Sign in
            </a>
            <a
              href="#contact"
              onClick={() => setMobileNavOpen(false)}
              className={PRIMARY_BTN}
            >
              Get started
            </a>
          </div>
        </div>
      )}
    </header>
  )
}

function ProductFrame() {
  const kpiCards = [
    {
      label: 'Students',
      value: '1,248',
      icon: Users,
      bg: 'bg-[#DBEAFE]',
      fg: 'text-[#2563EB]',
    },
    {
      label: 'Attendance Today',
      value: '96.4%',
      icon: UserCheck,
      bg: 'bg-[#DCFCE7]',
      fg: 'text-[#16A34A]',
    },
    {
      label: 'Staff & Parents',
      value: '940',
      icon: UsersRound,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#D97706]',
    },
    {
      label: 'Fees Collected',
      value: 'UGX 84.2M',
      icon: Banknote,
      bg: 'bg-[#FEE2E2]',
      fg: 'text-[#DC2626]',
    },
  ]

  const sidebarItems = [
    { label: 'Dashboard', icon: LayoutGrid, active: true },
    { label: 'Students', icon: Users, active: false },
    { label: 'Academics', icon: BookOpen, active: false },
    { label: 'Attendance', icon: CalendarCheck2, active: false },
    { label: 'Fees Collection', icon: CircleDollarSign, active: false },
    { label: 'AI Assistant', icon: Sparkles, active: false },
  ]

  return (
    <div className="mx-auto mt-14 max-w-5xl overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-md">
      {/* Authentic Dashy Official UI Preview Shell */}
      <div className="grid grid-cols-1 md:grid-cols-[13.5rem_1fr]">
        {/* Dashy White Sidebar */}
        <div className="hidden border-r border-[var(--color-border-subtle)] bg-[var(--color-surface)] md:flex md:flex-col">
          <div className="flex h-14 items-center gap-2 border-b border-[var(--color-border-subtle)] px-4">
            <span className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent)] text-[10px] font-bold text-white">
              EM
            </span>
            <span className="text-xs font-bold tracking-tight text-[var(--color-ink)]">
              LMSTICK Academy
            </span>
          </div>
          <div className="space-y-1 p-3 text-left">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
              Overview
            </p>
            {sidebarItems.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.label}
                  className={`flex items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs font-medium ${
                    item.active
                      ? 'bg-[var(--color-accent-soft)] font-semibold text-[var(--color-accent)]'
                      : 'text-[var(--color-body)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Dashy Topbar + Canvas */}
        <div className="flex flex-col bg-[var(--color-canvas)]">
          <div className="flex h-14 items-center justify-between border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-5">
            <div className="flex h-8 w-52 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-3 text-[11px] text-[var(--color-muted)]">
              <Search className="h-3.5 w-3.5" />
              <span>Search modules or students...</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="hidden rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-accent)] sm:inline-flex">
                Offline-First
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-avatar-bg)] text-[10px] font-bold text-white">
                SZ
              </span>
            </div>
          </div>

          <div className="space-y-4 p-5 text-left sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[var(--color-ink)]">
                  Institution Overview
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  Home &raquo;{' '}
                  <span className="font-medium text-[var(--color-accent)]">Overview</span>
                </p>
              </div>
              <span className="rounded-full bg-[var(--color-cta)] px-3 py-1 text-[11px] font-semibold text-white">
                + Record Entry
              </span>
            </div>

            {/* Dashy 4 Round-Icon KPI Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {kpiCards.map((card) => {
                const Icon = card.icon
                return (
                  <div
                    key={card.label}
                    className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-3.5"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${card.bg} ${card.fg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-medium text-[var(--color-muted)]">
                        {card.label}
                      </p>
                      <p className="mt-0.5 text-sm font-bold tracking-tight text-[var(--color-ink)]">
                        {card.value}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Dashy Dual-Wave Collections Chart Card */}
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  Fee Collections &amp; Term Attendance Trend
                </p>
                <div className="flex items-center gap-3 text-[11px] text-[var(--color-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> Total Collections
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#93C5FD]" /> Tuition Fees
                  </span>
                </div>
              </div>
              <svg
                viewBox="0 0 640 165"
                className="h-36 w-full"
                role="img"
                aria-label="Enrolment and attendance overview trend"
              >
                <line x1="0" y1="35" x2="640" y2="35" stroke="#eff1f5" strokeWidth="1" />
                <line x1="0" y1="80" x2="640" y2="80" stroke="#eff1f5" strokeWidth="1" />
                <line x1="0" y1="125" x2="640" y2="125" stroke="#eff1f5" strokeWidth="1" />
                <path
                  d="M 0 120 C 90 112, 160 95, 230 88 C 310 78, 390 54, 470 46 C 540 38, 595 26, 640 18 L 640 155 L 0 155 Z"
                  fill="#2563EB"
                  fillOpacity="0.88"
                />
                <path
                  d="M 0 138 C 90 132, 160 118, 230 112 C 310 106, 390 88, 470 80 C 540 74, 595 62, 640 54 L 640 155 L 0 155 Z"
                  fill="#DCE8FD"
                  fillOpacity="0.92"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Hero() {
  return (
    <section
      id="top"
      className="border-b border-[var(--color-border-subtle)] bg-[var(--color-canvas)] pt-14 pb-20 sm:pt-20 sm:pb-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-3xl space-y-6 text-center">
          <span className="inline-flex items-center rounded-full bg-[var(--color-accent-soft)] px-3.5 py-1 text-xs font-semibold text-[var(--color-accent)]">
            School management software for Uganda
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-[var(--color-ink)] sm:text-5xl">
            One platform for every level of education.
          </h1>
          <p className="text-base leading-7 text-[var(--color-body)]">
            EduManage Pro runs fully offline on your school computer with our clean Dashy
            workspace. Choose the edition that matches your school — from nursery to university —
            and own it with a one-time licence and lifetime updates.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a href="#editions" className={PRIMARY_BTN}>
              Explore editions
            </a>
            <a href="#compare" className={SECONDARY_BTN}>
              Compare plans
            </a>
          </div>
          <p className="text-sm text-[var(--color-muted)]">
            Works offline &middot; Unlimited staff accounts &middot; Your data, always exportable
          </p>
        </div>

        <ProductFrame />
      </div>
    </section>
  )
}

function Editions({
  selectedEdition,
  onSelectEdition,
}: {
  selectedEdition: EditionId
  onSelectEdition: (id: EditionId) => void
}) {
  const active = EDITIONS.find((e) => e.id === selectedEdition) ?? EDITIONS[1]!

  return (
    <Section id="editions" surface>
      <div className="space-y-10">
        <SectionHeader
          eyebrow="Editions"
          title="Choose the edition that fits your school"
          subtitle="Start with the academic workflows built for your institution level. Every edition includes the complete Shared Core."
        />

        <div
          className="inline-flex flex-wrap gap-1.5 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-1.5"
          role="tablist"
          aria-label="Editions"
        >
          {EDITIONS.map((ed) => {
            const isActive = ed.id === active.id
            return (
              <button
                key={ed.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectEdition(ed.id)}
                className={`rounded-[var(--radius-md)] px-4 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--color-accent-soft)] font-semibold text-[var(--color-accent)]'
                    : 'text-[var(--color-body)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink)]'
                }`}
              >
                {ed.name}
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 gap-12 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/60 p-6 sm:p-10 lg:grid-cols-2">
          <div className="space-y-5">
            <div className="space-y-2">
              <h3 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
                {active.name}
              </h3>
              <p className="text-base text-[var(--color-muted)]">{active.tagline}</p>
            </div>

            <p className="text-base leading-7 text-[var(--color-body)]">{active.description}</p>

            <p className="text-sm text-[var(--color-muted)]">
              <span className="font-semibold text-[var(--color-ink)]">Best for:</span>{' '}
              {active.bestFor}
            </p>

            <p className="text-sm text-[var(--color-muted)]">
              <span className="font-semibold text-[var(--color-ink)]">Windows installer:</span>{' '}
              <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-ink)]">
                {active.installerName}
              </span>
            </p>

            <div className="pt-2">
              <a href="#contact" className={PRIMARY_BTN}>
                Get this edition
              </a>
            </div>
          </div>

          <div className="space-y-6 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6">
            <h4 className="text-sm font-semibold text-[var(--color-ink)]">What&apos;s included</h4>

            <ul className="space-y-4">
              {active.included.map((item) => (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    <Check className="h-3 w-3" />
                  </span>
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-[var(--color-ink)]">
                      {item.title}
                    </div>
                    {item.detail && (
                      <div className="text-sm text-[var(--color-muted)]">{item.detail}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="border-t border-[var(--color-border-subtle)] pt-4">
              <p className="text-sm text-[var(--color-muted)]">
                Plus everything in the{' '}
                <a
                  href="#features"
                  className="font-semibold text-[var(--color-accent)] hover:underline"
                >
                  Shared Core
                </a>
                .
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-sm text-[var(--color-muted)]">
          Running more than one level? The{' '}
          <button
            type="button"
            onClick={() => onSelectEdition('institution_suite')}
            className="font-semibold text-[var(--color-accent)] hover:underline"
          >
            Institution Suite
          </button>{' '}
          includes every edition in one system.
        </p>
      </div>
    </Section>
  )
}

function featureIcon(id: string) {
  switch (id) {
    case 'offline':
      return { icon: <WifiOff className="h-5 w-5" />, bg: 'bg-[#DBEAFE]', fg: 'text-[#2563EB]' }
    case 'users':
      return { icon: <Users className="h-5 w-5" />, bg: 'bg-[#DCFCE7]', fg: 'text-[#16A34A]' }
    case 'finance':
      return { icon: <Banknote className="h-5 w-5" />, bg: 'bg-[#FEF3C7]', fg: 'text-[#D97706]' }
    case 'admissions':
      return {
        icon: <ClipboardCheck className="h-5 w-5" />,
        bg: 'bg-[var(--color-accent-soft)]',
        fg: 'text-[var(--color-accent)]',
      }
    case 'backups':
      return {
        icon: <DatabaseBackup className="h-5 w-5" />,
        bg: 'bg-[#FEE2E2]',
        fg: 'text-[#DC2626]',
      }
    default:
      return {
        icon: <RefreshCw className="h-5 w-5" />,
        bg: 'bg-[#DBEAFE]',
        fg: 'text-[#2563EB]',
      }
  }
}

function Features() {
  return (
    <Section id="features">
      <div className="space-y-12">
        <SectionHeader
          eyebrow="Included in every edition"
          title="Everything a school needs, built in"
        />

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SHARED_CORE_FEATURES.map((feat) => {
            const visual = featureIcon(feat.id)
            return (
              <div
                key={feat.id}
                className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6"
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-full ${visual.bg} ${visual.fg}`}
                >
                  {visual.icon}
                </div>
                <h3 className="text-base font-bold text-[var(--color-ink)]">{feat.title}</h3>
                <p className="text-sm leading-6 text-[var(--color-body)]">{feat.body}</p>
              </div>
            )
          })}
        </div>
      </div>
    </Section>
  )
}

function CompareCell({ value }: { value: boolean | 'Optional' }) {
  if (value === true) {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
        <Check className="h-3.5 w-3.5" />
      </span>
    )
  }
  if (value === false) {
    return <span className="text-[var(--color-border)]">&mdash;</span>
  }
  return (
    <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-muted)]">
      Optional
    </span>
  )
}

function Compare() {
  return (
    <Section id="compare" surface>
      <div className="space-y-10">
        <SectionHeader eyebrow="Matrix" title="Compare editions" />

        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)] text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                  <th className="px-6 py-4">Feature</th>
                  <th className="px-4 py-4 text-center">Early Childhood</th>
                  <th className="px-4 py-4 text-center">Primary</th>
                  <th className="px-4 py-4 text-center">Secondary</th>
                  <th className="px-4 py-4 text-center">Higher Ed</th>
                  <th className="px-4 py-4 text-center text-[var(--color-accent)]">Suite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-subtle)] text-sm">
                {COMPARISON_ROWS.map((row, idx) => (
                  <tr
                    key={row.feature}
                    className={idx % 2 === 1 ? 'bg-[var(--color-surface-stripe)]' : ''}
                  >
                    <td className="px-6 py-4 font-medium text-[var(--color-ink)]">
                      {row.feature}
                    </td>
                    <td className="px-4 py-4 text-center">
                      <CompareCell value={row.early_childhood} />
                    </td>
                    <td className="px-4 py-4 text-center">
                      <CompareCell value={row.primary} />
                    </td>
                    <td className="px-4 py-4 text-center">
                      <CompareCell value={row.secondary} />
                    </td>
                    <td className="px-4 py-4 text-center">
                      <CompareCell value={row.higher_ed} />
                    </td>
                    <td className="px-4 py-4 text-center">
                      <CompareCell value={row.institution_suite} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Section>
  )
}

function Pricing() {
  return (
    <Section id="pricing">
      <div className="space-y-12">
        <SectionHeader
          eyebrow="Commercial Model"
          title="Simple, fair pricing"
          subtitle="Pay once for the software. Add cloud or AI only if you want them."
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PRICING_PILLARS.map((pillar, idx) => {
            const isPrimary = idx === 0
            return (
              <div
                key={pillar.id}
                className={`flex flex-col justify-between gap-8 rounded-[var(--radius-lg)] border bg-[var(--color-surface)] p-7 ${
                  isPrimary
                    ? 'border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]/20'
                    : 'border-[var(--color-border-subtle)]'
                }`}
              >
                <div className="space-y-6">
                  <div className="space-y-1.5">
                    {isPrimary && (
                      <span className="inline-block rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-accent)]">
                        Core Ownership
                      </span>
                    )}
                    <h3 className="text-lg font-bold text-[var(--color-ink)]">{pillar.name}</h3>
                    <p className="text-sm text-[var(--color-muted)]">{pillar.billing}</p>
                  </div>

                  <ul className="space-y-3">
                    {pillar.items.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm text-[var(--color-body)]"
                      >
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href="#contact"
                  className={`${isPrimary ? PRIMARY_BTN : SECONDARY_BTN} w-full`}
                >
                  Contact sales
                </a>
              </div>
            )
          })}
        </div>
      </div>
    </Section>
  )
}

function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <Section id="faq" surface>
      <div className="max-w-3xl space-y-10">
        <SectionHeader eyebrow="Support" title="Frequently asked questions" />

        <div className="divide-y divide-[var(--color-border-subtle)] rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-6">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx
            return (
              <div key={item.question}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left text-sm font-semibold text-[var(--color-ink)] sm:text-base"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[var(--color-muted)] transition-transform ${
                      isOpen ? 'rotate-180 text-[var(--color-accent)]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm leading-7 text-[var(--color-body)] sm:text-base">
                    {item.answer}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </Section>
  )
}

function Cta() {
  return (
    <Section id="contact">
      <div className="space-y-6 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-6 py-14 text-center sm:px-10">
        <div className="mx-auto max-w-xl space-y-3">
          <span className="inline-flex items-center rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-accent)]">
            Get Started
          </span>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--color-ink)]">
            Ready to modernise your school?
          </h2>
          <p className="text-base leading-7 text-[var(--color-body)]">
            Book a walkthrough for your school level or activate an existing institution licence
            in the portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <a href="mailto:sales@edumanage.pro" className={PRIMARY_BTN}>
            Request a demo
          </a>
          <a href={PORTAL_URL} target="_blank" rel="noreferrer" className={SECONDARY_BTN}>
            Activate a licence
          </a>
        </div>
      </div>
    </Section>
  )
}

function Footer() {
  return (
    <footer className="bg-[var(--color-surface)] py-10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent)] text-white">
            <GraduationCap className="h-3.5 w-3.5" />
          </span>
          <span className="text-sm font-bold text-[var(--color-ink)]">EduManage Pro</span>
          <span className="text-sm text-[var(--color-muted)]">&copy; 2026 EduManage Pro</span>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6 text-sm text-[var(--color-muted)]"
        >
          <a href="#editions" className="transition-colors hover:text-[var(--color-accent)]">
            Editions
          </a>
          <a href="#features" className="transition-colors hover:text-[var(--color-accent)]">
            Features
          </a>
          <a href="#pricing" className="transition-colors hover:text-[var(--color-accent)]">
            Pricing
          </a>
          <a href="#faq" className="transition-colors hover:text-[var(--color-accent)]">
            FAQ
          </a>
        </nav>
      </div>
    </footer>
  )
}

export function App() {
  const [selectedEdition, setSelectedEdition] = useState<EditionId>('primary')

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <Nav />
      <main className="flex-1">
        <Hero />
        <div className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] py-10">
          <div className="mx-auto max-w-6xl px-6">
            <p className="text-center text-sm font-medium text-[var(--color-muted)]">
              Built for nurseries, primary and secondary schools, colleges and universities.
            </p>
          </div>
        </div>
        <Editions
          selectedEdition={selectedEdition}
          onSelectEdition={setSelectedEdition}
        />
        <Features />
        <Compare />
        <Pricing />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </div>
  )
}
