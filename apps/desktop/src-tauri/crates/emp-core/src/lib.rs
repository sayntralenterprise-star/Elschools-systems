pub mod academics;
pub mod ai;
pub mod attendance;
pub mod audit;
pub mod auth;
pub mod backup;
pub mod changelog;
pub mod cloud;
pub mod communication;
pub mod db;
pub mod early_childhood;
pub mod entitlements;
pub mod error;
pub mod export;
pub mod finance;
pub mod grading;
pub mod institution;
pub mod licensing;
pub mod paths;
pub mod payroll;
pub mod people;
pub mod rbac;
pub mod state;
pub mod updates;

use crate::db::migrations::{run_migrations, CORE_MIGRATIONS};
use crate::db::{check_integrity, open_connection, IntegrityReport};
use crate::paths::SchoolDataPaths;
use crate::state::{load_or_create_installation_id, AppState};
use std::sync::Mutex;

pub fn initialize_app_state(paths: SchoolDataPaths) -> AppState {
    if let Err(e) = paths.ensure_dirs() {
        return AppState {
            paths,
            installation_id: "uninitialized".into(),
            integrity_report: Mutex::new(IntegrityReport {
                ok: false,
                details: vec![format!("Failed to initialize SchoolData directories: {e}")],
            }),
            session: Mutex::new(None),
        };
    }

    let installation_id =
        load_or_create_installation_id(&paths).unwrap_or_else(|_| "unknown".into());
    let db_path = paths.db_file();

    let integrity_report = match run_migrations(&paths, &db_path, CORE_MIGRATIONS) {
        Ok(_) => match open_connection(&db_path).and_then(|conn| check_integrity(&conn)) {
            Ok(rep) => rep,
            Err(e) => IntegrityReport {
                ok: false,
                details: vec![format!("Integrity check failed: {e}")],
            },
        },
        Err(e) => IntegrityReport {
            ok: false,
            details: vec![format!("Database migration error: {e}")],
        },
    };

    AppState {
        paths,
        installation_id,
        integrity_report: Mutex::new(integrity_report),
        session: Mutex::new(None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::academics::{
        add_course_prerequisite, amend_locked_result, check_graduation_clearance,
        compute_academic_standing, create_assessment, create_class, create_course,
        create_department, create_faculty, create_programme, create_subject,
        generate_report_card, lock_assessment_results, record_course_grade, register_student_course,
        save_assessment_results, CreateAssessmentInput, CreateProgrammeInput, ResultEntryInput,
    };
    use crate::attendance::{
        attendance_summary, ec_record_pickup, mark_student_attendance_batch, AttendanceMarkItem,
        EcPickupInput, MarkAttendanceBatchInput,
    };
    use crate::auth::{create_user, login, reset_user_password, CreateUserInput};
    use crate::backup::{
        create_verified_backup, export_external_bundle, restore_from_backup_file,
    };
    use crate::communication::{create_message, create_template};
    use crate::db::migrations::Migration;
    use crate::db::{get_foreign_keys_enabled, get_journal_mode};
    use crate::early_childhood::{
        add_health_allergy, list_developmental_domains, record_daily_care_log,
        record_milestone_observation, AddAllergyInput, RecordCareLogInput, RecordMilestoneInput,
    };
    use crate::entitlements::{
        assert_can_create_student, evaluate_capacity_status, evaluate_entitlements, has_edition,
        has_module, CapacityStatus,
    };
    use crate::error::EmpError;
    use crate::export::export_full_institution_archive;
    use crate::finance::{
        create_invoice, get_finance_summary, get_student_fee_statement, reconcile_statement_csv,
        record_payment, void_financial_record, CreateInvoiceInput, CreateInvoiceLineInput,
        RecordPaymentInput,
    };
    use crate::grading::{
        evaluate_higher_ed_gpa, evaluate_ug_ple, evaluate_ug_uace, evaluate_ug_uce_cbc,
        evaluate_ug_uce_legacy, list_rule_packs,
    };
    use crate::institution::{complete_setup, get_institution, SetupWizardInput};
    use crate::licensing::{
        canonical_certificate_json, compare_fingerprints, generate_offline_request,
        import_offline_response, verify_signed_envelope, LicenceCertificate, SignedLicenceEnvelope,
        DEV_KEY_ID,
    };
    use crate::people::{
        commit_students_csv, create_admission, create_and_link_guardian, create_student,
        enrol_admission, global_search, preview_students_csv, record_student_transition,
        CreateAdmissionInput, CreateAndLinkGuardianInput, CreateStudentInput,
        StudentTransitionInput,
    };
    use crate::rbac::require_permission;
    use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
    use ed25519_dalek::{Signer, SigningKey};
    use std::collections::BTreeMap;
    use tempfile::TempDir;

    fn sample_setup_input() -> SetupWizardInput {
        SetupWizardInput {
            institution_name: "Greenhill Primary & Secondary School".into(),
            registration_number: Some("MOES/UG/2026/001".into()),
            country_code: "UG".into(),
            edition_scope: "institution_suite".into(),
            currency_code: "UGX".into(),
            timezone: "Africa/Kampala".into(),
            phone: Some("+256700000001".into()),
            email: Some("admin@greenhill.ug".into()),
            physical_address: Some("Kampala, Uganda".into()),
            academic_year_name: "2026".into(),
            academic_year_start: "2026-02-02".into(),
            academic_year_end: "2026-12-04".into(),
            term_name: "Term 1".into(),
            term_start: "2026-02-02".into(),
            term_end: "2026-05-01".into(),
            admin_full_name: "Sarah Namukasa".into(),
            admin_username: "director".into(),
            admin_password: "StrongPassword!2026".into(),
        }
    }

    fn dev_signing_key() -> SigningKey {
        let seed_bytes = B64
            .decode("JZLmZ2kws8b+90eTTw0wP6dOrFdHQXc+gzzlw5mhRdo=")
            .unwrap();
        let arr: [u8; 32] = seed_bytes.try_into().unwrap();
        SigningKey::from_bytes(&arr)
    }

    fn sign_test_certificate(cert: &LicenceCertificate) -> SignedLicenceEnvelope {
        let sk = dev_signing_key();
        let canonical = canonical_certificate_json(cert).unwrap();
        let sig = sk.sign(canonical.as_bytes());
        SignedLicenceEnvelope {
            certificate: cert.clone(),
            signature: B64.encode(sig.to_bytes()),
        }
    }

    #[test]
    fn test_wal_fk_integrity_and_immutable_triggers() {
        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths);
        let integrity = state.integrity_report.lock().unwrap().clone();
        assert!(integrity.ok, "Integrity check should pass");

        let mut conn = state.open_db().unwrap();
        assert_eq!(get_journal_mode(&conn).unwrap().to_lowercase(), "wal");
        assert!(get_foreign_keys_enabled(&conn).unwrap());

        let (inst, _session) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();
        assert_eq!(inst.currency_code, "UGX");

        let upd_audit = conn.execute("UPDATE audit_events SET actor_username = 'tampered'", []);
        assert!(upd_audit.is_err(), "audit_events UPDATE must abort");
        let del_audit = conn.execute("DELETE FROM audit_events", []);
        assert!(del_audit.is_err(), "audit_events DELETE must abort");

        let del_cl = conn.execute("DELETE FROM change_log", []);
        assert!(del_cl.is_err(), "change_log DELETE must abort");
        let mut_cl = conn.execute("UPDATE change_log SET payload_json = '{}'", []);
        assert!(mut_cl.is_err(), "change_log payload UPDATE must abort");
        let ack_cl = conn.execute("UPDATE change_log SET sync_status = 'acked'", []);
        assert!(ack_cl.is_ok(), "change_log sync_status update must succeed");
    }

    #[test]
    fn test_pre_migration_backup_and_automatic_rollback_on_failure() {
        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        paths.ensure_dirs().unwrap();
        let db_path = paths.db_file();

        // First apply V0001 only, populate data, then upgrade to V0002 cleanly
        let applied_v1 = run_migrations(&paths, &db_path, &[CORE_MIGRATIONS[0]]).unwrap();
        assert_eq!(applied_v1, 1);
        {
            let conn = open_connection(&db_path).unwrap();
            drop(conn);
        }
        let applied_rest = run_migrations(&paths, &db_path, CORE_MIGRATIONS).unwrap();
        assert_eq!(applied_rest, CORE_MIGRATIONS.len() - 1);
        {
            let mut conn = open_connection(&db_path).unwrap();
            complete_setup(&mut conn, "inst-01", &sample_setup_input()).unwrap();
        }

        let mut bad_migrations = CORE_MIGRATIONS.to_vec();
        bad_migrations.push(Migration {
            version: 999,
            name: "broken_migration",
            sql: "CREATE TABLE partial_table (id TEXT PRIMARY KEY); INVALID SQL STATEMENT HERE;",
        });

        let err = run_migrations(&paths, &db_path, &bad_migrations).unwrap_err();
        match err {
            EmpError::MigrationRolledBack { .. } => {}
            other => panic!("Expected MigrationRolledBack, got {other:?}"),
        }

        let pre_dir = paths.backup_tier_dir("pre_migration").unwrap();
        let pre_files: Vec<_> = std::fs::read_dir(pre_dir).unwrap().collect();
        assert!(!pre_files.is_empty(), "pre_migration backup must exist");

        let conn = open_connection(&db_path).unwrap();
        assert!(check_integrity(&conn).unwrap().ok);
        let inst = get_institution(&conn).unwrap().unwrap();
        assert_eq!(inst.name, "Greenhill Primary & Secondary School");
        let partial_exists: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE name = 'partial_table'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(partial_exists, 0);
    }

    #[test]
    fn test_auth_argon2id_lockout_rbac_and_password_reset() {
        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths);
        let mut conn = state.open_db().unwrap();
        let (inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let teacher = create_user(
            &conn,
            &inst.id,
            &owner.user_id,
            &owner.username,
            &state.installation_id,
            &CreateUserInput {
                username: "teacher1".into(),
                full_name: "John Okello".into(),
                email: None,
                phone: None,
                password: "TeachPass!2026".into(),
                role_code: "teacher_lecturer".into(),
            },
        )
        .unwrap();

        assert!(require_permission(&conn, &teacher.id, "attendance.write").is_ok());
        assert!(require_permission(&conn, &teacher.id, "users.manage").is_err());
        assert!(require_permission(&conn, &teacher.id, "finance.void").is_err());

        for _ in 0..5 {
            assert!(login(&conn, "teacher1", "wrong-password", &state.installation_id).is_err());
        }
        let locked_err =
            login(&conn, "teacher1", "TeachPass!2026", &state.installation_id).unwrap_err();
        assert!(locked_err.to_string().contains("locked"));

        reset_user_password(
            &conn,
            &inst.id,
            &owner.user_id,
            &owner.username,
            &state.installation_id,
            &teacher.id,
            "ResetPass!2026",
        )
        .unwrap();
        let session = login(&conn, "teacher1", "ResetPass!2026", &state.installation_id).unwrap();
        assert!(session.must_change_password);
    }

    #[test]
    fn test_online_backup_external_bundle_restore_and_ungated_full_export() {
        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let doc_path = paths.safe_document_path("receipts", "rec-001.txt").unwrap();
        std::fs::write(&doc_path, b"UGX 500,000 receipt").unwrap();

        assert!(paths.safe_document_path("receipts", "../evil.txt").is_err());
        assert!(paths.safe_document_path("receipts", "sub/evil.txt").is_err());

        let bak = create_verified_backup(
            &paths,
            &conn,
            &inst.id,
            Some(&owner.user_id),
            &owner.username,
            &state.installation_id,
            "daily",
        )
        .unwrap();
        assert_eq!(bak.integrity_status, "verified");

        let ext_dir = tmp.path().join("usb_drive");
        let ext = export_external_bundle(
            &paths,
            &conn,
            &inst.id,
            &owner.user_id,
            &owner.username,
            &state.installation_id,
            &ext_dir,
        )
        .unwrap();

        let export_res = export_full_institution_archive(
            &paths,
            &conn,
            &inst.id,
            Some(&owner.user_id),
            &owner.username,
            &state.installation_id,
        )
        .unwrap();
        assert_eq!(export_res.document_count, 1);
        assert!(std::path::Path::new(&export_res.archive_path).exists());

        conn.execute("UPDATE institutions SET name = 'CORRUPTED NAME'", [])
            .unwrap();
        std::fs::remove_file(&doc_path).unwrap();
        drop(conn);

        restore_from_backup_file(
            &paths,
            std::path::Path::new(&ext.file_path),
            &owner.username,
            &state.installation_id,
        )
        .unwrap();

        let restored_conn = state.open_db().unwrap();
        let restored_inst = get_institution(&restored_conn).unwrap().unwrap();
        assert_eq!(restored_inst.name, "Greenhill Primary & Secondary School");
        assert!(doc_path.exists(), "Restored bundle must restore documents");
    }

    #[test]
    fn test_ed25519_canonical_signing_tamper_rejection_and_offline_import() {
        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let req = generate_offline_request(
            "EMP-UG-TEST-1234-5678",
            &inst.name,
            &state.installation_id,
            &paths,
        )
        .unwrap();
        assert_eq!(req.schema_version, 1);

        let cert = LicenceCertificate {
            schema_version: 1,
            licence_id: "EDU-UG-0000128".into(),
            institution_id: inst.id.clone(),
            installation_id: state.installation_id.clone(),
            device_fingerprint_hash: req.device_fingerprint_hash.clone(),
            edition: "institution_suite".into(),
            enabled_editions: vec![
                "early_childhood".into(),
                "primary".into(),
                "secondary".into(),
                "higher_ed".into(),
            ],
            licence_type: "perpetual".into(),
            student_capacity: 1000,
            max_installations: 1,
            updates: "lifetime".into(),
            modules: vec!["finance".into(), "attendance".into()],
            issued_at: "2026-11-28T12:00:00Z".into(),
            key_id: DEV_KEY_ID.into(),
        };

        let envelope = sign_test_certificate(&cert);
        assert!(verify_signed_envelope(&envelope).is_ok());

        let mut tampered = envelope.clone();
        tampered.certificate.student_capacity = 9999;
        assert!(verify_signed_envelope(&tampered).is_err());

        let env_json = serde_json::to_string(&envelope).unwrap();
        let cached = import_offline_response(
            &conn,
            &paths,
            &env_json,
            Some(&owner.user_id),
            &owner.username,
            &state.installation_id,
        )
        .unwrap();
        assert!(cached.signature_valid);
        assert_eq!(cached.student_capacity, 1000);

        conn.execute(
            "UPDATE licence_cache SET cloud_entitlement_json = ?1, ai_entitlement_json = ?2",
            rusqlite::params![
                r#"{"status":"expired","package_code":"professional","sync_enabled":false,"mobile_access_included":false}"#,
                r#"{"status":"expired","enabled_agents":[],"credits_remaining":0}"#,
            ],
        )
        .unwrap();

        let ent = evaluate_entitlements(&conn, &paths).unwrap();
        assert!(ent.licence_valid);
        assert!(!ent.cloud_active);
        assert!(!ent.ai_active);
        assert!(has_edition(&ent, "primary"));
        assert!(has_edition(&ent, "higher_ed"));
        assert!(has_module(&ent, "finance"));
        assert!(assert_can_create_student(&ent).is_ok());
    }

    #[test]
    fn test_tolerant_device_fingerprinting_3_of_4() {
        let mut stored = BTreeMap::new();
        stored.insert("os_arch".into(), "h1".into());
        stored.insert("host_label".into(), "h2".into());
        stored.insert("machine_guid".into(), "h3".into());
        stored.insert("install_root".into(), "h4".into());

        assert!(compare_fingerprints(&stored, &stored).tolerant_ok);

        let mut three_of_four = stored.clone();
        three_of_four.insert("host_label".into(), "renamed".into());
        let res3 = compare_fingerprints(&stored, &three_of_four);
        assert_eq!(res3.matched_components, 3);
        assert!(res3.tolerant_ok);

        let mut two_of_four = three_of_four;
        two_of_four.insert("machine_guid".into(), "new-pc-guid".into());
        let res2 = compare_fingerprints(&stored, &two_of_four);
        assert_eq!(res2.matched_components, 2);
        assert!(!res2.tolerant_ok);
    }

    #[test]
    fn test_capacity_enforcement_and_ungated_export_over_limit() {
        assert_eq!(evaluate_capacity_status(89, 100), CapacityStatus::Ok);
        assert_eq!(evaluate_capacity_status(90, 100), CapacityStatus::Warn90);
        assert_eq!(evaluate_capacity_status(100, 100), CapacityStatus::Warn90);
        assert_eq!(
            evaluate_capacity_status(105, 100),
            CapacityStatus::Grace100To110
        );
        assert_eq!(
            evaluate_capacity_status(110, 100),
            CapacityStatus::Grace100To110
        );
        assert_eq!(
            evaluate_capacity_status(111, 100),
            CapacityStatus::BlockedOver110
        );

        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let cert = LicenceCertificate {
            schema_version: 1,
            licence_id: "EDU-UG-0000999".into(),
            institution_id: inst.id.clone(),
            installation_id: state.installation_id.clone(),
            device_fingerprint_hash: "sha256:test".into(),
            edition: "primary".into(),
            enabled_editions: vec!["primary".into()],
            licence_type: "perpetual".into(),
            student_capacity: 10,
            max_installations: 1,
            updates: "lifetime".into(),
            modules: vec!["finance".into()],
            issued_at: "2026-11-28T12:00:00Z".into(),
            key_id: DEV_KEY_ID.into(),
        };
        let env_json = serde_json::to_string(&sign_test_certificate(&cert)).unwrap();
        import_offline_response(
            &conn,
            &paths,
            &env_json,
            Some(&owner.user_id),
            &owner.username,
            &state.installation_id,
        )
        .unwrap();

        for i in 1..=12 {
            conn.execute(
                "INSERT INTO students (
                    id, institution_id, admission_no, first_name, last_name,
                    edition, status, admission_date, created_at, updated_at, version, origin_installation_id
                ) VALUES (?1, ?2, ?3, 'Student', 'Test', 'primary', 'active', '2026-02-02',
                          '2026-02-02T00:00:00Z', '2026-02-02T00:00:00Z', 1, ?4)",
                rusqlite::params![
                    crate::audit::new_id(),
                    inst.id,
                    format!("ADM-{i:03}"),
                    state.installation_id
                ],
            )
            .unwrap();
        }

        let ent = evaluate_entitlements(&conn, &paths).unwrap();
        assert_eq!(ent.capacity_status, CapacityStatus::BlockedOver110);
        assert!(!ent.can_create_student);
        assert!(assert_can_create_student(&ent).is_err());

        let export_res = export_full_institution_archive(
            &paths,
            &conn,
            &inst.id,
            Some(&owner.user_id),
            &owner.username,
            &state.installation_id,
        )
        .unwrap();
        assert_eq!(export_res.table_row_counts.get("students").unwrap(), 12);
    }

    #[test]
    fn test_uganda_draft_rule_packs_calculators() {
        let ple = evaluate_ug_ple(&[
            ("English".into(), 9200),
            ("Mathematics".into(), 8500),
            ("Science".into(), 7500),
            ("SST".into(), 8100),
        ]);
        assert_eq!(ple.total_aggregate, 8);
        assert_eq!(ple.division, "Division 1");

        let uce_cbc = evaluate_ug_uce_cbc(8500, 7500);
        assert_eq!(uce_cbc.weighted_score_x100, 7700);
        assert_eq!(uce_cbc.grade, "B");

        let uce_leg = evaluate_ug_uce_legacy(&[
            ("English".into(), 7800),
            ("Mathematics".into(), 7200),
            ("Biology".into(), 8000),
            ("Chemistry".into(), 8200),
            ("Physics".into(), 7400),
            ("History".into(), 8100),
            ("Geography".into(), 7900),
            ("CRE".into(), 9100),
        ]);
        assert_eq!(uce_leg.best_eight_aggregate, 19);
        assert_eq!(uce_leg.division, "Division 1");

        let uace = evaluate_ug_uace(&[8200, 7400, 6500], 6000, 5500);
        assert_eq!(uace.total_points, 17);
        assert_eq!(uace.principal_grades, vec!["A", "B", "C"]);

        let gpa = evaluate_higher_ed_gpa(&[(300, 500), (400, 400)]);
        // (3*5.0 + 4*4.0) / 7 = 31/7 = 4.43 -> 443
        assert_eq!(gpa.gpa_x100, 443);
        assert_eq!(gpa.standing, "deans_list");
    }

    #[test]
    fn test_people_admissions_csv_fts_and_early_childhood_pickup() {
        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (_inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        assert_eq!(list_rule_packs(&conn).unwrap().len(), 5);

        let adm = create_admission(
            &conn,
            &owner,
            &state.installation_id,
            &CreateAdmissionInput {
                first_name: "Amina".into(),
                last_name: "Kato".into(),
                date_of_birth: Some("2021-04-10".into()),
                gender: Some("F".into()),
                target_edition: "early_childhood".into(),
                target_class_or_programme_id: None,
                notes: None,
            },
        )
        .unwrap();
        let child =
            enrol_admission(&conn, &paths, &owner, &state.installation_id, &adm.id).unwrap();
        assert_eq!(child.edition, "early_childhood");

        let csv_data = "first_name,last_name,edition,gender,dob\nGrace,Luwemba,primary,F,2016-05-01\n";
        let preview = preview_students_csv(csv_data).unwrap();
        assert_eq!(preview.valid_count, 1);
        assert_eq!(preview.error_count, 0);
        let imported = commit_students_csv(
            &mut conn,
            &paths,
            &owner,
            &state.installation_id,
            csv_data,
        )
        .unwrap();
        assert_eq!(imported.len(), 1);

        let hits = global_search(&conn, "Kato", 10).unwrap();
        assert!(!hits.is_empty());

        // Early Childhood pickup: authorised vs unauthorised guardian
        let auth_g = create_and_link_guardian(
            &conn,
            &owner,
            &state.installation_id,
            &CreateAndLinkGuardianInput {
                student_id: child.id.clone(),
                full_name: "Mary Kato".into(),
                phone_primary: "+256772111222".into(),
                email: None,
                relationship: "Mother".into(),
                is_primary_contact: true,
                is_pickup_authorised: true,
                is_financially_responsible: true,
            },
        )
        .unwrap();
        let unauth_g = create_and_link_guardian(
            &conn,
            &owner,
            &state.installation_id,
            &CreateAndLinkGuardianInput {
                student_id: child.id.clone(),
                full_name: "Uncle Bob".into(),
                phone_primary: "+256772333444".into(),
                email: None,
                relationship: "Uncle".into(),
                is_primary_contact: false,
                is_pickup_authorised: false,
                is_financially_responsible: false,
            },
        )
        .unwrap();

        let denied = ec_record_pickup(
            &conn,
            &owner,
            &state.installation_id,
            &EcPickupInput {
                student_id: child.id.clone(),
                log_date: "2026-11-28".into(),
                action: "check_out".into(),
                guardian_id: Some(unauth_g.id),
                pickup_person_name: None,
                pickup_person_id_ref: None,
                verification_method: Some("authorised_list".into()),
                notes: None,
            },
        );
        assert!(denied.is_err(), "Unauthorised guardian pickup must be rejected");

        let allowed = ec_record_pickup(
            &conn,
            &owner,
            &state.installation_id,
            &EcPickupInput {
                student_id: child.id.clone(),
                log_date: "2026-11-28".into(),
                action: "check_out".into(),
                guardian_id: Some(auth_g.id),
                pickup_person_name: None,
                pickup_person_id_ref: None,
                verification_method: Some("authorised_list".into()),
                notes: Some("Verified at gate".into()),
            },
        )
        .unwrap();
        assert!(allowed.checked_out_at.is_some());

        // EC milestones, daily care & allergies
        let domains = list_developmental_domains(&conn).unwrap();
        assert!(!domains.is_empty());
        let (_, term) = crate::institution::get_active_period(&conn).unwrap();
        let term_id = term.unwrap().id;
        record_milestone_observation(
            &conn,
            &owner,
            &state.installation_id,
            &RecordMilestoneInput {
                student_id: child.id.clone(),
                term_id,
                domain_id: domains[0].id.clone(),
                milestone_text: "Counts to 20 confidently".into(),
                rating: "achieved".into(),
                caregiver_note: Some("Great progress".into()),
                observed_at: "2026-11-28".into(),
            },
        )
        .unwrap();
        record_daily_care_log(
            &conn,
            &owner,
            &state.installation_id,
            &RecordCareLogInput {
                student_id: child.id.clone(),
                log_date: "2026-11-28".into(),
                meals_note: Some("Finished porridge and lunch".into()),
                nap_minutes: Some(45),
                toileting_note: None,
                mood: Some("Happy".into()),
                incident_note: None,
            },
        )
        .unwrap();
        add_health_allergy(
            &conn,
            &owner,
            &state.installation_id,
            &AddAllergyInput {
                student_id: child.id.clone(),
                category: "allergy".into(),
                title: "Groundnuts".into(),
                severity: Some("severe".into()),
                action_plan: Some("No peanut products".into()),
            },
        )
        .unwrap();

        record_student_transition(
            &conn,
            &owner,
            &state.installation_id,
            &StudentTransitionInput {
                student_id: child.id,
                event_type: "promoted".into(),
                target_class_id: None,
                target_academic_year_id: None,
                reason: "End of year promotion".into(),
                effective_date: "2026-12-01".into(),
            },
        )
        .unwrap();
    }

    #[test]
    fn test_academics_marks_locking_amendment_attendance_and_higher_ed() {
        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (_inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let cls = create_class(&conn, &owner, &state.installation_id, "primary", "P7", "Primary 7", 7).unwrap();
        let subj = create_subject(
            &conn,
            &owner,
            &state.installation_id,
            &academics::NewSubjectInput {
                edition: "primary",
                code: "MTH",
                name: "Mathematics",
                is_compulsory: true,
                subject_group: Some("core"),
            },
        )
        .unwrap();
        let st = create_student(
            &conn,
            &paths,
            &owner,
            &state.installation_id,
            &CreateStudentInput {
                admission_no: None,
                first_name: "Daniel".into(),
                last_name: "Musoke".into(),
                other_names: None,
                date_of_birth: None,
                gender: Some("M".into()),
                edition: "primary".into(),
                class_id: Some(cls.id.clone()),
                admission_date: "2026-02-02".into(),
                medical_notes: None,
                special_needs_notes: None,
            },
        )
        .unwrap();

        mark_student_attendance_batch(
            &mut conn,
            &owner,
            &state.installation_id,
            &MarkAttendanceBatchInput {
                attendance_date: "2026-11-28".into(),
                session_code: None,
                class_id: Some(cls.id.clone()),
                marks: vec![AttendanceMarkItem {
                    student_id: st.id.clone(),
                    status: "present".into(),
                    absence_reason: None,
                }],
            },
        )
        .unwrap();
        assert_eq!(attendance_summary(&conn, "2026-11-28").unwrap().present, 1);

        let assess = create_assessment(
            &conn,
            &owner,
            &state.installation_id,
            &CreateAssessmentInput {
                edition: "primary".into(),
                class_id: Some(cls.id),
                subject_id: Some(subj.id),
                name: "End of Term 1 Exam".into(),
                assessment_type: "end_of_term".into(),
                max_score_x100: 10000,
                weight_percent_x100: 10000,
            },
        )
        .unwrap();

        let saved = save_assessment_results(
            &mut conn,
            &owner,
            &state.installation_id,
            &assess.id,
            &[ResultEntryInput {
                student_id: st.id.clone(),
                raw_score_x100: Some(8400),
                is_absent: false,
                teacher_remark: Some("Very good".into()),
            }],
        )
        .unwrap();
        lock_assessment_results(&conn, &owner, &state.installation_id, &assess.id, "locked")
            .unwrap();

        // Standard save must fail once locked
        let locked_edit = save_assessment_results(
            &mut conn,
            &owner,
            &state.installation_id,
            &assess.id,
            &[ResultEntryInput {
                student_id: st.id.clone(),
                raw_score_x100: Some(9000),
                is_absent: false,
                teacher_remark: None,
            }],
        );
        assert!(locked_edit.is_err());

        // Audited amendment with reason succeeds
        amend_locked_result(
            &conn,
            &owner,
            &state.installation_id,
            &saved[0].id,
            8800,
            "Marking script recount approved by headteacher",
        )
        .unwrap();

        let rc = generate_report_card(
            &conn,
            &owner,
            &state.installation_id,
            &st.id,
            Some("Keep it up"),
            Some("Promising candidate"),
        )
        .unwrap();
        assert!(rc.summary_json.contains("8800"));

        // Higher Ed prerequisites + credit load + clearance
        let fac = create_faculty(&conn, &owner, &state.installation_id, "FCI", "Computing").unwrap();
        let dept = create_department(&conn, &owner, &state.installation_id, &fac.id, "CS", "Computer Science").unwrap();
        let prog = create_programme(
            &conn,
            &owner,
            &state.installation_id,
            &CreateProgrammeInput {
                department_id: dept.id.clone(),
                code: "BSCS".into(),
                name: "BSc Computer Science".into(),
                award_level: "bachelors".into(),
                duration_semesters: 6,
                min_credits_graduation: 3,
                max_credits_per_semester: 6,
            },
        )
        .unwrap();
        let c1 = create_course(
            &conn,
            &owner,
            &state.installation_id,
            &academics::NewCourseInput {
                department_id: &dept.id,
                code: "CS101",
                title: "Intro to CS",
                credit_units_x100: 300,
                is_core: true,
            },
        )
        .unwrap();
        let c2 = create_course(
            &conn,
            &owner,
            &state.installation_id,
            &academics::NewCourseInput {
                department_id: &dept.id,
                code: "CS201",
                title: "Data Structures",
                credit_units_x100: 400,
                is_core: true,
            },
        )
        .unwrap();
        add_course_prerequisite(&conn, &owner, &state.installation_id, &c2.id, &c1.id, 200).unwrap();

        let he_st = create_student(
            &conn,
            &paths,
            &owner,
            &state.installation_id,
            &CreateStudentInput {
                admission_no: None,
                first_name: "Esther".into(),
                last_name: "Nansubuga".into(),
                other_names: None,
                date_of_birth: None,
                gender: Some("F".into()),
                edition: "higher_ed".into(),
                class_id: None,
                admission_date: "2026-02-02".into(),
                medical_notes: None,
                special_needs_notes: None,
            },
        )
        .unwrap();

        // Registering CS201 without CS101 must fail prerequisite check
        assert!(
            register_student_course(&conn, &owner, &state.installation_id, &he_st.id, &c2.id, Some(&prog.id)).is_err()
        );

        let reg1 = register_student_course(&conn, &owner, &state.installation_id, &he_st.id, &c1.id, Some(&prog.id)).unwrap();
        record_course_grade(&conn, &owner, &state.installation_id, &reg1.id, 8500).unwrap();

        // Now CS101 is passed (3 CU), registering CS201 (4 CU) exceeds max 6 CU semester limit
        assert!(
            register_student_course(&conn, &owner, &state.installation_id, &he_st.id, &c2.id, Some(&prog.id)).is_err()
        );

        let standing = compute_academic_standing(&conn, &owner, &state.installation_id, &he_st.id).unwrap();
        assert_eq!(standing.cgpa_x100, 500);
        let clearance = check_graduation_clearance(&conn, &owner, &state.installation_id, &he_st.id, &prog.id).unwrap();
        assert_eq!(clearance.overall_status, "cleared");
    }

    #[test]
    fn test_finance_immutable_ledger_void_and_mobile_money_reconciliation() {
        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let st = create_student(
            &conn,
            &paths,
            &owner,
            &state.installation_id,
            &CreateStudentInput {
                admission_no: None,
                first_name: "Peter".into(),
                last_name: "Ssemogerere".into(),
                other_names: None,
                date_of_birth: None,
                gender: Some("M".into()),
                edition: "secondary".into(),
                class_id: None,
                admission_date: "2026-02-02".into(),
                medical_notes: None,
                special_needs_notes: None,
            },
        )
        .unwrap();

        let inv = create_invoice(
            &mut conn,
            &owner,
            &state.installation_id,
            &CreateInvoiceInput {
                student_id: st.id.clone(),
                guardian_id: None,
                due_date: Some("2026-03-01".into()),
                lines: vec![CreateInvoiceLineInput {
                    fee_structure_id: None,
                    description: "Term 1 Tuition".into(),
                    quantity: 1,
                    unit_amount_minor: 850_000,
                }],
            },
        )
        .unwrap();
        assert_eq!(inv.total_minor, 850_000);

        let rec = record_payment(
            &mut conn,
            &owner,
            &state.installation_id,
            &RecordPaymentInput {
                invoice_id: inv.id.clone(),
                amount_minor: 500_000,
                payment_method: "mobile_money".into(),
                external_reference: Some("MTN-UG-998877".into()),
            },
        )
        .unwrap();
        assert_eq!(rec.amount_minor, 500_000);

        let stmt_before = get_student_fee_statement(&conn, &inst.id, &st.id).unwrap();
        assert_eq!(stmt_before.outstanding_minor, 350_000);

        // Mobile Money statement CSV reconciliation
        let csv_stmt = "tx_id,amount_minor,tx_date\nMTN-UG-998877,500000,2026-11-28\nMTN-UG-UNKNOWN,120000,2026-11-28\n";
        let recon = reconcile_statement_csv(
            &conn,
            &owner,
            &state.installation_id,
            "mobile_money",
            "MTN MoMo",
            csv_stmt,
        )
        .unwrap();
        assert_eq!(recon[0].match_status, "matched");
        assert_eq!(recon[1].match_status, "unmatched");

        // Voiding payment requires reason and restores invoice arrears
        assert!(void_financial_record(&mut conn, &owner, &state.installation_id, "payment", &rec.payment_id, "  ").is_err());
        void_financial_record(
            &mut conn,
            &owner,
            &state.installation_id,
            "payment",
            &rec.payment_id,
            "Reversed duplicate Mobile Money entry",
        )
        .unwrap();

        let summary = get_finance_summary(&conn, &inst.id).unwrap();
        assert_eq!(summary.total_collected_minor, 0);
        assert_eq!(summary.total_outstanding_minor, 850_000);

        // Communication template & message draft
        create_template(&conn, &owner, &state.installation_id, "FEE_REM", "Fee Reminder", "print", "Dear Guardian, balance is {{balance}}.").unwrap();
        let msg = create_message(&conn, &owner, &state.installation_id, "guardian", "print", Some("Term 1 Balance"), "Please settle UGX 850,000.").unwrap();
        assert_eq!(msg.dispatch_status, "draft");
    }

    #[test]
    fn test_release_manifest_signing_tamper_rejection_and_semver() {
        use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
        use std::cmp::Ordering;
        use updates::{
            compare_semver, sign_release_manifest_with_seed, verify_release_manifest,
            UnsignedReleaseManifest, UPD_DEV_KEY_ID,
        };

        assert_eq!(compare_semver("1.2.0", "1.1.9").unwrap(), Ordering::Greater);
        assert_eq!(
            compare_semver("1.2.0", "1.2.0-beta.1").unwrap(),
            Ordering::Greater
        );
        assert_eq!(
            compare_semver("2.0.0-beta.2", "2.0.0-beta.10").unwrap(),
            Ordering::Less
        );

        let seed_raw = B64
            .decode("Wu/wkKUcmhC5Wey89yaG5Uz31xPFoy+WZmXsynoCZ0U=")
            .unwrap();
        let seed: [u8; 32] = seed_raw.try_into().unwrap();

        let unsigned = UnsignedReleaseManifest {
            version: "1.3.0".into(),
            channel: "stable".into(),
            platform: "windows-x86_64".into(),
            min_os: "Windows 10 1809".into(),
            min_schema_version: 3,
            download_url: "https://releases.emp.example/win-x64/emp-1.3.0-x64.msi".into(),
            sha256: "a".repeat(64),
            size_bytes: 51_200_000,
            release_notes_md: "## Uganda Term 1 Release".into(),
            published_at: "2026-11-28T16:00:00Z".into(),
            key_id: UPD_DEV_KEY_ID.into(),
        };

        let mut signed = sign_release_manifest_with_seed(&unsigned, &seed).unwrap();
        verify_release_manifest(&signed).unwrap();

        // Tampering sha256 or version must invalidate Ed25519 signature
        signed.sha256 = "b".repeat(64);
        assert!(verify_release_manifest(&signed).is_err());
    }

    #[test]
    fn test_offline_emp_upd_package_verification_quarantine_and_pre_update_backup_rollback() {
        use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
        use paths::sha256_bytes;
        use updates::{
            build_signed_offline_package, get_update_status, prepare_safe_update_install,
            rollback_pre_update_backup, sign_release_manifest_with_seed,
            stage_offline_update_package, UnsignedReleaseManifest, UPD_DEV_KEY_ID,
        };

        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (_inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let marker_student = create_student(
            &conn,
            &paths,
            &owner,
            &state.installation_id,
            &CreateStudentInput {
                admission_no: None,
                first_name: "Safe".into(),
                last_name: "Checkpoint".into(),
                other_names: None,
                date_of_birth: None,
                gender: Some("F".into()),
                edition: "primary".into(),
                class_id: None,
                admission_date: "2026-02-01".into(),
                medical_notes: None,
                special_needs_notes: None,
            },
        )
        .unwrap();

        let seed_raw = B64
            .decode("Wu/wkKUcmhC5Wey89yaG5Uz31xPFoy+WZmXsynoCZ0U=")
            .unwrap();
        let seed: [u8; 32] = seed_raw.try_into().unwrap();

        let payload_bytes = b"EMP-SIGNED-WINDOWS-INSTALLER-PAYLOAD-1.4.0";
        let unsigned = UnsignedReleaseManifest {
            version: "1.4.0".into(),
            channel: "stable".into(),
            platform: "windows-x86_64".into(),
            min_os: "Windows 10 1809".into(),
            min_schema_version: 3,
            download_url: "https://releases.emp.example/win-x64/emp-1.4.0-x64.msi".into(),
            sha256: sha256_bytes(payload_bytes),
            size_bytes: payload_bytes.len() as u64,
            release_notes_md: "## Release 1.4.0".into(),
            published_at: "2026-11-28T17:00:00Z".into(),
            key_id: UPD_DEV_KEY_ID.into(),
        };
        let signed = sign_release_manifest_with_seed(&unsigned, &seed).unwrap();

        // 1) Corrupt binary inside signed .emp-upd must quarantine and reject
        let bad_pkg = tmp.path().join("emp-1.4.0-corrupt.emp-upd");
        build_signed_offline_package(&signed, "emp-1.4.0.msi", b"CORRUPT_BINARY", &bad_pkg)
            .unwrap();
        let bad_res = stage_offline_update_package(
            &paths,
            &conn,
            &owner,
            &state.installation_id,
            &bad_pkg,
        );
        assert!(bad_res.is_err());

        // 2) Valid .emp-upd verifies, stages, and prepares pre_migration backup + pending handoff
        let good_pkg = tmp.path().join("emp-1.4.0.emp-upd");
        build_signed_offline_package(&signed, "emp-1.4.0.msi", payload_bytes, &good_pkg).unwrap();
        let staged = stage_offline_update_package(
            &paths,
            &conn,
            &owner,
            &state.installation_id,
            &good_pkg,
        )
        .unwrap();
        assert_eq!(staged.status, "verified");

        let prepared = prepare_safe_update_install(
            &paths,
            &conn,
            &owner,
            &state.installation_id,
            &staged.id,
        )
        .unwrap();
        assert_eq!(prepared.status, "pre_backup_ready");
        assert!(prepared.pre_backup_path.is_some());
        assert!(paths.pending_install_file().exists());

        // Mutate DB after pre-update backup (simulating failed partial migration change)
        conn.execute(
            "UPDATE students SET first_name = 'BrokenAfterUpdate' WHERE id = ?1",
            [&marker_student.id],
        )
        .unwrap();
        drop(conn);

        // 3) Rollback restores pre-update database cleanly
        rollback_pre_update_backup(&paths, &owner, &state.installation_id, &staged.id).unwrap();
        let reopened = state.open_db().unwrap();
        let restored_name: String = reopened
            .query_row(
                "SELECT first_name FROM students WHERE id = ?1",
                [&marker_student.id],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(restored_name, "Safe");

        let status = get_update_status(&paths, &reopened).unwrap();
        assert!(status.pending_install.is_none());
        assert!(status.history.iter().any(|h| h.status == "quarantined"));
    }

    #[test]
    fn test_client_side_aead_backup_encryption_tamper_rejection_and_restore() {
        use cloud::{
            create_encrypted_cloud_snapshot, decrypt_backup_bytes,
            decrypt_and_restore_cloud_snapshot, generate_recovery_key,
        };
        use std::path::PathBuf;

        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (_inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let st = create_student(
            &conn,
            &paths,
            &owner,
            &state.installation_id,
            &CreateStudentInput {
                admission_no: None,
                first_name: "Encrypted".into(),
                last_name: "Snapshot".into(),
                other_names: None,
                date_of_birth: None,
                gender: Some("F".into()),
                edition: "primary".into(),
                class_id: None,
                admission_date: "2026-02-01".into(),
                medical_notes: None,
                special_needs_notes: None,
            },
        )
        .unwrap();

        let rec_key = generate_recovery_key();
        assert!(rec_key.starts_with("EMP-REC-"));
        let snap = create_encrypted_cloud_snapshot(
            &paths,
            &conn,
            &owner,
            &state.installation_id,
            &rec_key,
        )
        .unwrap();
        assert!(snap.ciphertext_size_bytes > 0);
        let enc_path = PathBuf::from(&snap.encrypted_file_path);
        let raw_cipher = std::fs::read(&enc_path).unwrap();
        assert_eq!(&raw_cipher[..8], b"EMPENC01");

        // Wrong recovery key or tampered ciphertext must fail AEAD verification
        assert!(decrypt_backup_bytes(&raw_cipher, "WRONG-RECOVERY-KEY-123").is_err());
        let mut tampered = raw_cipher.clone();
        let last = tampered.len() - 1;
        tampered[last] ^= 0xFF;
        assert!(decrypt_backup_bytes(&tampered, &rec_key).is_err());

        // Mutate DB then restore cleanly from encrypted snapshot
        conn.execute(
            "UPDATE students SET first_name = 'LostBeforeRestore' WHERE id = ?1",
            [&st.id],
        )
        .unwrap();
        drop(conn);

        decrypt_and_restore_cloud_snapshot(
            &paths,
            &enc_path,
            &rec_key,
            &owner,
            &state.installation_id,
        )
        .unwrap();

        let reopened = state.open_db().unwrap();
        let restored: String = reopened
            .query_row(
                "SELECT first_name FROM students WHERE id = ?1",
                [&st.id],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(restored, "Encrypted");
    }

    #[test]
    fn test_cloud_sync_batch_ack_and_conflict_lifecycle() {
        use cloud::{
            apply_push_acknowledgements, build_pending_sync_batch, configure_cloud_connection,
            get_cloud_status, resolve_sync_conflict, SyncPushConflictWire,
        };

        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        configure_cloud_connection(
            &conn,
            &owner,
            "https://cloud.emp.example",
            "header.payload.sig",
        )
        .unwrap();

        let st = create_student(
            &conn,
            &paths,
            &owner,
            &state.installation_id,
            &CreateStudentInput {
                admission_no: None,
                first_name: "Sync".into(),
                last_name: "Student".into(),
                other_names: None,
                date_of_birth: None,
                gender: Some("M".into()),
                edition: "primary".into(),
                class_id: None,
                admission_date: "2026-02-01".into(),
                medical_notes: None,
                special_needs_notes: None,
            },
        )
        .unwrap();
        assert!(!st.id.is_empty());

        let batch = build_pending_sync_batch(&conn, 100).unwrap();
        assert!(!batch.is_empty());

        let first_cid = batch[0].change_id.clone();
        let conflict_cid = if batch.len() > 1 {
            batch[1].change_id.clone()
        } else {
            first_cid.clone()
        };
        let conflict_id = audit::new_id();
        let conflict = SyncPushConflictWire {
            conflict_id: conflict_id.clone(),
            change_id: conflict_cid,
            entity_table: "students".into(),
            entity_id: st.id.clone(),
            server_version: 2,
            reason: "version_mismatch".into(),
        };
        apply_push_acknowledgements(
            &conn,
            &inst.id,
            std::slice::from_ref(&first_cid),
            &[conflict],
            batch.last().unwrap().local_seq,
        )
        .unwrap();

        let status = get_cloud_status(&conn).unwrap();
        assert!(status.configured);
        assert_eq!(status.open_conflicts.len(), 1);

        // Local resolution clears open conflict without touching remote when network isn't called
        conn.execute("UPDATE cloud_sync_state SET installation_jwt = ''", [])
            .unwrap();
        resolve_sync_conflict(&conn, &conflict_id, "keep_server").unwrap();
        let after = get_cloud_status(&conn).unwrap();
        assert!(after.open_conflicts.is_empty());
    }

    #[test]
    fn test_ai_local_rbac_pii_pseudonymisation_and_consent_enforcement() {
        use ai::{
            execute_ai_query, prepare_ai_request, ExecuteAiInput, PrepareAiInput,
        };

        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData"));
        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();
        let (inst, owner) =
            complete_setup(&mut conn, &state.installation_id, &sample_setup_input()).unwrap();

        let st = create_student(
            &conn,
            &paths,
            &owner,
            &state.installation_id,
            &CreateStudentInput {
                admission_no: None,
                first_name: "Namukasa".into(),
                last_name: "Grace".into(),
                other_names: None,
                date_of_birth: None,
                gender: Some("F".into()),
                edition: "early_childhood".into(),
                class_id: None,
                admission_date: "2026-02-01".into(),
                medical_notes: None,
                special_needs_notes: None,
            },
        )
        .unwrap();
        assert!(!st.id.is_empty());

        // Create teacher without finance permission
        let _teacher = create_user(
            &conn,
            &inst.id,
            &owner.user_id,
            &owner.username,
            &state.installation_id,
            &CreateUserInput {
                username: "teacher_ai".into(),
                full_name: "Paul Mugisha".into(),
                email: None,
                phone: None,
                password: "TeachPass!2026".into(),
                role_code: "teacher_lecturer".into(),
            },
        )
        .unwrap();
        let teacher_session =
            login(&conn, "teacher_ai", "TeachPass!2026", &state.installation_id).unwrap();

        // 1) Local RBAC blocks teacher from accessing finance agent BEFORE querying finance DB
        let blocked = prepare_ai_request(
            &conn,
            &teacher_session,
            &PrepareAiInput {
                agent_code: "finance".into(),
                edition_domain: "primary".into(),
                prompt: "Show arrears summary".into(),
            },
        );
        assert!(matches!(blocked.unwrap_err(), EmpError::Forbidden { .. }));

        // 2) PII pseudonymisation replaces student names, emails, and phones locally
        let preview = prepare_ai_request(
            &conn,
            &owner,
            &PrepareAiInput {
                agent_code: "communication".into(),
                edition_domain: "early_childhood".into(),
                prompt: "Send update for Namukasa Grace to parent@school.ug on +256772123456".into(),
            },
        )
        .unwrap();

        assert!(!preview.redacted_prompt.contains("Namukasa"));
        assert!(!preview.redacted_prompt.contains("parent@school.ug"));
        assert!(!preview.redacted_prompt.contains("256772123456"));
        assert!(preview.redacted_prompt.contains("[STUDENT_"));
        assert!(preview.redacted_prompt.contains("[EMAIL_REDACTED]"));
        assert!(preview.redacted_prompt.contains("[PHONE_REDACTED]"));
        assert!(preview.redaction_count >= 3);
        assert!(preview.requires_ec_acknowledgement);

        // 3) Execution rejects unconsented or unacknowledged EC privacy requests locally
        assert!(execute_ai_query(
            &conn,
            &owner,
            &state.installation_id,
            &ExecuteAiInput {
                agent_code: "communication".into(),
                edition_domain: "early_childhood".into(),
                prompt: "Hello".into(),
                user_consented: false,
                child_privacy_acknowledged: true,
            },
        )
        .is_err());

        assert!(execute_ai_query(
            &conn,
            &owner,
            &state.installation_id,
            &ExecuteAiInput {
                agent_code: "communication".into(),
                edition_domain: "early_childhood".into(),
                prompt: "Hello".into(),
                user_consented: true,
                child_privacy_acknowledged: false,
            },
        )
        .is_err());
    }

    #[test]
    fn test_self_password_change_and_offline_admin_recovery() {
        use crate::auth::{
            change_own_password, generate_admin_recovery_code, recover_password_offline,
        };
        use crate::institution::complete_setup_with_paths;

        let tmp = TempDir::new().unwrap();
        let paths = SchoolDataPaths::new(tmp.path().join("SchoolData-primary"));
        std::fs::create_dir_all(&paths.root).unwrap();
        std::fs::write(paths.root.join("edition.lock"), "primary").unwrap();
        assert_eq!(paths.bundled_edition().as_deref(), Some("primary"));

        let state = initialize_app_state(paths.clone());
        let mut conn = state.open_db().unwrap();

        let mut wrong_setup = sample_setup_input();
        wrong_setup.edition_scope = "secondary".into();
        assert!(complete_setup_with_paths(
            &mut conn,
            &paths,
            &state.installation_id,
            &wrong_setup
        )
        .is_err());

        let mut ok_setup = sample_setup_input();
        ok_setup.edition_scope = "primary".into();
        let (inst, owner) =
            complete_setup_with_paths(&mut conn, &paths, &state.installation_id, &ok_setup)
                .unwrap();

        // Teacher gets an admin reset and rotates their own temporary password
        let teacher = create_user(
            &conn,
            &inst.id,
            &owner.user_id,
            &owner.username,
            &state.installation_id,
            &CreateUserInput {
                username: "t_reset".into(),
                full_name: "Test Teacher".into(),
                email: None,
                phone: None,
                password: "InitPass!2026".into(),
                role_code: "teacher_lecturer".into(),
            },
        )
        .unwrap();
        reset_user_password(
            &conn,
            &inst.id,
            &owner.user_id,
            &owner.username,
            &state.installation_id,
            &teacher.id,
            "TempPass!2026",
        )
        .unwrap();
        let temp_sess = login(&conn, "t_reset", "TempPass!2026", &state.installation_id).unwrap();
        assert!(temp_sess.must_change_password);
        change_own_password(
            &conn,
            &temp_sess,
            &state.installation_id,
            "TempPass!2026",
            "FinalPass!2026",
        )
        .unwrap();
        let updated_sess =
            login(&conn, "t_reset", "FinalPass!2026", &state.installation_id).unwrap();
        assert!(!updated_sess.must_change_password);

        // Any role can set or reset their own password directly offline
        let rec_code =
            generate_admin_recovery_code(&conn, &paths, &owner, &state.installation_id).unwrap();
        assert!(rec_code.starts_with("EMP-REC-"));
        recover_password_offline(
            &conn,
            &paths,
            &state.installation_id,
            "t_reset",
            "",
            "StaffSelfPass!2026",
        )
        .unwrap();
        let self_reset =
            login(&conn, "t_reset", "StaffSelfPass!2026", &state.installation_id).unwrap();
        assert!(!self_reset.must_change_password);

        // Lock out director, then recover offline with the one-time printed recovery code
        for _ in 0..5 {
            let _ = login(&conn, "director", "bad-pass", &state.installation_id);
        }
        recover_password_offline(
            &conn,
            &paths,
            &state.installation_id,
            "director",
            &rec_code,
            "RecoveredAdmin!2026",
        )
        .unwrap();
        assert!(
            !paths.admin_recovery_hash_file().exists(),
            "One-time recovery code hash must be consumed"
        );
        let recovered =
            login(&conn, "director", "RecoveredAdmin!2026", &state.installation_id).unwrap();
        assert_eq!(recovered.username, "director");
    }
}
