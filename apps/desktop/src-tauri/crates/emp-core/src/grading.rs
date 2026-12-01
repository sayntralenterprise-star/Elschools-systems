use crate::audit::{new_id, now_utc};
use crate::error::EmpResult;
use rusqlite::{params, Connection};
use serde::Serialize;
use serde_json::json;

#[derive(Debug, Clone, Serialize)]
pub struct GradingRulePackView {
    pub id: String,
    pub code: String,
    pub name: String,
    pub country_code: String,
    pub edition: String,
    pub rule_status: String,
    pub rules_json: String,
    pub is_active: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct PleResult {
    pub total_aggregate: i64,
    pub division: String,
    pub subject_grades: Vec<(String, String, i64)>,
}

#[derive(Debug, Clone, Serialize)]
pub struct UceCbcResult {
    pub weighted_score_x100: i64,
    pub grade: String,
    pub descriptor: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct UceLegacyResult {
    pub best_eight_aggregate: i64,
    pub division: String,
    pub subject_grades: Vec<(String, String, i64)>,
}

#[derive(Debug, Clone, Serialize)]
pub struct UaceResult {
    pub total_points: i64,
    pub principal_grades: Vec<String>,
    pub gp_points: i64,
    pub subsidiary_points: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct GpaResult {
    pub gpa_x100: i64,
    pub total_credits_x100: i64,
    pub standing: String,
}

/// Seeds configurable Uganda draft rule packs (`rule_status = 'draft_unverified'`)
/// and default Early Childhood developmental domains idempotently.
pub fn seed_default_rule_packs(
    conn: &Connection,
    institution_id: &str,
    origin_installation_id: &str,
) -> EmpResult<()> {
    let now = now_utc();

    let packs = [
        (
            "UG_PLE_DRAFT",
            "Uganda PLE 4-Subject Draft Pack",
            "primary",
            json!({
                "pack_code": "UG_PLE_DRAFT",
                "status_notice": "Draft template pending pilot school verification",
                "subjects": ["English", "Mathematics", "Science", "SST"],
                "aggregate_range": [4, 36],
                "divisions": [
                    { "division": "Division 1", "min": 4, "max": 12 },
                    { "division": "Division 2", "min": 13, "max": 23 },
                    { "division": "Division 3", "min": 24, "max": 29 },
                    { "division": "Division 4", "min": 30, "max": 34 },
                    { "division": "Ungraded", "min": 35, "max": 36 }
                ]
            }),
        ),
        (
            "UG_UCE_CBC_DRAFT",
            "Uganda UCE New Competency-Based (20% CA / 80% EoC) Draft",
            "secondary",
            json!({
                "pack_code": "UG_UCE_CBC_DRAFT",
                "status_notice": "Draft template pending pilot school verification",
                "weights": { "ca_percent": 20, "eoc_percent": 80 },
                "achievement_levels": [
                    { "grade": "A", "min_x100": 8000, "descriptor": "Exceptional" },
                    { "grade": "B", "min_x100": 6500, "descriptor": "Outstanding" },
                    { "grade": "C", "min_x100": 5000, "descriptor": "Satisfactory" },
                    { "grade": "D", "min_x100": 4000, "descriptor": "Basic" },
                    { "grade": "E", "min_x100": 0, "descriptor": "Elementary" }
                ]
            }),
        ),
        (
            "UG_UCE_LEGACY_DRAFT",
            "Uganda UCE Legacy Best-8 Aggregate Draft",
            "secondary",
            json!({
                "pack_code": "UG_UCE_LEGACY_DRAFT",
                "status_notice": "Draft legacy template for historical transcripts & mocks",
                "best_n_subjects": 8,
                "compulsory": ["English", "Mathematics"],
                "aggregate_range": [8, 72]
            }),
        ),
        (
            "UG_UACE_DRAFT",
            "Uganda UACE A-Level (3 Principals + GP + Sub) Draft",
            "secondary",
            json!({
                "pack_code": "UG_UACE_DRAFT",
                "status_notice": "Draft template pending pilot school verification",
                "principal_points": { "A": 6, "B": 5, "C": 4, "D": 3, "E": 2, "O": 1, "F": 0 },
                "gp_pass_points": 1,
                "subsidiary_pass_points": 1,
                "max_points": 20
            }),
        ),
        (
            "UG_HIGHER_ED_GPA_DRAFT",
            "Uganda Higher Education 5.0 GPA Draft",
            "higher_ed",
            json!({
                "pack_code": "UG_HIGHER_ED_GPA_DRAFT",
                "status_notice": "Draft 5.0 senate GPA scale pending institution verification",
                "scale": [
                    { "grade": "A", "min_x100": 8000, "points_x100": 500 },
                    { "grade": "B+", "min_x100": 7500, "points_x100": 450 },
                    { "grade": "B", "min_x100": 7000, "points_x100": 400 },
                    { "grade": "C+", "min_x100": 6500, "points_x100": 350 },
                    { "grade": "C", "min_x100": 6000, "points_x100": 300 },
                    { "grade": "D+", "min_x100": 5500, "points_x100": 250 },
                    { "grade": "D", "min_x100": 5000, "points_x100": 200 },
                    { "grade": "F", "min_x100": 0, "points_x100": 0 }
                ]
            }),
        ),
    ];

    for (code, name, edition, rules) in packs {
        let existing: i64 = conn.query_row(
            "SELECT COUNT(*) FROM grading_rule_packs WHERE institution_id = ?1 AND code = ?2 AND deleted_at IS NULL",
            params![institution_id, code],
            |r| r.get(0),
        )?;
        if existing == 0 {
            conn.execute(
                "INSERT INTO grading_rule_packs (
                    id, institution_id, code, name, country_code, edition, rule_status,
                    rules_json, is_active, created_at, updated_at, version, origin_installation_id
                ) VALUES (?1, ?2, ?3, ?4, 'UG', ?5, 'draft_unverified', ?6, 1, ?7, ?7, 1, ?8)",
                params![
                    new_id(),
                    institution_id,
                    code,
                    name,
                    edition,
                    serde_json::to_string(&rules)?,
                    now,
                    origin_installation_id
                ],
            )?;
        }
    }

    let ec_domains = [
        ("EC_LANG", "Language & Early Literacy", "3-6 yrs", "Listening, speaking, storytelling, phonics readiness"),
        ("EC_NUM", "Early Numeracy & Logic", "3-6 yrs", "Counting, sorting, shapes, spatial awareness"),
        ("EC_MOTOR", "Physical & Motor Skills", "3-6 yrs", "Gross motor coordination, fine motor grip"),
        ("EC_SOC", "Social & Emotional Growth", "3-6 yrs", "Sharing, empathy, self-regulation, independence"),
    ];
    for (code, name, age_band, desc) in ec_domains {
        let existing: i64 = conn.query_row(
            "SELECT COUNT(*) FROM ec_developmental_domains WHERE institution_id = ?1 AND code = ?2 AND deleted_at IS NULL",
            params![institution_id, code],
            |r| r.get(0),
        )?;
        if existing == 0 {
            conn.execute(
                "INSERT INTO ec_developmental_domains (
                    id, institution_id, code, name, age_band, description,
                    created_at, updated_at, version, origin_installation_id
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, 1, ?8)",
                params![
                    new_id(),
                    institution_id,
                    code,
                    name,
                    age_band,
                    desc,
                    now,
                    origin_installation_id
                ],
            )?;
        }
    }

    Ok(())
}

pub fn list_rule_packs(conn: &Connection) -> EmpResult<Vec<GradingRulePackView>> {
    let mut stmt = conn.prepare(
        "SELECT id, code, name, country_code, edition, rule_status, rules_json, is_active
         FROM grading_rule_packs
         WHERE deleted_at IS NULL
         ORDER BY edition ASC, code ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(GradingRulePackView {
            id: r.get(0)?,
            code: r.get(1)?,
            name: r.get(2)?,
            country_code: r.get(3)?,
            edition: r.get(4)?,
            rule_status: r.get(5)?,
            rules_json: r.get(6)?,
            is_active: r.get::<_, i64>(7)? == 1,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn score_to_ug_nine_point(score_x100: i64) -> (&'static str, i64) {
    match score_x100 {
        9000..=10000 => ("D1", 1),
        8000..=8999 => ("D2", 2),
        7000..=7999 => ("C3", 3),
        6000..=6999 => ("C4", 4),
        5500..=5999 => ("C5", 5),
        5000..=5499 => ("C6", 6),
        4500..=4999 => ("P7", 7),
        4000..=4499 => ("P8", 8),
        _ => ("F9", 9),
    }
}

pub fn evaluate_ug_ple(subject_scores: &[(String, i64)]) -> PleResult {
    let mut subject_grades = Vec::with_capacity(subject_scores.len());
    let mut total = 0i64;
    for (name, score_x100) in subject_scores {
        let (label, pts) = score_to_ug_nine_point(*score_x100);
        total += pts;
        subject_grades.push((name.clone(), label.to_string(), pts));
    }
    let division = match total {
        4..=12 => "Division 1",
        13..=23 => "Division 2",
        24..=29 => "Division 3",
        30..=34 => "Division 4",
        _ => "Ungraded",
    };
    PleResult {
        total_aggregate: total,
        division: division.to_string(),
        subject_grades,
    }
}

pub fn evaluate_ug_uce_cbc(ca_score_x100: i64, eoc_score_x100: i64) -> UceCbcResult {
    // 20% CA + 80% EoC rounded half-up in fixed-point integer arithmetic
    let weighted = (ca_score_x100 * 20 + eoc_score_x100 * 80 + 50) / 100;
    let (grade, descriptor) = match weighted {
        8000..=10000 => ("A", "Exceptional"),
        6500..=7999 => ("B", "Outstanding"),
        5000..=6499 => ("C", "Satisfactory"),
        4000..=4999 => ("D", "Basic"),
        _ => ("E", "Elementary"),
    };
    UceCbcResult {
        weighted_score_x100: weighted,
        grade: grade.to_string(),
        descriptor: descriptor.to_string(),
    }
}

pub fn evaluate_ug_uce_legacy(subject_scores: &[(String, i64)]) -> UceLegacyResult {
    let mut graded: Vec<(String, String, i64)> = subject_scores
        .iter()
        .map(|(n, s)| {
            let (lbl, pts) = score_to_ug_nine_point(*s);
            (n.clone(), lbl.to_string(), pts)
        })
        .collect();
    graded.sort_by_key(|item| item.2);
    let best_eight: i64 = graded.iter().take(8).map(|item| item.2).sum();

    let eng_pts = graded
        .iter()
        .find(|(n, _, _)| n.eq_ignore_ascii_case("English"))
        .map(|x| x.2)
        .unwrap_or(9);
    let math_pts = graded
        .iter()
        .find(|(n, _, _)| n.eq_ignore_ascii_case("Mathematics"))
        .map(|x| x.2)
        .unwrap_or(9);

    let division = if best_eight <= 32 && eng_pts <= 6 && math_pts <= 8 {
        "Division 1"
    } else if best_eight <= 45 && eng_pts <= 6 {
        "Division 2"
    } else if best_eight <= 58 {
        "Division 3"
    } else if best_eight <= 68 {
        "Division 4"
    } else {
        "Ungraded"
    };

    UceLegacyResult {
        best_eight_aggregate: best_eight,
        division: division.to_string(),
        subject_grades: graded,
    }
}

pub fn evaluate_ug_uace(principals_x100: &[i64], gp_x100: i64, sub_x100: i64) -> UaceResult {
    let mut principal_grades = Vec::new();
    let mut total_points = 0i64;
    for score in principals_x100.iter().take(3) {
        let (lbl, pts) = match *score {
            8000..=10000 => ("A", 6),
            7000..=7999 => ("B", 5),
            6000..=6999 => ("C", 4),
            5000..=5999 => ("D", 3),
            4500..=4999 => ("E", 2),
            4000..=4499 => ("O", 1),
            _ => ("F", 0),
        };
        principal_grades.push(lbl.to_string());
        total_points += pts;
    }
    let gp_points = if gp_x100 >= 5000 { 1 } else { 0 };
    let subsidiary_points = if sub_x100 >= 5000 { 1 } else { 0 };
    total_points += gp_points + subsidiary_points;

    UaceResult {
        total_points,
        principal_grades,
        gp_points,
        subsidiary_points,
    }
}

pub fn score_to_higher_ed_grade(score_x100: i64) -> (&'static str, i64) {
    match score_x100 {
        8000..=10000 => ("A", 500),
        7500..=7999 => ("B+", 450),
        7000..=7499 => ("B", 400),
        6500..=6999 => ("C+", 350),
        6000..=6499 => ("C", 300),
        5500..=5999 => ("D+", 250),
        5000..=5499 => ("D", 200),
        _ => ("F", 0),
    }
}

/// Computes weighted GPA (`x100` fixed-point) from `(credit_units_x100, grade_points_x100)` pairs.
pub fn evaluate_higher_ed_gpa(courses: &[(i64, i64)]) -> GpaResult {
    let mut weighted_sum = 0i128;
    let mut total_credits = 0i128;
    for (cu_x100, gp_x100) in courses {
        weighted_sum += (*cu_x100 as i128) * (*gp_x100 as i128);
        total_credits += *cu_x100 as i128;
    }
    if total_credits == 0 {
        return GpaResult {
            gpa_x100: 0,
            total_credits_x100: 0,
            standing: "normal".into(),
        };
    }
    let gpa_x100 = ((weighted_sum + (total_credits / 2)) / total_credits) as i64;
    let standing = if gpa_x100 >= 440 {
        "deans_list"
    } else if gpa_x100 >= 200 {
        "normal"
    } else if gpa_x100 >= 150 {
        "probation"
    } else {
        "discontinued"
    };
    GpaResult {
        gpa_x100,
        total_credits_x100: total_credits as i64,
        standing: standing.to_string(),
    }
}
