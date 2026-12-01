use crate::audit::{new_id, now_utc, record_audit_event};
use crate::error::{EmpError, EmpResult};
use crate::paths::SchoolDataPaths;
use rusqlite::{types::ValueRef, Connection};
use serde::Serialize;
use serde_json::{json, Map, Value};
use std::fs::{self, File};
use std::io::Write;
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::ZipWriter;

const EXPORT_TABLES: &[&str] = &[
    "institutions",
    "academic_years",
    "terms",
    "staff",
    "staff_attendance",
    "users",
    "roles",
    "user_roles",
    "admissions",
    "students",
    "guardians",
    "student_guardians",
    "student_history_events",
    "classes",
    "streams",
    "subjects",
    "subject_allocations",
    "student_enrolments",
    "student_attendance",
    "ec_pickup_logs",
    "ec_developmental_domains",
    "ec_milestone_observations",
    "ec_daily_care_logs",
    "ec_health_allergies",
    "ec_activity_plans",
    "grading_rule_packs",
    "grading_scales",
    "assessments",
    "assessment_results",
    "report_cards",
    "lesson_plans",
    "timetables",
    "secondary_subject_combinations",
    "student_subject_allocations",
    "national_exam_registrations",
    "national_exam_results",
    "faculties",
    "departments",
    "programmes",
    "courses",
    "course_prerequisites",
    "course_registrations",
    "academic_standings",
    "graduation_clearances",
    "transcripts",
    "fee_structures",
    "fee_adjustments",
    "invoices",
    "invoice_lines",
    "payments",
    "receipts",
    "void_events",
    "budgets",
    "expenses",
    "statement_reconciliations",
    "message_templates",
    "messages",
    "documents",
    "update_history",
    "cloud_sync_state",
    "cloud_sync_conflicts",
    "audit_events",
    "change_log",
];

#[derive(Debug, Clone, Serialize)]
pub struct FullExportResult {
    pub archive_path: String,
    pub size_bytes: i64,
    pub table_row_counts: Map<String, Value>,
    pub document_count: usize,
    pub exported_at: String,
}

fn value_ref_to_json(val: ValueRef<'_>) -> Value {
    match val {
        ValueRef::Null => Value::Null,
        ValueRef::Integer(i) => json!(i),
        ValueRef::Real(f) => json!(f),
        ValueRef::Text(t) => Value::String(String::from_utf8_lossy(t).into_owned()),
        ValueRef::Blob(b) => Value::String(hex::encode(b)),
    }
}

fn value_ref_to_csv_cell(val: ValueRef<'_>) -> String {
    match val {
        ValueRef::Null => String::new(),
        ValueRef::Integer(i) => i.to_string(),
        ValueRef::Real(f) => f.to_string(),
        ValueRef::Text(t) => String::from_utf8_lossy(t).into_owned(),
        ValueRef::Blob(b) => hex::encode(b),
    }
}

/// FR-102 (Business Rule 5): Full institutional data export in open formats (CSV + JSON + documents).
/// Intentionally performs ZERO licence, capacity, or cloud entitlement checks.
pub fn export_full_institution_archive(
    paths: &SchoolDataPaths,
    conn: &Connection,
    institution_id: &str,
    actor_user_id: Option<&str>,
    actor_username: &str,
    origin_installation_id: &str,
) -> EmpResult<FullExportResult> {
    paths.ensure_dirs()?;
    let exported_at = now_utc();
    let archive_name = format!(
        "emp_full_export_{}_{}.zip",
        chrono::Utc::now().format("%Y%m%d_%H%M%S"),
        new_id()
    );
    let final_zip = paths.exports_dir().join(archive_name);
    let tmp_zip = final_zip.with_extension("tmp.zip");

    let mut table_row_counts = Map::new();
    let mut json_tables = Map::new();
    let mut document_count = 0usize;

    {
        let file = File::create(&tmp_zip)?;
        let mut zip = ZipWriter::new(file);
        let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

        for table in EXPORT_TABLES {
            let query = format!("SELECT * FROM {table}");
            let mut stmt = conn.prepare(&query)?;
            let col_names: Vec<String> =
                stmt.column_names().iter().map(|s| (*s).to_string()).collect();
            let col_count = col_names.len();

            let mut csv_writer = csv::Writer::from_writer(Vec::new());
            csv_writer.write_record(&col_names)?;

            let mut rows_json = Vec::new();
            let mut rows = stmt.query([])?;
            while let Some(row) = rows.next()? {
                let mut csv_row = Vec::with_capacity(col_count);
                let mut obj = Map::new();
                for (idx, col_name) in col_names.iter().enumerate() {
                    let vref = row.get_ref(idx)?;
                    // Never export raw password hashes in open CSV/JSON dumps? Wait: keep portability clean by redacting password_hash
                    if *table == "users" && col_name == "password_hash" {
                        csv_row.push("[REDACTED_PASSWORD_HASH]".into());
                        obj.insert(col_name.clone(), Value::String("[REDACTED_PASSWORD_HASH]".into()));
                    } else {
                        csv_row.push(value_ref_to_csv_cell(vref));
                        obj.insert(col_name.clone(), value_ref_to_json(vref));
                    }
                }
                csv_writer.write_record(&csv_row)?;
                rows_json.push(Value::Object(obj));
            }

            let row_count = rows_json.len();
            table_row_counts.insert((*table).to_string(), json!(row_count));
            json_tables.insert((*table).to_string(), Value::Array(rows_json));

            let csv_bytes = csv_writer
                .into_inner()
                .map_err(|e| EmpError::Internal(e.to_string()))?;
            zip.start_file(format!("csv/{table}.csv"), opts)?;
            zip.write_all(&csv_bytes)?;
        }

        let manifest = json!({
            "format": "emp-open-export-v1",
            "schema_version": 1,
            "institution_id": institution_id,
            "exported_at": exported_at,
            "table_row_counts": table_row_counts,
            "tables": json_tables
        });
        let manifest_bytes = serde_json::to_vec_pretty(&manifest)?;
        zip.start_file("institution_export.json", opts)?;
        zip.write_all(&manifest_bytes)?;

        let docs_root = paths.documents_dir();
        if docs_root.exists() {
            document_count = add_docs_recursive(&docs_root, &docs_root, &mut zip, opts)?;
        }

        zip.finish()?;
    }

    if final_zip.exists() {
        fs::remove_file(&final_zip)?;
    }
    fs::rename(&tmp_zip, &final_zip)?;

    let size_bytes = fs::metadata(&final_zip)?.len() as i64;
    let archive_path = final_zip.to_string_lossy().to_string();

    let _ = record_audit_event(
        conn,
        institution_id,
        actor_user_id,
        actor_username,
        "export",
        "full_data_export",
        None,
        &json!({ "archive_path": archive_path, "size_bytes": size_bytes, "document_count": document_count }),
        origin_installation_id,
    );

    Ok(FullExportResult {
        archive_path,
        size_bytes,
        table_row_counts,
        document_count,
        exported_at,
    })
}

fn add_docs_recursive(
    base: &Path,
    dir: &Path,
    zip: &mut ZipWriter<File>,
    opts: SimpleFileOptions,
) -> EmpResult<usize> {
    let mut count = 0usize;
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_dir() {
            count += add_docs_recursive(base, &path, zip, opts)?;
        } else if path.is_file() {
            let rel = path
                .strip_prefix(base)
                .map_err(|e| EmpError::Internal(e.to_string()))?;
            let rel_unix = rel.to_string_lossy().replace('\\', "/");
            zip.start_file(format!("documents/{rel_unix}"), opts)?;
            zip.write_all(&fs::read(&path)?)?;
            count += 1;
        }
    }
    Ok(count)
}
