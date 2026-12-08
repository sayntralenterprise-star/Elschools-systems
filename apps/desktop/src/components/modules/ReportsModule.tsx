import { useState } from 'react'
import { Award, CheckCircle2, Download, GraduationCap, Printer, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { SegmentedBreakdownCard } from '@/components/ui/overview-charts'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { exportDocument, type ExportFormat } from '@/lib/exportEngine'

type ReportTab = 'institutional' | 'academic' | 'financial' | 'attendance' | 'staff'

const INSTITUTIONAL_METRICS = [
  { label: 'Total Enrolled Students', value: '150,000', delta: '+4.2% vs last term' },
  { label: 'Student to Teacher Ratio', value: '18 : 1', delta: 'Target <= 22 : 1' },
  { label: 'Term Retention Rate', value: '98.4%', delta: '+0.6% YoY' },
  { label: 'Overall Pass Rate', value: '93.8%', delta: '+1.9% vs Term 1' },
] as const

const ACADEMIC_REPORT_ROWS = [
  { subject: 'Physics (PHY-301)', avgScore: 89, passRate: 96, distinctions: 42 },
  { subject: 'Chemistry (CHM-302)', avgScore: 86, passRate: 94, distinctions: 38 },
  { subject: 'Biology (BIO-304)', avgScore: 91, passRate: 98, distinctions: 51 },
  { subject: 'Calculus & Stats (MTH-305)', avgScore: 82, passRate: 89, distinctions: 29 },
  { subject: 'Financial Accounting (ACC-201)', avgScore: 85, passRate: 92, distinctions: 33 },
] as const

const FINANCIAL_REPORT_ROWS = [
  { category: 'Tuition & Lab Fees Billed', baseUsd: 193000, share: '100%' },
  { category: 'Collected via Bank Transfer', baseUsd: 98400, share: '51%' },
  { category: 'Collected via Mobile Money', baseUsd: 61200, share: '32%' },
  { category: 'Collected via Cash', baseUsd: 19800, share: '10%' },
  { category: 'Outstanding Arrears', baseUsd: 13600, share: '7%' },
] as const

const ATTENDANCE_REPORT_ROWS = [
  { group: 'Grade 10', present: '94.2%', late: '3.1%', absent: '2.7%', alerts: 18 },
  { group: 'Grade 11', present: '95.8%', late: '2.4%', absent: '1.8%', alerts: 11 },
  { group: 'Grade 12', present: '96.9%', late: '1.7%', absent: '1.4%', alerts: 6 },
] as const

const STAFF_REPORT_ROWS = [
  { department: 'Science', headcount: 42, avgLoad: '21 / 26 periods', basePayrollUsd: 184200, rating: '4.8 / 5.0' },
  { department: 'Commerce', headcount: 28, avgLoad: '19 / 24 periods', basePayrollUsd: 112400, rating: '4.6 / 5.0' },
  { department: 'Arts & Humanities', headcount: 34, avgLoad: '20 / 24 periods', basePayrollUsd: 131800, rating: '4.7 / 5.0' },
] as const

interface ReportsModuleProps {
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function ReportsModule({ onNavigateHome, onNotice }: ReportsModuleProps) {
  const { school, formatCurrency, sessionOptions } = useSchoolConfig()
  const [term, setTerm] = useState(school.currentSession)
  const [activeTab, setActiveTab] = useState<ReportTab>('institutional')

  const handleExportReport = (format: ExportFormat) => {
    let heading = 'Institutional Summary'
    let headers: string[] = []
    let rows: Array<Array<string | number>> = []

    if (activeTab === 'institutional') {
      heading = 'Institutional Metrics'
      headers = ['Metric', 'Value', 'Trend']
      rows = INSTITUTIONAL_METRICS.map((m) => [m.label, m.value, m.delta])
    } else if (activeTab === 'academic') {
      heading = 'Academic Subject Performance'
      headers = ['Subject', 'Average Score', 'Pass Rate', 'Distinctions (A)']
      rows = ACADEMIC_REPORT_ROWS.map((r) => [
        r.subject,
        `${r.avgScore}%`,
        `${r.passRate}%`,
        r.distinctions,
      ])
    } else if (activeTab === 'financial') {
      heading = 'Financial Summary'
      headers = ['Financial Line Item', `Amount (${term})`, 'Share']
      rows = FINANCIAL_REPORT_ROWS.map((r) => [r.category, formatCurrency(r.baseUsd), r.share])
    } else if (activeTab === 'attendance') {
      heading = 'Attendance Summary'
      headers = ['Grade Level', 'Present', 'Late', 'Absent', 'Parent Alerts Sent']
      rows = ATTENDANCE_REPORT_ROWS.map((r) => [r.group, r.present, r.late, r.absent, r.alerts])
    } else {
      heading = 'Staff & HR Summary'
      headers = ['Department', 'Staff Headcount', 'Avg Workload', 'Monthly Payroll', 'Avg Rating']
      rows = STAFF_REPORT_ROWS.map((r) => [
        r.department,
        r.headcount,
        r.avgLoad,
        formatCurrency(r.basePayrollUsd),
        r.rating,
      ])
    }

    const res = exportDocument(
      {
        filenameBase: `${school.id}-${activeTab}-report-${term.toLowerCase().replace(/\s+/g, '-')}`,
        title: `${school.schoolName} — ${heading}`,
        subtitle: `Period: ${term}`,
        sheetName: activeTab.toUpperCase(),
        sections: [{ heading, headers, rows }],
      },
      format
    )
    onNotice(`Exported ${activeTab} report (${term}) as ${res.formatLabel}.`)
  }

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Reports &amp; Analytics"
        breadcrumb={{ current: 'Reports & Analytics', onHome: onNavigateHome }}
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              aria-label="Select report period"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)]"
            >
              {sessionOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
              <option>Full Year 2025</option>
            </select>

            <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => {
                const canvas = document.createElement('canvas')
                canvas.width = 760
                canvas.height = 360
                const ctx = canvas.getContext('2d')
                if (ctx) {
                  ctx.fillStyle = '#FFFFFF'
                  ctx.fillRect(0, 0, 760, 360)
                  ctx.fillStyle = '#0F223A'
                  ctx.fillRect(0, 0, 760, 84)
                  ctx.fillStyle = '#FFFFFF'
                  ctx.font = 'bold 20px sans-serif'
                  ctx.fillText(`${school.schoolName} — ${activeTab.toUpperCase()} REPORT`, 28, 42)
                  ctx.font = '12px sans-serif'
                  ctx.fillStyle = '#CBD5E1'
                  ctx.fillText(`Period: ${term} · Official Summary Snapshot`, 28, 64)
                  ctx.fillStyle = '#0F172A'
                  ctx.font = 'bold 14px sans-serif'
                  INSTITUTIONAL_METRICS.forEach((m, idx) => {
                    const y = 130 + idx * 46
                    ctx.fillText(`${m.label}: ${m.value} (${m.delta})`, 28, y)
                  })
                  const a = document.createElement('a')
                  a.href = canvas.toDataURL('image/png')
                  a.download = `${school.id}-${activeTab}-report.png`
                  a.click()
                  onNotice(`Exported ${activeTab} report as PNG image.`)
                }
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Export Image (PNG)
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-9"
              onClick={() => handleExportReport('pdf')}
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </Button>
          </div>
        }
      />

      <KpiCardGrid ariaLabel="Institutional summary metrics">
        {[
          { ...INSTITUTIONAL_METRICS[0], icon: Users, tone: 'emerald' as const },
          { ...INSTITUTIONAL_METRICS[1], icon: GraduationCap, tone: 'blue' as const },
          { ...INSTITUTIONAL_METRICS[2], icon: CheckCircle2, tone: 'amber' as const },
          { ...INSTITUTIONAL_METRICS[3], icon: Award, tone: 'rose' as const },
        ].map((m) => (
          <KpiCard
            key={m.label}
            label={m.label}
            value={m.value}
            helper={m.delta}
            icon={m.icon}
            tone={m.tone}
          />
        ))}
      </KpiCardGrid>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ReportTab)}>
        <TabsList className="border-b-0 pb-0" aria-label="Report categories">
          <TabsTrigger value="institutional">Institutional</TabsTrigger>
          <TabsTrigger value="academic">Academic</TabsTrigger>
          <TabsTrigger value="financial">Financial</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="staff">Staff &amp; HR</TabsTrigger>
        </TabsList>

        <TabsContent value="institutional" className="mt-4">
          <SegmentedBreakdownCard
            title={`Department Enrollment Share (${term})`}
            items={[
              { name: 'Science Department', percent: 48, color: '#4C4AE6' },
              { name: 'Commerce Department', percent: 31, color: '#2DD4BF' },
              { name: 'Arts & Humanities', percent: 21, color: '#F59E0B' },
            ]}
          />
        </TabsContent>

        <TabsContent value="academic" className="mt-4">
          <SurfaceCard as="section">
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Average Score</th>
                    <th className="px-4 py-3 font-semibold">Pass Rate</th>
                    <th className="px-4 py-3 font-semibold">Distinctions (A)</th>
                  </tr>
                </thead>
                <tbody>
                  {ACADEMIC_REPORT_ROWS.map((r) => (
                    <tr
                      key={r.subject}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">{r.subject}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{r.avgScore}%</td>
                      <td className="px-4 py-3 font-semibold text-[#15803D]">{r.passRate}%</td>
                      <td className="px-4 py-3 font-medium text-[var(--color-accent)]">
                        {r.distinctions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="financial" className="mt-4">
          <SurfaceCard as="section">
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Financial Line Item</th>
                    <th className="px-4 py-3 font-semibold">Amount ({term})</th>
                    <th className="px-4 py-3 font-semibold">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {FINANCIAL_REPORT_ROWS.map((r) => (
                    <tr
                      key={r.category}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">{r.category}</td>
                      <td className="px-4 py-3 font-bold text-[var(--color-accent)]">
                        {formatCurrency(r.baseUsd)}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{r.share}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="attendance" className="mt-4">
          <SurfaceCard as="section">
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Grade Level</th>
                    <th className="px-4 py-3 font-semibold">Present</th>
                    <th className="px-4 py-3 font-semibold">Late</th>
                    <th className="px-4 py-3 font-semibold">Absent</th>
                    <th className="px-4 py-3 font-semibold">Parent Alerts Sent</th>
                  </tr>
                </thead>
                <tbody>
                  {ATTENDANCE_REPORT_ROWS.map((r) => (
                    <tr
                      key={r.group}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">{r.group}</td>
                      <td className="px-4 py-3 font-semibold text-[var(--color-accent)]">{r.present}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{r.late}</td>
                      <td className="px-4 py-3 text-[var(--color-danger)]">{r.absent}</td>
                      <td className="px-4 py-3 text-[var(--color-muted)]">{r.alerts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="staff" className="mt-4">
          <SurfaceCard as="section">
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Staff Headcount</th>
                    <th className="px-4 py-3 font-semibold">Avg Workload</th>
                    <th className="px-4 py-3 font-semibold">Monthly Payroll</th>
                    <th className="px-4 py-3 font-semibold">Avg Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {STAFF_REPORT_ROWS.map((r) => (
                    <tr
                      key={r.department}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">
                        {r.department}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{r.headcount}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{r.avgLoad}</td>
                      <td className="px-4 py-3 font-bold text-[var(--color-ink)]">
                        {formatCurrency(r.basePayrollUsd)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--color-accent)]">{r.rating}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </TabsContent>
      </Tabs>
    </div>
  )
}
