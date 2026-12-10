-- Payroll periods, runs, and line items
CREATE TABLE IF NOT EXISTS payroll_runs (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    period_month TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('draft', 'approved', 'paid', 'closed')),
    payment_method TEXT,
    expense_id TEXT,
    approved_by_user_id TEXT,
    approved_at TEXT,
    paid_at TEXT,
    closed_at TEXT,
    total_gross_minor INTEGER NOT NULL DEFAULT 0,
    total_deductions_minor INTEGER NOT NULL DEFAULT 0,
    total_net_minor INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payroll_runs_period
    ON payroll_runs(institution_id, period_month) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS payroll_lines (
    id TEXT PRIMARY KEY NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(id),
    payroll_run_id TEXT NOT NULL REFERENCES payroll_runs(id),
    staff_id TEXT NOT NULL,
    staff_no TEXT NOT NULL,
    staff_name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    department TEXT NOT NULL,
    base_salary_minor INTEGER NOT NULL DEFAULT 0,
    allowances_minor INTEGER NOT NULL DEFAULT 0,
    bonus_minor INTEGER NOT NULL DEFAULT 0,
    unpaid_absence_days INTEGER NOT NULL DEFAULT 0,
    absence_deduction_minor INTEGER NOT NULL DEFAULT 0,
    paye_minor INTEGER NOT NULL DEFAULT 0,
    nssf_employee_minor INTEGER NOT NULL DEFAULT 0,
    nssf_employer_minor INTEGER NOT NULL DEFAULT 0,
    lst_minor INTEGER NOT NULL DEFAULT 0,
    loan_deduction_minor INTEGER NOT NULL DEFAULT 0,
    other_deductions_minor INTEGER NOT NULL DEFAULT 0,
    gross_pay_minor INTEGER NOT NULL DEFAULT 0,
    net_pay_minor INTEGER NOT NULL DEFAULT 0,
    adjustment_reason TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    origin_installation_id TEXT NOT NULL
);
