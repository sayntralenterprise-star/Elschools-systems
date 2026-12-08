import { useState, type FormEvent } from 'react'
import {
  Banknote,
  Check,
  Clock,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  UsersRound,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DataTable,
  DataTableEmpty,
  DataTableHead,
  DataTableRow,
  DataTableShell,
  DataTableTh,
} from '@/components/ui/data-table'
import {
  SlideOver,
  SlideOverContent,
  SlideOverDescription,
  SlideOverHeader,
  SlideOverTitle,
} from '@/components/ui/slide-over'
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { TableRowActions, type RowActionItem } from '@/components/ui/row-actions'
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
  onUpdateStaff?: (id: string, updater: (prev: StaffMember) => StaffMember) => void
  onDeleteStaff?: (id: string) => void
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function StaffHrModule({
  staff,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
  onNavigateHome,
  onNotice,
}: StaffHrModuleProps) {
  const { school, formatCurrency } = useSchoolConfig()
  const { confirm, confirmDialogProps } = useConfirmDialog()
  const [leaves, setLeaves] = useState<LeaveRequest[]>(INITIAL_LEAVE_REQUESTS)

  // Staff Create / Edit Dialog state
  const [staffDialogOpen, setStaffDialogOpen] = useState(false)
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null)
  const [staffName, setStaffName] = useState('')
  const [employeeNo, setEmployeeNo] = useState('')
  const [role, setRole] = useState('Senior Teacher')
  const [department, setDepartment] = useState(school.erpTaxonomy.departments[0] ?? 'Science')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('+1 (555) 401-2290')
  const [status, setStatus] = useState<StaffMember['status']>('Active')
  const [weeklyPeriods, setWeeklyPeriods] = useState(16)
  const [maxPeriods, setMaxPeriods] = useState(24)
  const [baseSalary, setBaseSalary] = useState(3400)
  const [allowances, setAllowances] = useState(250)
  const [performanceRating, setPerformanceRating] = useState('Meets Expectations')

  // Leave Request Create Dialog state
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false)
  const [leaveStaffName, setLeaveStaffName] = useState(staff[0]?.name ?? '')
  const [leaveType, setLeaveType] = useState<LeaveRequest['type']>('Annual Leave')
  const [leaveDates, setLeaveDates] = useState('May 12 - May 16, 2025')

  const openCreateStaff = () => {
    const nextNum = 34 + staff.length
    setEditingStaffId(null)
    setStaffName('')
    setEmployeeNo(`EMP-0${nextNum}`)
    setRole('Teacher')
    setDepartment(school.erpTaxonomy.departments[0] ?? 'Science')
    setEmail(`staff${nextNum}@${school.id}.edu`)
    setPhone('+1 (555) 401-2290')
    setStatus('Active')
    setWeeklyPeriods(16)
    setMaxPeriods(24)
    setBaseSalary(3200)
    setAllowances(200)
    setPerformanceRating('Onboarding')
    setStaffDialogOpen(true)
  }

  const openEditStaff = (member: StaffMember) => {
    setEditingStaffId(member.id)
    setStaffName(member.name)
    setEmployeeNo(member.employeeNo)
    setRole(member.role)
    setDepartment(member.department)
    setEmail(member.email)
    setPhone(member.phone)
    setStatus(member.status)
    setWeeklyPeriods(member.weeklyPeriods)
    setMaxPeriods(member.maxPeriods)
    setBaseSalary(member.baseSalary)
    setAllowances(member.allowances)
    setPerformanceRating(member.performanceRating)
    setStaffDialogOpen(true)
  }

  const handleSaveStaff = (e: FormEvent) => {
    e.preventDefault()
    if (!staffName.trim()) return

    const nextPayload: Omit<StaffMember, 'id'> = {
      employeeNo: employeeNo.trim() || `EMP-0${34 + staff.length}`,
      name: staffName.trim(),
      role: role.trim() || 'Teacher',
      department: department.trim() || 'General',
      email: email.trim() || `${staffName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@${school.id}.edu`,
      phone: phone.trim() || '+1 (555) 401-2290',
      status,
      weeklyPeriods: Math.max(0, Number(weeklyPeriods) || 0),
      maxPeriods: Math.max(1, Number(maxPeriods) || 24),
      baseSalary: Math.max(0, Number(baseSalary) || 0),
      allowances: Math.max(0, Number(allowances) || 0),
      performanceRating: performanceRating.trim() || 'Meets Expectations',
    }

    if (editingStaffId) {
      onUpdateStaff?.(editingStaffId, (prev) => ({ ...prev, ...nextPayload }))
      onNotice(`Updated staff record for ${nextPayload.name}.`)
    } else {
      const id = `STF-${Date.now().toString().slice(-4)}-${staff.length + 1}`
      onAddStaff({ id, ...nextPayload })
      onNotice(`Added ${nextPayload.name} (${nextPayload.employeeNo}) to Staff directory.`)
    }
    setStaffDialogOpen(false)
  }

  const handleCreateLeave = (e: FormEvent) => {
    e.preventDefault()
    const targetName = leaveStaffName.trim() || staff[0]?.name
    if (!targetName || !leaveDates.trim()) return
    const matched = staff.find((s) => s.name === targetName)
    const nextLeave: LeaveRequest = {
      id: `LV-${Date.now().toString().slice(-4)}-${leaves.length + 1}`,
      staffName: targetName,
      department: matched?.department ?? (school.erpTaxonomy.departments[0] ?? 'General'),
      type: leaveType,
      dates: leaveDates.trim(),
      status: 'Pending',
    }
    setLeaves((prev) => [nextLeave, ...prev])
    setLeaveDialogOpen(false)
    onNotice(`Logged ${leaveType} request for ${targetName}.`)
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
            onClick={openCreateStaff}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Staff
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
                  <DataTableTh align="right">Actions</DataTableTh>
                </DataTableHead>
                <tbody>
                  {staff.map((m) => {
                    const rowActions: RowActionItem[] = [
                      {
                        id: 'edit',
                        label: 'Edit Staff',
                        icon: Pencil,
                        tone: 'primary',
                        onClick: () => openEditStaff(m),
                      },
                      {
                        id: 'toggle-status',
                        label: m.status === 'Active' ? 'Set On Leave' : 'Mark Active',
                        icon: Check,
                        inMenu: true,
                        onClick: () => {
                          const nextStatus: StaffMember['status'] =
                            m.status === 'Active' ? 'On Leave' : 'Active'
                          onUpdateStaff?.(m.id, (prev) => ({ ...prev, status: nextStatus }))
                          onNotice(`${m.name} marked ${nextStatus}.`)
                        },
                      },
                      ...(onDeleteStaff
                        ? [
                            {
                              id: 'delete',
                              label: 'Delete Staff',
                              icon: Trash2,
                              tone: 'danger' as const,
                              inMenu: true,
                              dividerBefore: true,
                              onClick: () => {
                                confirm({
                                  title: 'Remove Staff Member?',
                                  description: `Are you sure you want to remove ${m.name} (${m.employeeNo}) from the staff directory?`,
                                  confirmLabel: 'Yes, Remove',
                                  onConfirm: () => {
                                    onDeleteStaff(m.id)
                                    onNotice(`Removed ${m.name} (${m.employeeNo}) from staff directory.`)
                                  },
                                })
                              },
                            },
                          ]
                        : []),
                    ]

                    return (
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
                        <td className="px-3 py-3 text-right">
                          <TableRowActions menuLabel={`Actions for ${m.name}`} actions={rowActions} />
                        </td>
                      </DataTableRow>
                    )
                  })}
                  {staff.length === 0 && (
                    <DataTableEmpty
                      colSpan={6}
                      icon={UsersRound}
                      message="No staff records yet."
                      description="Add teachers and administrative staff to manage workload, leave, and payroll."
                      action={
                        <Button type="button" size="sm" variant="primary" onClick={openCreateStaff}>
                          <Plus className="h-3.5 w-3.5" />
                          Add Staff
                        </Button>
                      }
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="leave" className="mt-4">
          <SurfaceCard as="section" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-muted)]">
                {leaves.length} leave request{leaves.length === 1 ? '' : 's'}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setLeaveStaffName(staff[0]?.name ?? '')
                  setLeaveType('Annual Leave')
                  setLeaveDates('May 12 - May 16, 2025')
                  setLeaveDialogOpen(true)
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                New Leave Request
              </Button>
            </div>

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
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete leave request for ${lv.staffName}`}
                      className="h-8 w-8 p-0 text-[var(--color-muted)] hover:text-[var(--color-danger)]"
                      onClick={() => {
                        confirm({
                          title: 'Delete Leave Request?',
                          description: `Remove ${lv.type} request for ${lv.staffName} (${lv.dates})?`,
                          confirmLabel: 'Yes, Delete',
                          onConfirm: () => {
                            setLeaves((prev) => prev.filter((x) => x.id !== lv.id))
                            onNotice(`Removed leave request for ${lv.staffName}.`)
                          },
                        })
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              {leaves.length === 0 && (
                <EmptyState
                  compact
                  bordered
                  icon={Clock}
                  title="No leave requests recorded"
                  description="Staff leave requests and approvals will appear here."
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setLeaveDialogOpen(true)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Log Leave Request
                    </Button>
                  }
                />
              )}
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
                  <DataTableTh align="right">Actions</DataTableTh>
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
                      <td className="px-3 py-3 text-right">
                        <TableRowActions
                          menuLabel={`Payroll actions for ${m.name}`}
                          actions={[
                            {
                              id: 'edit-pay',
                              label: 'Edit Compensation',
                              icon: Pencil,
                              tone: 'secondary',
                              onClick: () => openEditStaff(m),
                            },
                          ]}
                        />
                      </td>
                    </DataTableRow>
                  ))}
                  {staff.length === 0 && (
                    <DataTableEmpty
                      colSpan={5}
                      icon={Banknote}
                      message="No payroll records available."
                      description="Add staff members in the Staff & Workload tab to manage compensation."
                    />
                  )}
                </tbody>
              </DataTable>
            </DataTableShell>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Create / Edit Staff Slide-Over */}
      <SlideOver open={staffDialogOpen} onOpenChange={setStaffDialogOpen}>
        <SlideOverContent size="lg">
          <SlideOverHeader>
            <SlideOverTitle>{editingStaffId ? 'Edit Staff Member' : 'Add Staff Member'}</SlideOverTitle>
            <SlideOverDescription>
              Maintain instructor profile, workload quota, and compensation details.
            </SlideOverDescription>
          </SlideOverHeader>
          <form onSubmit={handleSaveStaff} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Full Name *</label>
                <input
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Dr. Alan Grant"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Employee No</label>
                <input
                  value={employeeNo}
                  onChange={(e) => setEmployeeNo(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Role</label>
                <input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Department</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {Array.from(new Set([...school.erpTaxonomy.departments, department])).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as StaffMember['status'])}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Onboarding">Onboarding</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Weekly Periods</label>
                <input
                  type="number"
                  min={0}
                  value={weeklyPeriods}
                  onChange={(e) => setWeeklyPeriods(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Max Periods</label>
                <input
                  type="number"
                  min={1}
                  value={maxPeriods}
                  onChange={(e) => setMaxPeriods(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Base Salary</label>
                <input
                  type="number"
                  min={0}
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Allowances</label>
                <input
                  type="number"
                  min={0}
                  value={allowances}
                  onChange={(e) => setAllowances(Number(e.target.value))}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Performance Rating</label>
              <input
                value={performanceRating}
                onChange={(e) => setPerformanceRating(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setStaffDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                {editingStaffId ? 'Save Changes' : 'Create Staff'}
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      {/* New Leave Request Slide-Over */}
      <SlideOver open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>New Leave Request</SlideOverTitle>
            <SlideOverDescription>Submit a staff leave application for review.</SlideOverDescription>
          </SlideOverHeader>
          <form onSubmit={handleCreateLeave} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Staff Member</label>
              {staff.length > 0 ? (
                <select
                  value={leaveStaffName}
                  onChange={(e) => setLeaveStaffName(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {staff.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name} ({m.department})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={leaveStaffName}
                  onChange={(e) => setLeaveStaffName(e.target.value)}
                  placeholder="Staff member name"
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                />
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveRequest['type'])}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                <option value="Annual Leave">Annual Leave</option>
                <option value="Sick Leave">Sick Leave</option>
                <option value="Study Leave">Study Leave</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Dates</label>
              <input
                required
                value={leaveDates}
                onChange={(e) => setLeaveDates(e.target.value)}
                placeholder="e.g. May 12 - May 16, 2025"
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setLeaveDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Submit Request
              </Button>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  )
}
