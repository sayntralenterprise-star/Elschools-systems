use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::AuthSession;
use crate::error::{EmpError, EmpResult};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct PayrollLineInput {
    pub staff_id: String,
    pub staff_no: String,
    pub staff_name: String,
    pub role_title: String,
    pub department: String,
    pub base_salary_minor: i64,
    pub allowances_minor: i64,
    pub bonus_minor: i64,
    pub unpaid_absence_days: i64,
    pub absence_deduction_minor: i64,
    pub paye_minor: i64,
    pub nssf_employee_minor: i64,
    pub nssf_employer_minor: i64,
    pub lst_minor: i64,
    pub loan_deduction_minor: i64,
    pub other_deductions_minor: i64,
    pub gross_pay_minor: i64,
    pub net_pay_minor: i64,
    pub adjustment_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PayrollRunView {
    pub id: String,
    pub period_month: String,
    pub status: String,
    pub payment_method: Option<String>,
    pub expense_id: Option<String>,
    pub approved_at: Option<String>,
    pub paid_at: Option<String>,
    pub closed_at: Option<String>,
    pub total_gross_minor: i64,
    pub total_deductions_minor: i64,
    pub total_net_minor: i64,
    pub line_count: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct PayrollLineView {
    pub id: String,
    pub payroll_run_id: String,
    pub staff_id: String,
    pub staff_no: String,
    pub staff_name: String,
    pub role_title: String,
    pub department: String,
    pub base_salary_minor: i64,
    pub allowances_minor: i64,
    pub bonus_minor: i64,
    pub unpaid_absence_days: i64,
    pub absence_deduction_minor: i64,
    pub paye_minor: i64,
    pub nssf_employee_minor: i64,
    pub nssf_employer_minor: i64,
    pub lst_minor: i64,
    pub loan_deduction_minor: i64,
    pub other_deductions_minor: i64,
    pub gross_pay_minor: i64,
    pub net_pay_minor: i64,
    pub adjustment_reason: Option<String>,
}

pub fn save_draft_payroll_run(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    period_month: &str,
    lines: &[PayrollLineInput],
) -> EmpResult<PayrollRunView> {
    let existing: Option<(String, String)> = conn
        .query_row(
            "SELECT id, status FROM payroll_runs WHERE institution_id = ?1 AND period_month = ?2 AND deleted_at IS NULL",
            params![session.institution_id, period_month],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;

    if let Some((_, ref st)) = existing {
        if st != "draft" {
            return Err(EmpError::validation(format!(
                "Payroll for {period_month} is already '{st}' and locked."
            )));
        }
    }

    let now = now_utc();
    let total_gross: i64 = lines.iter().map(|l| l.gross_pay_minor).sum();
    let total_net: i64 = lines.iter().map(|l| l.net_pay_minor).sum();
    let total_ded = (total_gross - total_net).max(0);

    let tx = conn.transaction()?;
    let run_id = if let Some((eid, _)) = existing {
        tx.execute(
            "UPDATE payroll_runs
             SET total_gross_minor = ?1, total_deductions_minor = ?2, total_net_minor = ?3,
                 updated_at = ?4, version = version + 1
             WHERE id = ?5",
            params![total_gross, total_ded, total_net, now, eid],
        )?;
        tx.execute(
            "DELETE FROM payroll_lines WHERE payroll_run_id = ?1",
            params![eid],
        )?;
        eid
    } else {
        let nid = new_id();
        tx.execute(
            "INSERT INTO payroll_runs (
                id, institution_id, period_month, status, total_gross_minor,
                total_deductions_minor, total_net_minor, created_at, updated_at, version, origin_installation_id
             ) VALUES (?1, ?2, ?3, 'draft', ?4, ?5, ?6, ?7, ?7, 1, ?8)",
            params![
                nid,
                session.institution_id,
                period_month,
                total_gross,
                total_ded,
                total_net,
                now,
                origin_installation_id
            ],
        )?;
        nid
    };

    for l in lines {
        let lid = new_id();
        tx.execute(
            "INSERT INTO payroll_lines (
                id, institution_id, payroll_run_id, staff_id, staff_no, staff_name, role_title, department,
                base_salary_minor, allowances_minor, bonus_minor, unpaid_absence_days, absence_deduction_minor,
                paye_minor, nssf_employee_minor, nssf_employer_minor, lst_minor, loan_deduction_minor,
                other_deductions_minor, gross_pay_minor, net_pay_minor, adjustment_reason,
                created_at, updated_at, version, origin_installation_id
             ) VALUES (
                ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8,
                ?9, ?10, ?11, ?12, ?13,
                ?14, ?15, ?16, ?17, ?18,
                ?19, ?20, ?21, ?22,
                ?23, ?23, 1, ?24
             )",
            params![
                lid,
                session.institution_id,
                run_id,
                l.staff_id,
                l.staff_no,
                l.staff_name,
                l.role_title,
                l.department,
                l.base_salary_minor,
                l.allowances_minor,
                l.bonus_minor,
                l.unpaid_absence_days,
                l.absence_deduction_minor,
                l.paye_minor,
                l.nssf_employee_minor,
                l.nssf_employer_minor,
                l.lst_minor,
                l.loan_deduction_minor,
                l.other_deductions_minor,
                l.gross_pay_minor,
                l.net_pay_minor,
                l.adjustment_reason,
                now,
                origin_installation_id
            ],
        )?;
    }

    record_audit_event(
        &tx,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "payroll_save_draft",
        "payroll_run",
        Some(&run_id),
        &json!({ "period_month": period_month, "staff_count": lines.len(), "total_net": total_net }),
        origin_installation_id,
    )?;

    tx.commit()?;
    get_payroll_run_by_id(conn, &run_id)
}

pub fn approve_payroll_run(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    run_id: &str,
) -> EmpResult<PayrollRunView> {
    let status: String = conn
        .query_row(
            "SELECT status FROM payroll_runs WHERE id = ?1 AND institution_id = ?2 AND deleted_at IS NULL",
            params![run_id, session.institution_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::validation("Payroll run not found."))?;
    if status != "draft" {
        return Err(EmpError::validation("Only draft payroll runs can be approved."));
    }
    let now = now_utc();
    conn.execute(
        "UPDATE payroll_runs
         SET status = 'approved', approved_by_user_id = ?1, approved_at = ?2, updated_at = ?2, version = version + 1
         WHERE id = ?3",
        params![session.user_id, now, run_id],
    )?;
    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "payroll_approve",
        "payroll_run",
        Some(run_id),
        &json!({ "approved_by": session.username }),
        origin_installation_id,
    )?;
    get_payroll_run_by_id(conn, run_id)
}

pub fn mark_payroll_paid(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    run_id: &str,
    payment_method: &str,
) -> EmpResult<PayrollRunView> {
    let (status, period_month, total_net, total_gross): (String, String, i64, i64) = conn
        .query_row(
            "SELECT status, period_month, total_net_minor, total_gross_minor
             FROM payroll_runs WHERE id = ?1 AND institution_id = ?2 AND deleted_at IS NULL",
            params![run_id, session.institution_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
        )
        .map_err(|_| EmpError::validation("Payroll run not found."))?;
    if status != "approved" {
        return Err(EmpError::validation("Payroll run must be approved before marking as paid."));
    }
    let now = now_utc();
    let expense_id = new_id();
    let paid_date = &now[..10];
    let tx = conn.transaction()?;

    tx.execute(
        "INSERT INTO expenses (
            id, institution_id, category, description, amount_minor, expense_date,
            payment_method, recorded_by_user_id, created_at, updated_at, version, origin_installation_id
         ) VALUES (?1, ?2, 'Staff Payroll', ?3, ?4, ?5, ?6, ?7, ?8, ?8, 1, ?9)",
        params![
            expense_id,
            session.institution_id,
            format!("Staff Payroll Disbursement ({period_month}) · Gross {total_gross} / Net {total_net}"),
            total_net,
            paid_date,
            payment_method,
            session.user_id,
            now,
            origin_installation_id
        ],
    )?;

    tx.execute(
        "UPDATE payroll_runs
         SET status = 'paid', payment_method = ?1, expense_id = ?2, paid_at = ?3, updated_at = ?3, version = version + 1
         WHERE id = ?4",
        params![payment_method, expense_id, now, run_id],
    )?;

    record_audit_event(
        &tx,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "payroll_mark_paid",
        "payroll_run",
        Some(run_id),
        &json!({ "period_month": period_month, "payment_method": payment_method, "expense_id": expense_id, "total_net": total_net }),
        origin_installation_id,
    )?;

    tx.commit()?;
    get_payroll_run_by_id(conn, run_id)
}

pub fn close_payroll_run(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    run_id: &str,
) -> EmpResult<PayrollRunView> {
    let status: String = conn
        .query_row(
            "SELECT status FROM payroll_runs WHERE id = ?1 AND institution_id = ?2 AND deleted_at IS NULL",
            params![run_id, session.institution_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::validation("Payroll run not found."))?;
    if status != "paid" {
        return Err(EmpError::validation("Payroll run must be paid before closing the period."));
    }
    let now = now_utc();
    conn.execute(
        "UPDATE payroll_runs
         SET status = 'closed', closed_at = ?1, updated_at = ?1, version = version + 1
         WHERE id = ?2",
        params![now, run_id],
    )?;
    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "payroll_close",
        "payroll_run",
        Some(run_id),
        &json!({ "closed_by": session.username }),
        origin_installation_id,
    )?;
    get_payroll_run_by_id(conn, run_id)
}

pub fn list_payroll_runs(conn: &Connection, institution_id: &str) -> EmpResult<Vec<PayrollRunView>> {
    let mut stmt = conn.prepare(
        "SELECT r.id, r.period_month, r.status, r.payment_method, r.expense_id,
                r.approved_at, r.paid_at, r.closed_at,
                r.total_gross_minor, r.total_deductions_minor, r.total_net_minor,
                (SELECT COUNT(*) FROM payroll_lines l WHERE l.payroll_run_id = r.id AND l.deleted_at IS NULL)
         FROM payroll_runs r
         WHERE r.institution_id = ?1 AND r.deleted_at IS NULL
         ORDER BY r.period_month DESC",
    )?;
    let rows = stmt.query_map(params![institution_id], |r| {
        Ok(PayrollRunView {
            id: r.get(0)?,
            period_month: r.get(1)?,
            status: r.get(2)?,
            payment_method: r.get(3)?,
            expense_id: r.get(4)?,
            approved_at: r.get(5)?,
            paid_at: r.get(6)?,
            closed_at: r.get(7)?,
            total_gross_minor: r.get(8)?,
            total_deductions_minor: r.get(9)?,
            total_net_minor: r.get(10)?,
            line_count: r.get(11)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn list_payroll_lines(conn: &Connection, run_id: &str) -> EmpResult<Vec<PayrollLineView>> {
    let mut stmt = conn.prepare(
        "SELECT id, payroll_run_id, staff_id, staff_no, staff_name, role_title, department,
                base_salary_minor, allowances_minor, bonus_minor, unpaid_absence_days, absence_deduction_minor,
                paye_minor, nssf_employee_minor, nssf_employer_minor, lst_minor, loan_deduction_minor,
                other_deductions_minor, gross_pay_minor, net_pay_minor, adjustment_reason
         FROM payroll_lines
         WHERE payroll_run_id = ?1 AND deleted_at IS NULL
         ORDER BY staff_name ASC",
    )?;
    let rows = stmt.query_map(params![run_id], |r| {
        Ok(PayrollLineView {
            id: r.get(0)?,
            payroll_run_id: r.get(1)?,
            staff_id: r.get(2)?,
            staff_no: r.get(3)?,
            staff_name: r.get(4)?,
            role_title: r.get(5)?,
            department: r.get(6)?,
            base_salary_minor: r.get(7)?,
            allowances_minor: r.get(8)?,
            bonus_minor: r.get(9)?,
            unpaid_absence_days: r.get(10)?,
            absence_deduction_minor: r.get(11)?,
            paye_minor: r.get(12)?,
            nssf_employee_minor: r.get(13)?,
            nssf_employer_minor: r.get(14)?,
            lst_minor: r.get(15)?,
            loan_deduction_minor: r.get(16)?,
            other_deductions_minor: r.get(17)?,
            gross_pay_minor: r.get(18)?,
            net_pay_minor: r.get(19)?,
            adjustment_reason: r.get(20)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

fn get_payroll_run_by_id(conn: &Connection, run_id: &str) -> EmpResult<PayrollRunView> {
    conn.query_row(
        "SELECT r.id, r.period_month, r.status, r.payment_method, r.expense_id,
                r.approved_at, r.paid_at, r.closed_at,
                r.total_gross_minor, r.total_deductions_minor, r.total_net_minor,
                (SELECT COUNT(*) FROM payroll_lines l WHERE l.payroll_run_id = r.id AND l.deleted_at IS NULL)
         FROM payroll_runs r WHERE r.id = ?1",
        params![run_id],
        |r| {
            Ok(PayrollRunView {
                id: r.get(0)?,
                period_month: r.get(1)?,
                status: r.get(2)?,
                payment_method: r.get(3)?,
                expense_id: r.get(4)?,
                approved_at: r.get(5)?,
                paid_at: r.get(6)?,
                closed_at: r.get(7)?,
                total_gross_minor: r.get(8)?,
                total_deductions_minor: r.get(9)?,
                total_net_minor: r.get(10)?,
                line_count: r.get(11)?,
            })
        },
    )
    .map_err(Into::into)
}
