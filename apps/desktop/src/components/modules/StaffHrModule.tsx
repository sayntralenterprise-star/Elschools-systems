import { useState } from 'react'
import { Banknote, Check, Clock, Plus, UserCheck, UsersRound, X } from 'lucide-react'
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
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_LEAVE_REQUESTS,
  type LeaveRequest,
  type StaffMember,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface StaffHrModuleProps {
  staff: StaffMember[]
  onAddStaff: (member: StaffMember) => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function StaffHrModule({ staff, onAddStaff, onNavigateHome, onNotice }: StaffHrModuleProps) {
  const { school, formatCurrency } = useSchoolConfig()
  const [leaves, setLeaves] = useState<LeaveRequest[]>(INITIAL_LEAVE_REQUESTS)

  const handleQuickOnboard = () => {
    const nextNum = 34 + staff.length
    onAddStaff({
      id: `STF-${staff.length + 1}`,
      employeeNo: `EMP-0${nextNum}`,
      name: `New Instructor #${staff.length + 1}`,
      role: 'Assistant Lecturer',
      department: 'Science',
      email: `staff${nextNum}@${school.id}.edu`,
      phone: '+1 (555) 401-2290',
      status: 'Onboarding',
      weeklyPeriods: 12,
      maxPeriods: 24,
      baseSalary: 3200,
      allowances: 200,
      performanceRating: 'Onboarding',
    })
    onNotice(`Added EMP-0${nextNum} to Onboarding pipeline.`)
  }

  const activeCount = staff.filter((m) => m.status === 'Active').length
  const onLeaveCount = staff.filter((m) => m.status === 'On Leave').length
  const monthlyPayroll = staff.reduce((sum, m) => sum + m.baseSalary + m.allowances, 0)

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Staff & Human Resource Management"
        count={staff.length}
        breadcrumb={{ current: 'Staff & HR', onHome: onNavigateHome }}
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="h-9 rounded-[var(--radius-md)] px-4"
            onClick={handleQuickOnboard}
          >
            <Plus className="h-3.5 w-3.5" />
            Onboard Staff
          </Button>
        }
      />

      <KpiCardGrid ariaLabel="Staff metrics">
        <KpiCard label="Total Staff" value={staff.length} icon={UsersRound} tone="blue" />
        <KpiCard label="Active" value={activeCount} icon={UserCheck} tone="emerald" />
        <KpiCard label="On Leave" value={onLeaveCount} icon={Clock} tone="amber" />
        <KpiCard label="Monthly Payroll" value={formatCurrency(monthlyPayroll)} icon={Banknote} tone="rose" />
      </KpiCardGrid>

      <Tabs defaultValue="directory">
        <TabsList className="border-b-0 pb-0" aria-label="Staff and HR sections">
          <TabsTrigger value="directory">Staff &amp; Workload</TabsTrigger>
          <TabsTrigger value="leave">Leave &amp; Attendance</TabsTrigger>
          <TabsTrigger value="payroll">Payroll &amp; Allowances</TabsTrigger>
        </TabsList>

        <TabsContent value="directory" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Staff Member</DataTableTh>
                  <DataTableTh>Department</DataTableTh>
                  <DataTableTh>Workload</DataTableTh>
                  <DataTableTh>Performance</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                </DataTableHead>
                <tbody>
                  {staff.map((m) => (
                    <DataTableRow key={m.id}>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-[var(--color-ink)]">{m.name}</p>
                        <p className="text-[11px] text-[var(--color-muted)]">
                          <span className="font-mono font-medium text-[var(--color-accent)]">
                            {m.employeeNo}
                          </span>{' '}
                          · {m.role}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-[var(--color-body)]">{m.department}</td>
                      <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                        {m.weeklyPeriods} / {m.maxPeriods} periods
                      </td>
                      <td className="px-3 py-3 font-medium text-[var(--color-ink)]">
                        {m.performanceRating}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            m.status === 'Active' && 'bg-[#DCFCE7] text-[#15803D]',
                            m.status === 'On Leave' && 'bg-[#FEF3C7] text-[#B45309]',
                            m.status === 'Onboarding' && 'bg-[#DBEAFE] text-[#1D4ED8]'
                          )}
                        >
                          {m.status}
                        </span>
                      </td>
                    </DataTableRow>
                  ))}
                  {staff.length === 0 && (
                    <DataTableEmpty colSpan={5} message="No staff records yet." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="leave" className="mt-4">
          <SurfaceCard as="section">
            <div className="space-y-3">
              {leaves.map((lv) => (
                <div
                  key={lv.id}
                  className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-xs font-bold text-[var(--color-ink)]">
                      {lv.staffName} · {lv.type}
                    </p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      {lv.department} · {lv.dates}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {lv.status === 'Pending' ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setLeaves((prev) =>
                              prev.map((x) => (x.id === lv.id ? { ...x, status: 'Approved' } : x))
                            )
                            onNotice(`Approved leave for ${lv.staffName}.`)
                          }}
                        >
                          <Check className="h-3.5 w-3.5 text-[var(--color-success)]" />
                          Approve
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setLeaves((prev) =>
                              prev.map((x) => (x.id === lv.id ? { ...x, status: 'Declined' } : x))
                            )
                            onNotice(`Declined leave for ${lv.staffName}.`)
                          }}
                        >
                          <X className="h-3.5 w-3.5 text-[var(--color-danger)]" />
                          Decline
                        </Button>
                      </>
                    ) : (
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                          lv.status === 'Approved'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        )}
                      >
                        {lv.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="payroll" className="mt-4">
          <SurfaceCard as="section">
            <DataTableShell>
              <DataTable>
                <DataTableHead>
                  <DataTableTh>Staff</DataTableTh>
                  <DataTableTh>Base Salary</DataTableTh>
                  <DataTableTh>Allowances</DataTableTh>
                  <DataTableTh align="right">Gross Pay</DataTableTh>
                </DataTableHead>
                <tbody>
                  {staff.map((m) => (
                    <DataTableRow key={m.id}>
                      <td className="px-3 py-3 font-semibold text-[var(--color-ink)]">{m.name}</td>
                      <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                        {formatCurrency(m.baseSalary)}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[var(--color-body)]">
                        {formatCurrency(m.allowances)}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums text-[var(--color-accent)]">
                        {formatCurrency(m.baseSalary + m.allowances)}
                      </td>
                    </DataTableRow>
                  ))}
                  {staff.length === 0 && (
                    <DataTableEmpty colSpan={4} message="No payroll records available." />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>
      </Tabs>
    </div>
  )
}
