import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Award,
  Baby,
  Database,
  HardDrive,
  HeartHandshake,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import type { NavigationOptions } from '@/components/Topbar'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import {
  CHART_PALETTE,
  DonutBreakdownCard,
  PieBreakdownChart,
  type PieSliceItem,
} from '@/components/ui/overview-charts'
import { ModuleHeader, SurfaceCard, SurfaceCardHeader } from '@/components/ui/surface-card'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'
import { empBridge, type BrowserEcState } from '@/services/empBridge'

interface EarlyChildhoodDashboardViewProps {
  students: ManagedStudent[]
  activeStudentCount?: number
  capacityLimit?: number
  onNavigate: (id: SidebarItemId, options?: NavigationOptions) => void
  onNotice: (message: string) => void
}

const EC_PLAYGROUPS = [
  { name: 'Baby Class', ageBand: 'Ages 2–3 · Reception' },
  { name: 'Middle Class', ageBand: 'Ages 3–4 · Foundation' },
  { name: 'Top Class', ageBand: 'Ages 4–5 · Pre-Primary' },
] as const

function ratingPercent(rating: string): number {
  const r = rating.toLowerCase()
  if (r === 'exceeding') return 98
  if (r === 'achieved') return 88
  if (r === 'developing' || r === 'in_progress') return 68
  return 45
}

function getSeverityBadgeClass(severity: string | null): {
  card: string
  badge: string
  title: string
} {
  const s = (severity ?? 'moderate').toLowerCase()
  if (s === 'severe') {
    return {
      card: 'border-red-200 bg-[#FEF2F2]/70',
      badge: 'bg-[#FEE2E2] text-[#B91C1C]',
      title: 'text-[#B91C1C]',
    }
  }
  if (s === 'moderate') {
    return {
      card: 'border-amber-200 bg-[#FFFBEB]/70',
      badge: 'bg-[#FEF3C7] text-[#B45309]',
      title: 'text-[#B45309]',
    }
  }
  return {
    card: 'border-blue-200 bg-[#EFF6FF]/70',
    badge: 'bg-[#DBEAFE] text-[#1D4ED8]',
    title: 'text-[#1D4ED8]',
  }
}

export function EarlyChildhoodDashboardView({
  students,
  activeStudentCount = 4,
  capacityLimit = 1000,
  onNavigate,
  onNotice,
}: EarlyChildhoodDashboardViewProps) {
  const { school, terms, setActiveLevelFilter } = useSchoolConfig()
  const [ecData, setEcData] = useState<BrowserEcState | null>(null)

  useEffect(() => {
    let active = true
    void empBridge.getEcData().then((data) => {
      if (active) setEcData(data)
    })
    return () => {
      active = false
    }
  }, [])

  const pickups = ecData?.pickups ?? []
  const milestones = ecData?.milestones ?? []
  const careLogs = ecData?.careLogs ?? []
  const allergies = ecData?.allergies ?? []
  const domains = ecData?.domains ?? []

  const rosterPickups = pickups.filter((p) => p.verification_method !== 'temp_code').length
  const tempCodePickups = pickups.filter((p) => p.verification_method === 'temp_code').length
  const severeAllergies = allergies.filter(
    (a) => (a.severity ?? '').toLowerCase() === 'severe'
  ).length

  const domainBars = useMemo(() => {
    return domains.map((d) => {
      const matches = milestones.filter(
        (m) => m.domain_name.toLowerCase() === d.name.toLowerCase()
      )
      const avg =
        matches.length > 0
          ? Math.round(matches.reduce((acc, m) => acc + ratingPercent(m.rating), 0) / matches.length)
          : 72
      return { ...d, avg, count: matches.length }
    })
  }, [domains, milestones])

  const avgMastery = useMemo(() => {
    if (domainBars.length === 0) return 0
    return Math.round(domainBars.reduce((sum, d) => sum + d.avg, 0) / domainBars.length)
  }, [domainBars])

  const playgroupSlices = useMemo<PieSliceItem[]>(() => {
    const directCounts = EC_PLAYGROUPS.map((pg) => ({
      ...pg,
      count: students.filter((s) => s.classLevel.toLowerCase() === pg.name.toLowerCase()).length,
    }))
    const hasDirectMatches = directCounts.some((pg) => pg.count > 0)
    const counts = hasDirectMatches
      ? directCounts
      : EC_PLAYGROUPS.map((pg, idx) => ({
          ...pg,
          count:
            Math.floor(students.length / EC_PLAYGROUPS.length) +
            (idx < students.length % EC_PLAYGROUPS.length ? 1 : 0),
        }))

    return counts.map((pg, idx) => ({
      id: pg.name,
      label: pg.name,
      sublabel: pg.ageBand,
      value: Math.max(0, pg.count),
      displayValue: `${pg.count} ${
        pg.count === 1 ? terms.learnerSingular.toLowerCase() : terms.learnerPlural.toLowerCase()
      }`,
      color: CHART_PALETTE[idx % CHART_PALETTE.length]!,
    }))
  }, [students, terms.learnerPlural, terms.learnerSingular])

  const totalGateMix = rosterPickups + tempCodePickups

  return (
    <div className="space-y-4">
      <ModuleHeader
        title={`${school.schoolName} · Early Childhood`}
        badge="Early Childhood Edition"
        breadcrumb={{ current: 'Dashboard' }}
        actions={
          <>
            {school.editionScope === 'institution_suite' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveLevelFilter('all')}
                className="h-9 rounded-[var(--radius-md)]"
              >
                All Editions
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onNavigate('ec-care')}
              className="h-9 rounded-[var(--radius-md)]"
            >
              <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
              Log Daily Care
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => onNavigate('ec-pickup')}
              className="h-9 rounded-[var(--radius-md)] px-4"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Pickup Gate
            </Button>
          </>
        }
      />

      <KpiCardGrid ariaLabel="Early childhood metrics">
        <KpiCard
          label={`Enrolled ${terms.learnerPlural}`}
          value={students.length}
          helper={`${EC_PLAYGROUPS.length} active playgroups`}
          icon={Baby}
          tone="blue"
          onClick={() => onNavigate('students')}
        />
        <KpiCard
          label="Verified Pickups"
          value={pickups.length}
          helper={`${rosterPickups} roster · ${tempCodePickups} temp ID`}
          icon={ShieldCheck}
          tone="emerald"
          onClick={() => onNavigate('ec-pickup')}
        />
        <KpiCard
          label="Domain Mastery"
          value={`${avgMastery}%`}
          helper={`${milestones.length} observations logged`}
          icon={Sparkles}
          tone="amber"
          onClick={() => onNavigate('ec-milestones')}
        />
        <KpiCard
          label="Allergy Alerts"
          value={allergies.length}
          helper={`${severeAllergies} severe action plans`}
          icon={AlertCircle}
          tone="rose"
          onClick={() => onNavigate('ec-allergies')}
        />
      </KpiCardGrid>

      <section
        aria-label="Early childhood developmental and gate analytics"
        className="grid grid-cols-1 gap-4 xl:grid-cols-12"
      >
        <SurfaceCard className="min-w-0 space-y-4 xl:col-span-4">
          <SurfaceCardHeader
            title="Developmental Domain Mastery"
            subtitle="Progress across early learning areas"
            action={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('ec-milestones')}
                className="h-7 gap-1 px-2 text-[11px] font-semibold text-[var(--color-accent)]"
              >
                View All
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Button>
            }
          />
          {domainBars.length > 0 ? (
            <div className="space-y-3">
              {domainBars.map((d) => (
                <div key={d.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-[var(--color-ink)]">{d.name}</span>
                    <span className="shrink-0 tabular-nums text-[var(--color-muted)]">
                      {d.count} obs ·{' '}
                      <strong className="font-semibold text-[var(--color-accent)]">{d.avg}%</strong>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-accent)]"
                      style={{ width: `${d.avg}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-xs text-[var(--color-muted)]">
              Loading developmental domains...
            </p>
          )}
        </SurfaceCard>

        <SurfaceCard className="min-w-0 space-y-4 xl:col-span-5">
          <SurfaceCardHeader
            title="Playgroup Distribution"
            subtitle={`${terms.learnerPlural} across early years cohorts`}
            onMenuClick={() => onNavigate('students')}
            menuLabel="View enrolled children"
          />
          <PieBreakdownChart items={playgroupSlices} ariaLabel="Playgroup distribution pie chart" />
        </SurfaceCard>

        <DonutBreakdownCard
          title="Pickup Verification Mix"
          ariaLabel="Pickup verification split"
          onMenuClick={() => onNavigate('ec-pickup')}
          className="min-w-0 xl:col-span-3"
          segments={[
            {
              label: 'Authorised Roster',
              value: totalGateMix > 0 ? rosterPickups : 1,
              displayValue: String(rosterPickups),
              color: '#16A34A',
            },
            {
              label: 'Temp Code + ID',
              value: totalGateMix > 0 ? tempCodePickups : 1,
              displayValue: String(tempCodePickups),
              color: '#2563EB',
            },
          ]}
        />
      </section>

      <section
        aria-label="Recent gate activity and care alerts"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        <SurfaceCard className="min-w-0 space-y-4 lg:col-span-7">
          <SurfaceCardHeader
            title="Recent Pickup Gate Log"
            subtitle="Latest guardian check-ins and releases"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('ec-pickup')}
                className="h-8 gap-1.5 px-3 text-xs"
              >
                Open Pickup Gate
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            }
          />

          <DataTableShell>
            <DataTable>
              <DataTableHead>
                <DataTableTh>{terms.learnerSingular}</DataTableTh>
                <DataTableTh>Escort / Guardian</DataTableTh>
                <DataTableTh>Verification</DataTableTh>
                <DataTableTh align="right">Time</DataTableTh>
              </DataTableHead>
              <tbody>
                {pickups.slice(0, 5).map((p) => (
                  <DataTableRow key={p.id}>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-[var(--color-ink)]">{p.student_name}</p>
                      <p className="text-[11px] tabular-nums text-[var(--color-muted)]">
                        {p.log_date}
                      </p>
                    </td>
                    <td className="px-3 py-3 font-medium text-[var(--color-body)]">
                      {p.pickup_person_name ?? '—'}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                          p.verification_method === 'temp_code'
                            ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                            : 'bg-[#DCFCE7] text-[#15803D]'
                        )}
                      >
                        {p.verification_method === 'temp_code'
                          ? 'Temp Code + ID'
                          : 'Authorised Roster'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--color-muted)]">
                      {p.checked_out_at ?? p.checked_in_at ?? 'Logged'}
                    </td>
                  </DataTableRow>
                ))}
                {pickups.length === 0 && (
                  <DataTableEmpty colSpan={4} message="No gate events logged yet today." />
                )}
              </tbody>
            </DataTable>
          </DataTableShell>
        </SurfaceCard>

        <SurfaceCard className="min-w-0 space-y-4 lg:col-span-5">
          <SurfaceCardHeader
            title="Care & Allergy Watch"
            subtitle="Active medical safety plans & daily wellbeing"
            action={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('ec-allergies')}
                className="h-7 gap-1 px-2 text-[11px] font-semibold text-[var(--color-accent)]"
              >
                Manage
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Button>
            }
          />

          <div className="space-y-2.5">
            {allergies.slice(0, 3).map((a) => {
              const tone = getSeverityBadgeClass(a.severity)
              return (
                <div
                  key={a.id}
                  className={cn('rounded-[var(--radius-md)] border p-3 text-xs', tone.card)}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={cn('font-semibold', tone.title)}>
                      {a.student_name} — {a.title}
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
                        tone.badge
                      )}
                    >
                      {a.severity ?? 'moderate'}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--color-body)]">{a.action_plan}</p>
                </div>
              )
            })}
            {allergies.length === 0 && (
              <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] py-4 text-center text-xs text-[var(--color-muted)]">
                No active allergy alerts recorded.
              </p>
            )}
          </div>

          <div className="border-t border-[var(--color-border-subtle)] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                Latest Daily Care
              </p>
              <button
                type="button"
                onClick={() => onNavigate('ec-care')}
                className="text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
              >
                Daily Care &rarr;
              </button>
            </div>
            <div className="space-y-2">
              {careLogs.slice(0, 2).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)]/50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--color-ink)]">
                      {c.student_name}
                    </p>
                    <p className="truncate text-[11px] text-[var(--color-muted)]">
                      {c.meals_json ?? 'Meals logged'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="inline-flex rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                      {c.mood ?? 'Happy'}
                    </span>
                    <p className="mt-0.5 text-[10px] tabular-nums text-[var(--color-muted)]">
                      Nap: {c.nap_minutes ?? 0}m
                    </p>
                  </div>
                </div>
              ))}
              {careLogs.length === 0 && (
                <p className="text-xs text-[var(--color-muted)]">
                  No daily care entries recorded yet today.
                </p>
              )}
            </div>
          </div>
        </SurfaceCard>
      </section>

      <SurfaceCard
        as="section"
        padding="none"
        ariaLabel="Local engine and compliance status"
        className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
      >
        <div className="flex items-center gap-2 font-semibold text-[#15803D]">
          <Database className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
          <span>
            Offline-First Engine Ready · EARLY CHILDHOOD ({school.currencyCode})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[var(--color-body)]">
          <button
            type="button"
            onClick={() => onNavigate('platform-ops', { platformTab: 'backups' })}
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[var(--color-accent)]"
          >
            <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
            Backups &amp; Export
          </button>
          <button
            type="button"
            onClick={() => {
              onNotice('Early Childhood sync status checked.')
              onNavigate('platform-ops', { platformTab: 'cloud' })
            }}
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[var(--color-accent)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Cloudflare R2 &amp; Sync
          </button>
          <button
            type="button"
            onClick={() => onNavigate('platform-ops', { platformTab: 'licensing' })}
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[var(--color-accent)]"
          >
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            Licence: Perpetual ({activeStudentCount}/{capacityLimit} cap)
          </button>
        </div>
      </SurfaceCard>
    </div>
  )
}
