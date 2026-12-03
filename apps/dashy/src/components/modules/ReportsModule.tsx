import { useState } from 'react'
import { BarChart3, Download, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'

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

export function ReportsModule({ onNotice }: { onNotice: (message: string) => void }) {
  const { school, formatCurrency, sessionOptions } = useSchoolConfig()
  const [term, setTerm] = useState(school.currentSession)
  const [activeTab, setActiveTab] = useState<ReportTab>('institutional')

  const handleExportCsv = () => {
    let csv = ''
    if (activeTab === 'institutional') {
      csv = ['Metric,Value,Trend', ...INSTITUTIONAL_METRICS.map((m) => `"${m.label}","${m.value}","${m.delta}"`)].join('\n')
    } else if (activeTab === 'academic') {
      csv = ['Subject,Average Score,Pass Rate,Distinctions', ...ACADEMIC_REPORT_ROWS.map((r) => `"${r.subject}",${r.avgScore}%,${r.passRate}%,${r.distinctions}`)].join('\n')
    } else if (activeTab === 'financial') {
      csv = ['Category,Amount,Share', ...FINANCIAL_REPORT_ROWS.map((r) => `"${r.category}","${formatCurrency(r.baseUsd)}",${r.share}`)].join('\n')
    } else if (activeTab === 'attendance') {
      csv = ['Grade,Present,Late,Absent,Parent Alerts', ...ATTENDANCE_REPORT_ROWS.map((r) => `${r.group},${r.present},${r.late},${r.absent},${r.alerts}`)].join('\n')
    } else {
      csv = ['Department,Headcount,Avg Workload,Monthly Payroll,Rating', ...STAFF_REPORT_ROWS.map((r) => `"${r.department}",${r.headcount},"${r.avgLoad}","${formatCurrency(r.basePayrollUsd)}","${r.rating}"`)].join('\n')
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${school.id}-${activeTab}-report-${term.toLowerCase().replace(/\s+/g, '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
    onNotice(`Exported ${activeTab} report (${term}) as CSV.`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Academic, financial, attendance, staff, and institutional performance reports.
          </p>
        </div>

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
          <Button type="button" variant="primary" size="sm" className="h-9" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ReportTab)}>
          <TabsList>
            <TabsTrigger value="institutional">Institutional</TabsTrigger>
            <TabsTrigger value="academic">Academic</TabsTrigger>
            <TabsTrigger value="financial">Financial</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="staff">Staff & HR</TabsTrigger>
          </TabsList>

          <TabsContent value="institutional" className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {INSTITUTIONAL_METRICS.map((m) => (
                <div
                  key={m.label}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4"
                >
                  <p className="text-xs text-[var(--color-muted)]">{m.label}</p>
                  <p className="mt-1 text-xl font-bold text-[var(--color-ink)]">{m.value}</p>
                  <p className="mt-1 text-[11px] font-medium text-[var(--color-accent)]">{m.delta}</p>
                </div>
              ))}
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] p-4">
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold text-[var(--color-ink)]">
                <BarChart3 className="h-4 w-4 text-[var(--color-accent)]" />
                Department Enrollment Share ({term})
              </h2>
              <div className="space-y-3 text-xs">
                {[
                  { name: 'Science Department', pct: 48, color: '#4C4AE6' },
                  { name: 'Commerce Department', pct: 31, color: '#2DD4BF' },
                  { name: 'Arts & Humanities', pct: 21, color: '#F59E0B' },
                ].map((d) => (
                  <div key={d.name}>
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium text-[var(--color-body)]">{d.name}</span>
                      <span className="font-semibold text-[var(--color-ink)]">{d.pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${d.pct}%`, backgroundColor: d.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="academic">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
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
          </TabsContent>

          <TabsContent value="financial">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[500px] border-collapse text-left text-xs">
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
          </TabsContent>

          <TabsContent value="attendance">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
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
          </TabsContent>

          <TabsContent value="staff">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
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
          </TabsContent>
        </Tabs>
      </section>
    </div>
  )
}
