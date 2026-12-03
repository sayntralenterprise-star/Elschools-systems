import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
  onNotice: (message: string) => void
}

export function StaffHrModule({ staff, onAddStaff, onNotice }: StaffHrModuleProps) {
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

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Staff & Human Resource Management
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Employee profiles, onboarding, department roles, teaching workload, leave approvals, payroll, and performance.
          </p>
        </div>

        <Button type="button" variant="primary" size="sm" className="h-9" onClick={handleQuickOnboard}>
          <Plus className="h-3.5 w-3.5" />
          Onboard Staff
        </Button>
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs defaultValue="directory">
          <TabsList>
            <TabsTrigger value="directory">Staff & Workload</TabsTrigger>
            <TabsTrigger value="leave">Leave & Attendance</TabsTrigger>
            <TabsTrigger value="payroll">Payroll & Allowances</TabsTrigger>
          </TabsList>

          <TabsContent value="directory">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Emp No</th>
                    <th className="px-4 py-3 font-semibold">Name & Role</th>
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Workload</th>
                    <th className="px-4 py-3 font-semibold">Performance</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((m) => (
                    <tr
                      key={m.id}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--color-accent)]">
                        {m.employeeNo}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[var(--color-ink)]">{m.name}</p>
                        <p className="text-[11px] text-[var(--color-muted)]">{m.role}</p>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">{m.department}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">
                        {m.weeklyPeriods} / {m.maxPeriods} periods
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--color-ink)]">
                        {m.performanceRating}
                      </td>
                      <td className="px-4 py-3">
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="leave">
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
          </TabsContent>

          <TabsContent value="payroll">
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="px-4 py-3 font-semibold">Staff</th>
                    <th className="px-4 py-3 font-semibold">Base Salary</th>
                    <th className="px-4 py-3 font-semibold">Allowances</th>
                    <th className="px-4 py-3 font-semibold">Gross Pay</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((m) => (
                    <tr
                      key={m.id}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <td className="px-4 py-3 font-semibold text-[var(--color-ink)]">{m.name}</td>
                      <td className="px-4 py-3 text-[var(--color-body)]">
                        {formatCurrency(m.baseSalary)}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-body)]">
                        {formatCurrency(m.allowances)}
                      </td>
                      <td className="px-4 py-3 font-bold text-[var(--color-accent)]">
                        {formatCurrency(m.baseSalary + m.allowances)}
                      </td>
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
