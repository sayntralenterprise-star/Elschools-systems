use crate::audit::{new_id, now_utc, record_audit_event};
use crate::auth::AuthSession;
use crate::changelog::record_change_log;
use crate::error::{EmpError, EmpResult};
use crate::people::index_search_entry;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Serialize)]
pub struct FeeStructureView {
    pub id: String,
    pub edition: String,
    pub item_name: String,
    pub amount_minor: i64,
    pub currency_code: String,
    pub is_mandatory: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateInvoiceLineInput {
    pub fee_structure_id: Option<String>,
    pub description: String,
    pub quantity: i64,
    pub unit_amount_minor: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateInvoiceInput {
    pub student_id: String,
    pub guardian_id: Option<String>,
    pub due_date: Option<String>,
    pub lines: Vec<CreateInvoiceLineInput>,
}

#[derive(Debug, Clone, Serialize)]
pub struct InvoiceView {
    pub id: String,
    pub invoice_no: String,
    pub student_id: String,
    pub student_name: String,
    pub issue_date: String,
    pub due_date: Option<String>,
    pub total_minor: i64,
    pub paid_minor: i64,
    pub balance_minor: i64,
    pub currency_code: String,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RecordPaymentInput {
    pub invoice_id: String,
    pub amount_minor: i64,
    pub payment_method: String,
    pub external_reference: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReceiptView {
    pub receipt_id: String,
    pub receipt_no: String,
    pub payment_id: String,
    pub invoice_id: String,
    pub amount_minor: i64,
    pub currency_code: String,
    pub payment_method: String,
    pub external_reference: Option<String>,
    pub issued_at: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct FinanceSummaryView {
    pub currency_code: String,
    pub total_billed_minor: i64,
    pub total_collected_minor: i64,
    pub total_outstanding_minor: i64,
    pub total_expenses_minor: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct StudentFeeStatement {
    pub student_id: String,
    pub student_name: String,
    pub currency_code: String,
    pub total_billed_minor: i64,
    pub total_adjustments_minor: i64,
    pub total_paid_minor: i64,
    pub outstanding_minor: i64,
    pub invoices: Vec<InvoiceView>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RecordExpenseInput {
    pub category: String,
    pub payee: String,
    pub description: String,
    pub amount_minor: i64,
    pub payment_method: String,
    pub expense_date: String,
    pub is_petty_cash: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct ExpenseView {
    pub id: String,
    pub category: String,
    pub payee: String,
    pub description: String,
    pub amount_minor: i64,
    pub currency_code: String,
    pub expense_date: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReconciliationRowView {
    pub id: String,
    pub external_tx_id: String,
    pub tx_amount_minor: i64,
    pub tx_date: String,
    pub match_status: String,
    pub matched_payment_id: Option<String>,
}

fn institution_currency(conn: &Connection, institution_id: &str) -> String {
    conn.query_row(
        "SELECT currency_code FROM institutions WHERE id = ?1",
        params![institution_id],
        |r| r.get(0),
    )
    .unwrap_or_else(|_| "UGX".into())
}

pub fn create_fee_structure(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    edition: &str,
    item_name: &str,
    amount_minor: i64,
    is_mandatory: bool,
) -> EmpResult<FeeStructureView> {
    if item_name.trim().is_empty() || amount_minor < 0 {
        return Err(EmpError::validation("Fee item name and non-negative amount required."));
    }
    let year_id: String = conn.query_row(
        "SELECT id FROM academic_years WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
        params![session.institution_id],
        |r| r.get(0),
    )?;
    let term_id: Option<String> = conn
        .query_row(
            "SELECT id FROM terms WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
            params![session.institution_id],
            |r| r.get(0),
        )
        .ok();
    let currency = institution_currency(conn, &session.institution_id);
    let id = new_id();
    let now = now_utc();

    conn.execute(
        "INSERT INTO fee_structures (
            id, institution_id, academic_year_id, term_id, edition, item_name,
            amount_minor, currency_code, is_mandatory,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, 1, ?11)",
        params![
            id,
            session.institution_id,
            year_id,
            term_id,
            edition,
            item_name.trim(),
            amount_minor,
            currency,
            i64::from(is_mandatory),
            now,
            origin_installation_id
        ],
    )?;

    Ok(FeeStructureView {
        id,
        edition: edition.to_string(),
        item_name: item_name.trim().to_string(),
        amount_minor,
        currency_code: currency,
        is_mandatory,
    })
}

pub fn list_fee_structures(conn: &Connection) -> EmpResult<Vec<FeeStructureView>> {
    let mut stmt = conn.prepare(
        "SELECT id, edition, item_name, amount_minor, currency_code, is_mandatory
         FROM fee_structures WHERE deleted_at IS NULL ORDER BY edition ASC, item_name ASC",
    )?;
    let rows = stmt
        .query_map([], |r| {
            Ok(FeeStructureView {
                id: r.get(0)?,
                edition: r.get(1)?,
                item_name: r.get(2)?,
                amount_minor: r.get(3)?,
                currency_code: r.get(4)?,
                is_mandatory: r.get::<_, i64>(5)? == 1,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn create_invoice(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &CreateInvoiceInput,
) -> EmpResult<InvoiceView> {
    if input.lines.is_empty() {
        return Err(EmpError::validation("Invoice must contain at least one fee line."));
    }
    let year_id: String = conn.query_row(
        "SELECT id FROM academic_years WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
        params![session.institution_id],
        |r| r.get(0),
    )?;
    let term_id: Option<String> = conn
        .query_row(
            "SELECT id FROM terms WHERE institution_id = ?1 AND is_active = 1 AND deleted_at IS NULL LIMIT 1",
            params![session.institution_id],
            |r| r.get(0),
        )
        .ok();
    let student_name: String = conn
        .query_row(
            "SELECT first_name || ' ' || last_name FROM students WHERE id = ?1 AND deleted_at IS NULL",
            params![input.student_id],
            |r| r.get(0),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Student not found.".into(),
        })?;

    let currency = institution_currency(conn, &session.institution_id);
    let seq: i64 = conn.query_row(
        "SELECT COUNT(*) FROM invoices WHERE institution_id = ?1",
        params![session.institution_id],
        |r| r.get(0),
    )?;
    let invoice_no = format!("INV-{}-{:05}", chrono::Utc::now().format("%Y"), seq + 1);
    let issue_date = chrono::Utc::now().format("%Y-%m-%d").to_string();
    let now = now_utc();
    let inv_id = new_id();

    let mut total_minor = 0i64;
    for l in &input.lines {
        if l.quantity <= 0 || l.unit_amount_minor < 0 {
            return Err(EmpError::validation("Invalid invoice line quantity or amount."));
        }
        total_minor += l.quantity * l.unit_amount_minor;
    }

    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO invoices (
            id, institution_id, invoice_no, student_id, guardian_id, academic_year_id, term_id,
            issue_date, due_date, total_minor, paid_minor, currency_code, status,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 0, ?11, 'issued', ?12, ?12, 1, ?13)",
        params![
            inv_id,
            session.institution_id,
            invoice_no,
            input.student_id,
            input.guardian_id,
            year_id,
            term_id,
            issue_date,
            input.due_date,
            total_minor,
            currency,
            now,
            origin_installation_id
        ],
    )?;

    for l in &input.lines {
        tx.execute(
            "INSERT INTO invoice_lines (
                id, institution_id, invoice_id, fee_structure_id, description,
                quantity, unit_amount_minor, line_total_minor,
                created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, 1, ?10)",
            params![
                new_id(),
                session.institution_id,
                inv_id,
                l.fee_structure_id,
                l.description.trim(),
                l.quantity,
                l.unit_amount_minor,
                l.quantity * l.unit_amount_minor,
                now,
                origin_installation_id
            ],
        )?;
    }

    let summary = json!({ "invoice_no": invoice_no, "total_minor": total_minor, "currency_code": currency });
    record_audit_event(
        &tx,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "invoice",
        Some(&inv_id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        &tx,
        &session.institution_id,
        "invoices",
        &inv_id,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(&session.user_id),
    )?;
    tx.commit()?;

    Ok(InvoiceView {
        id: inv_id,
        invoice_no,
        student_id: input.student_id.clone(),
        student_name,
        issue_date,
        due_date: input.due_date.clone(),
        total_minor,
        paid_minor: 0,
        balance_minor: total_minor,
        currency_code: currency,
        status: "issued".into(),
    })
}

pub fn list_invoices(conn: &Connection) -> EmpResult<Vec<InvoiceView>> {
    let mut stmt = conn.prepare(
        "SELECT i.id, i.invoice_no, i.student_id, (s.first_name || ' ' || s.last_name),
                i.issue_date, i.due_date, i.total_minor, i.paid_minor, i.currency_code, i.status
         FROM invoices i
         INNER JOIN students s ON s.id = i.student_id
         WHERE i.deleted_at IS NULL
         ORDER BY i.created_at DESC
         LIMIT 300",
    )?;
    let rows = stmt
        .query_map([], |r| {
            let total: i64 = r.get(6)?;
            let paid: i64 = r.get(7)?;
            Ok(InvoiceView {
                id: r.get(0)?,
                invoice_no: r.get(1)?,
                student_id: r.get(2)?,
                student_name: r.get(3)?,
                issue_date: r.get(4)?,
                due_date: r.get(5)?,
                total_minor: total,
                paid_minor: paid,
                balance_minor: (total - paid).max(0),
                currency_code: r.get(8)?,
                status: r.get(9)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn record_payment(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &RecordPaymentInput,
) -> EmpResult<ReceiptView> {
    if input.amount_minor <= 0 {
        return Err(EmpError::validation("Payment amount must be greater than zero."));
    }
    let (student_id, total_minor, paid_minor, currency_code, inv_status): (
        String,
        i64,
        i64,
        String,
        String,
    ) = conn
        .query_row(
            "SELECT student_id, total_minor, paid_minor, currency_code, status
             FROM invoices WHERE id = ?1 AND deleted_at IS NULL",
            params![input.invoice_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
        )
        .map_err(|_| EmpError::NotFound {
            message: "Invoice not found.".into(),
        })?;

    if inv_status == "voided" {
        return Err(EmpError::Forbidden {
            message: "Cannot record payment against a voided invoice.".into(),
            user_action: "Issue a new invoice first.".into(),
        });
    }

    let now = now_utc();
    let payment_id = new_id();
    let receipt_id = new_id();
    let rec_seq: i64 = conn.query_row(
        "SELECT COUNT(*) FROM receipts WHERE institution_id = ?1",
        params![session.institution_id],
        |r| r.get(0),
    )?;
    let receipt_no = format!("REC-{}-{:05}", chrono::Utc::now().format("%Y"), rec_seq + 1);

    let new_paid = paid_minor + input.amount_minor;
    let new_status = if new_paid >= total_minor {
        "paid"
    } else {
        "partially_paid"
    };

    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO payments (
            id, institution_id, invoice_id, student_id, amount_minor, currency_code,
            payment_method, external_reference, paid_at, recorded_by_user_id, status,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'posted', ?9, ?9, 1, ?11)",
        params![
            payment_id,
            session.institution_id,
            input.invoice_id,
            student_id,
            input.amount_minor,
            currency_code,
            input.payment_method,
            input.external_reference,
            now,
            session.user_id,
            origin_installation_id
        ],
    )?;

    tx.execute(
        "INSERT INTO receipts (
            id, institution_id, receipt_no, payment_id, issued_at, issued_by_user_id, status,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'valid', ?5, ?5, 1, ?7)",
        params![
            receipt_id,
            session.institution_id,
            receipt_no,
            payment_id,
            now,
            session.user_id,
            origin_installation_id
        ],
    )?;

    tx.execute(
        "UPDATE invoices SET paid_minor = ?1, status = ?2, updated_at = ?3, version = version + 1 WHERE id = ?4",
        params![new_paid, new_status, now, input.invoice_id],
    )?;

    index_search_entry(
        &tx,
        "receipt",
        &receipt_id,
        &receipt_no,
        &format!(
            "{} {} ({})",
            currency_code, input.amount_minor, input.payment_method
        ),
    )?;

    let summary = json!({
        "receipt_no": receipt_no,
        "invoice_id": input.invoice_id,
        "amount_minor": input.amount_minor,
        "method": input.payment_method
    });
    record_audit_event(
        &tx,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "create",
        "payment",
        Some(&payment_id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        &tx,
        &session.institution_id,
        "payments",
        &payment_id,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(&session.user_id),
    )?;
    tx.commit()?;

    Ok(ReceiptView {
        receipt_id,
        receipt_no,
        payment_id,
        invoice_id: input.invoice_id.clone(),
        amount_minor: input.amount_minor,
        currency_code,
        payment_method: input.payment_method.clone(),
        external_reference: input.external_reference.clone(),
        issued_at: now,
    })
}

/// FR-085: Financial records are never silently edited or deleted.
/// Voids an invoice, payment (and its receipt), or expense with a documented reason.
pub fn void_financial_record(
    conn: &mut Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    target_type: &str,
    target_id: &str,
    reason: &str,
) -> EmpResult<()> {
    let clean_reason = reason.trim();
    if clean_reason.is_empty() {
        return Err(EmpError::validation(
            "A documented reason is required to void any financial record.",
        ));
    }

    let now = now_utc();
    let tx = conn.transaction()?;

    match target_type {
        "invoice" => {
            let paid: i64 = tx
                .query_row(
                    "SELECT paid_minor FROM invoices WHERE id = ?1 AND status != 'voided'",
                    params![target_id],
                    |r| r.get(0),
                )
                .map_err(|_| EmpError::NotFound {
                    message: "Active invoice not found.".into(),
                })?;
            if paid > 0 {
                return Err(EmpError::Conflict {
                    message: "Void posted payments on this invoice before voiding the invoice.".into(),
                    user_action: "Void each associated payment first.".into(),
                });
            }
            tx.execute(
                "UPDATE invoices SET status = 'voided', updated_at = ?1, version = version + 1 WHERE id = ?2",
                params![now, target_id],
            )?;
        }
        "payment" => {
            let (invoice_id, amount_minor): (String, i64) = tx
                .query_row(
                    "SELECT invoice_id, amount_minor FROM payments WHERE id = ?1 AND status = 'posted'",
                    params![target_id],
                    |r| Ok((r.get(0)?, r.get(1)?)),
                )
                .map_err(|_| EmpError::NotFound {
                    message: "Posted payment not found.".into(),
                })?;

            tx.execute(
                "UPDATE payments SET status = 'voided', updated_at = ?1, version = version + 1 WHERE id = ?2",
                params![now, target_id],
            )?;
            tx.execute(
                "UPDATE receipts SET status = 'voided', updated_at = ?1, version = version + 1 WHERE payment_id = ?2",
                params![now, target_id],
            )?;

            let (total_minor, old_paid): (i64, i64) = tx.query_row(
                "SELECT total_minor, paid_minor FROM invoices WHERE id = ?1",
                params![invoice_id],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )?;
            let new_paid = (old_paid - amount_minor).max(0);
            let next_status = if new_paid == 0 {
                "issued"
            } else if new_paid < total_minor {
                "partially_paid"
            } else {
                "paid"
            };
            tx.execute(
                "UPDATE invoices SET paid_minor = ?1, status = ?2, updated_at = ?3, version = version + 1 WHERE id = ?4",
                params![new_paid, next_status, now, invoice_id],
            )?;
        }
        "expense" => {
            let updated = tx.execute(
                "UPDATE expenses SET status = 'voided', updated_at = ?1, version = version + 1 WHERE id = ?2 AND status = 'posted'",
                params![now, target_id],
            )?;
            if updated == 0 {
                return Err(EmpError::NotFound {
                    message: "Posted expense not found.".into(),
                });
            }
        }
        other => {
            return Err(EmpError::validation(format!(
                "Unsupported financial void target: {other}"
            )))
        }
    }

    let void_id = new_id();
    tx.execute(
        "INSERT INTO void_events (
            id, institution_id, target_type, target_id, reason, voided_by_user_id, voided_at,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?7, 1, ?8)",
        params![
            void_id,
            session.institution_id,
            target_type,
            target_id,
            clean_reason,
            session.user_id,
            now,
            origin_installation_id
        ],
    )?;

    let summary = json!({ "target_type": target_type, "target_id": target_id, "reason": clean_reason });
    record_audit_event(
        &tx,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "void",
        target_type,
        Some(target_id),
        &summary,
        origin_installation_id,
    )?;
    record_change_log(
        &tx,
        &session.institution_id,
        "void_events",
        &void_id,
        "INSERT",
        1,
        &summary,
        origin_installation_id,
        Some(&session.user_id),
    )?;
    tx.commit()?;
    Ok(())
}

pub fn get_finance_summary(conn: &Connection, institution_id: &str) -> EmpResult<FinanceSummaryView> {
    let currency = institution_currency(conn, institution_id);
    let (total_billed_minor, total_collected_minor): (i64, i64) = conn.query_row(
        "SELECT COALESCE(SUM(total_minor), 0), COALESCE(SUM(paid_minor), 0)
         FROM invoices WHERE status != 'voided' AND deleted_at IS NULL",
        [],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    let total_expenses_minor: i64 = conn.query_row(
        "SELECT COALESCE(SUM(amount_minor), 0) FROM expenses WHERE status = 'posted' AND deleted_at IS NULL",
        [],
        |r| r.get(0),
    )?;
    Ok(FinanceSummaryView {
        currency_code: currency,
        total_billed_minor,
        total_collected_minor,
        total_outstanding_minor: (total_billed_minor - total_collected_minor).max(0),
        total_expenses_minor,
    })
}

pub fn get_student_fee_statement(
    conn: &Connection,
    institution_id: &str,
    student_id: &str,
) -> EmpResult<StudentFeeStatement> {
    let student_name: String = conn.query_row(
        "SELECT first_name || ' ' || last_name FROM students WHERE id = ?1",
        params![student_id],
        |r| r.get(0),
    )?;
    let currency = institution_currency(conn, institution_id);

    let mut stmt = conn.prepare(
        "SELECT id, invoice_no, student_id, ?1, issue_date, due_date, total_minor, paid_minor, currency_code, status
         FROM invoices
         WHERE student_id = ?2 AND deleted_at IS NULL
         ORDER BY created_at DESC",
    )?;
    let invoices = stmt
        .query_map(params![student_name, student_id], |r| {
            let total: i64 = r.get(6)?;
            let paid: i64 = r.get(7)?;
            Ok(InvoiceView {
                id: r.get(0)?,
                invoice_no: r.get(1)?,
                student_id: r.get(2)?,
                student_name: r.get(3)?,
                issue_date: r.get(4)?,
                due_date: r.get(5)?,
                total_minor: total,
                paid_minor: paid,
                balance_minor: (total - paid).max(0),
                currency_code: r.get(8)?,
                status: r.get(9)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let total_billed_minor: i64 = invoices
        .iter()
        .filter(|i| i.status != "voided")
        .map(|i| i.total_minor)
        .sum();
    let total_paid_minor: i64 = invoices
        .iter()
        .filter(|i| i.status != "voided")
        .map(|i| i.paid_minor)
        .sum();
    let total_adjustments_minor: i64 = conn.query_row(
        "SELECT COALESCE(SUM(amount_minor), 0) FROM fee_adjustments WHERE student_id = ?1 AND deleted_at IS NULL",
        params![student_id],
        |r| r.get(0),
    )?;

    Ok(StudentFeeStatement {
        student_id: student_id.to_string(),
        student_name,
        currency_code: currency,
        total_billed_minor,
        total_adjustments_minor,
        total_paid_minor,
        outstanding_minor: (total_billed_minor - total_adjustments_minor - total_paid_minor).max(0),
        invoices,
    })
}

pub fn record_expense(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &RecordExpenseInput,
) -> EmpResult<ExpenseView> {
    if input.amount_minor <= 0 || input.payee.trim().is_empty() {
        return Err(EmpError::validation("Payee and positive expense amount are required."));
    }
    let currency = institution_currency(conn, &session.institution_id);
    let id = new_id();
    let now = now_utc();
    conn.execute(
        "INSERT INTO expenses (
            id, institution_id, category, payee, description, amount_minor, currency_code,
            payment_method, expense_date, is_petty_cash, status, recorded_by_user_id,
            created_at, updated_at, version, origin_installation_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'posted', ?11, ?12, ?12, 1, ?13)",
        params![
            id,
            session.institution_id,
            input.category.trim(),
            input.payee.trim(),
            input.description.trim(),
            input.amount_minor,
            currency,
            input.payment_method,
            input.expense_date,
            i64::from(input.is_petty_cash),
            session.user_id,
            now,
            origin_installation_id
        ],
    )?;
    Ok(ExpenseView {
        id,
        category: input.category.trim().to_string(),
        payee: input.payee.trim().to_string(),
        description: input.description.trim().to_string(),
        amount_minor: input.amount_minor,
        currency_code: currency,
        expense_date: input.expense_date.clone(),
        status: "posted".into(),
    })
}

pub fn list_expenses(conn: &Connection) -> EmpResult<Vec<ExpenseView>> {
    let mut stmt = conn.prepare(
        "SELECT id, category, payee, description, amount_minor, currency_code, expense_date, status
         FROM expenses WHERE deleted_at IS NULL ORDER BY expense_date DESC, created_at DESC LIMIT 200",
    )?;
    let rows = stmt
        .query_map([], |r| {
            Ok(ExpenseView {
                id: r.get(0)?,
                category: r.get(1)?,
                payee: r.get(2)?,
                description: r.get(3)?,
                amount_minor: r.get(4)?,
                currency_code: r.get(5)?,
                expense_date: r.get(6)?,
                status: r.get(7)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

/// FR-084: Reconciles Mobile Money / bank statement CSV (`external_tx_id,amount_minor,tx_date`)
/// against recorded `payments.external_reference` and `amount_minor`.
pub fn reconcile_statement_csv(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    source_type: &str,
    provider_name: &str,
    csv_text: &str,
) -> EmpResult<Vec<ReconciliationRowView>> {
    let currency = institution_currency(conn, &session.institution_id);
    let mut reader = csv::ReaderBuilder::new()
        .trim(csv::Trim::All)
        .from_reader(csv_text.as_bytes());
    let now = now_utc();
    let period = chrono::Utc::now().format("%Y-%m").to_string();
    let mut results = Vec::new();

    for rec in reader.records() {
        let r = rec?;
        let tx_id = r.get(0).unwrap_or("").trim().to_string();
        let amount_minor: i64 = r
            .get(1)
            .unwrap_or("0")
            .trim()
            .parse()
            .map_err(|_| EmpError::validation(format!("Invalid amount in statement row for {tx_id}")))?;
        let tx_date = r.get(2).unwrap_or("").trim().to_string();
        if tx_id.is_empty() {
            continue;
        }

        let matched_payment_id: Option<String> = conn
            .query_row(
                "SELECT id FROM payments
                 WHERE external_reference = ?1 AND amount_minor = ?2 AND status = 'posted' AND deleted_at IS NULL
                 LIMIT 1",
                params![tx_id, amount_minor],
                |row| row.get(0),
            )
            .optional()?;

        let match_status = if matched_payment_id.is_some() {
            "matched"
        } else {
            "unmatched"
        };
        let id = new_id();
        conn.execute(
            "INSERT INTO statement_reconciliations (
                id, institution_id, source_type, provider_name, statement_period,
                external_tx_id, tx_amount_minor, currency_code, tx_date, match_status,
                matched_payment_id, created_at, updated_at, version, origin_installation_id
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12, 1, ?13)",
            params![
                id,
                session.institution_id,
                source_type,
                provider_name,
                period,
                tx_id,
                amount_minor,
                currency,
                tx_date,
                match_status,
                matched_payment_id,
                now,
                origin_installation_id
            ],
        )?;

        results.push(ReconciliationRowView {
            id,
            external_tx_id: tx_id,
            tx_amount_minor: amount_minor,
            tx_date,
            match_status: match_status.to_string(),
            matched_payment_id,
        });
    }

    Ok(results)
}
