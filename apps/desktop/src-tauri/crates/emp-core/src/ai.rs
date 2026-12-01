use crate::audit::record_audit_event;
use crate::auth::AuthSession;
use crate::error::{EmpError, EmpResult};
use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::time::Duration;

#[derive(Debug, Clone, Deserialize)]
pub struct PrepareAiInput {
    pub agent_code: String,
    pub edition_domain: String,
    pub prompt: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ExecuteAiInput {
    pub agent_code: String,
    pub edition_domain: String,
    pub prompt: String,
    pub user_consented: bool,
    pub child_privacy_acknowledged: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct PreparedAiPreview {
    pub agent_code: String,
    pub edition_domain: String,
    pub redacted_prompt: String,
    pub redaction_count: usize,
    pub structured_context_json: Value,
    pub estimated_credits: i64,
    pub requires_ec_acknowledgement: bool,
    pub data_disclosure_summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiQueryResultView {
    pub response_text: String,
    pub ai_generated_advisory: bool,
    pub credits_charged: i64,
    pub credits_remaining: i64,
    pub model_tier: String,
    pub model_used: String,
    pub retrieved_sources: Vec<String>,
}

/// Provider abstraction (AI-007): routes via Laravel Cloud AI Gateway in v1.0,
/// ready for optional local-model backend implementation post-Phase 7.
pub trait AiBackend {
    fn execute_gateway_query(
        &self,
        api_base_url: &str,
        jwt: &str,
        preview: &PreparedAiPreview,
        user_consented: bool,
        child_privacy_acknowledged: bool,
    ) -> EmpResult<AiQueryResultView>;
}

pub struct CloudGatewayAiBackend;

impl AiBackend for CloudGatewayAiBackend {
    fn execute_gateway_query(
        &self,
        api_base_url: &str,
        jwt: &str,
        preview: &PreparedAiPreview,
        user_consented: bool,
        child_privacy_acknowledged: bool,
    ) -> EmpResult<AiQueryResultView> {
        let client = reqwest::blocking::Client::builder()
            .timeout(Duration::from_secs(25))
            .build()
            .map_err(|e| EmpError::Internal(format!("HTTP client error: {e}")))?;

        let body = json!({
            "agent_code": preview.agent_code,
            "edition_domain": preview.edition_domain,
            "prompt": preview.redacted_prompt,
            "structured_context_json": preview.structured_context_json,
            "user_consented": user_consented,
            "child_privacy_acknowledged": child_privacy_acknowledged,
        });

        let resp = client
            .post(format!("{api_base_url}/api/v1/ai/query"))
            .bearer_auth(jwt)
            .header("Idempotency-Key", uuid::Uuid::now_v7().to_string())
            .json(&body)
            .send()
            .map_err(|e| EmpError::validation(format!("Unable to reach AI Gateway: {e}")))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let text = resp.text().unwrap_or_default();
            return Err(EmpError::validation(format!(
                "AI Gateway rejected request (HTTP {status}): {text}"
            )));
        }

        let res: AiQueryResultView = resp
            .json()
            .map_err(|e| EmpError::validation(format!("Invalid AI Gateway JSON response: {e}")))?;
        if !res.ai_generated_advisory {
            return Err(EmpError::Internal(
                "AI Gateway response missing mandatory ai_generated_advisory advisory flag.".into(),
            ));
        }
        Ok(res)
    }
}

pub fn check_local_agent_permission(session: &AuthSession, agent_code: &str) -> EmpResult<()> {
    let has = |perm: &str| session.permissions.iter().any(|p| p == perm);
    let permitted = match agent_code {
        "academic" | "teaching" => has("students.read"),
        "finance" => has("finance.read"),
        "reporting" => has("audit.read") || has("institution.manage"),
        "admin" | "communication" => true,
        other => {
            return Err(EmpError::validation(format!("Unsupported AI agent: {other}")));
        }
    };

    if !permitted {
        return Err(EmpError::Forbidden {
            message: format!(
                "Role(s) [{}] do not have local permission for the '{agent_code}' AI agent.",
                session.roles.join(", ")
            ),
            user_action: "Ask an administrator to grant module permissions or choose another agent.".into(),
        });
    }
    Ok(())
}

/// Replaces known student/guardian names, phone numbers, and emails with ephemeral tokens (PRD §13.6).
pub fn pseudonymise_text_and_names(input: &str, sensitive_names: &[String]) -> (String, usize) {
    let mut text = input.to_string();
    let mut redactions = 0usize;

    let mut names: Vec<String> = sensitive_names
        .iter()
        .map(|s| s.trim().to_string())
        .filter(|s| s.len() >= 3)
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    names.sort_by_key(|b| std::cmp::Reverse(b.len()));

    let mut token_idx = 1usize;
    for name in names {
        let lower_text = text.to_ascii_lowercase();
        let lower_name = name.to_ascii_lowercase();
        if lower_text.contains(&lower_name) {
            let token = format!("[STUDENT_{token_idx:02}]");
            let mut next = String::with_capacity(text.len());
            let mut cursor = 0usize;
            while let Some(pos) = text[cursor..].to_ascii_lowercase().find(&lower_name) {
                next.push_str(&text[cursor..cursor + pos]);
                next.push_str(&token);
                cursor += pos + name.len();
                redactions += 1;
            }
            next.push_str(&text[cursor..]);
            text = next;
            token_idx += 1;
        }
    }

    // Mask email addresses and long phone numbers token-by-token
    let mut cleaned_tokens = Vec::new();
    for raw_tok in text.split_whitespace() {
        let trimmed = raw_tok.trim_matches(|c: char| matches!(c, ',' | '.' | ';' | ':'));
        if trimmed.contains('@') && trimmed.contains('.') {
            cleaned_tokens.push("[EMAIL_REDACTED]".to_string());
            redactions += 1;
            continue;
        }
        let digit_count = trimmed.chars().filter(|c| c.is_ascii_digit()).count();
        if digit_count >= 9
            && trimmed
                .chars()
                .all(|c| c.is_ascii_digit() || matches!(c, '+' | '-' | '(' | ')'))
        {
            cleaned_tokens.push("[PHONE_REDACTED]".to_string());
            redactions += 1;
            continue;
        }
        cleaned_tokens.push(raw_tok.to_string());
    }

    (cleaned_tokens.join(" "), redactions)
}

fn collect_known_person_names(conn: &Connection) -> EmpResult<Vec<String>> {
    let mut out = Vec::new();
    let mut st = conn.prepare(
        "SELECT first_name, last_name FROM students WHERE deleted_at IS NULL LIMIT 500",
    )?;
    let rows = st.query_map([], |r| {
        let f: String = r.get(0)?;
        let l: String = r.get(1)?;
        Ok((f, l))
    })?;
    for row in rows {
        let (f, l) = row?;
        out.push(format!("{f} {l}"));
        out.push(f);
        out.push(l);
    }
    Ok(out)
}

fn build_deterministic_context(conn: &Connection, agent_code: &str, domain: &str) -> EmpResult<Value> {
    match agent_code {
        "finance" => {
            let billed: i64 = conn.query_row(
                "SELECT COALESCE(SUM(total_minor), 0) FROM invoices WHERE status != 'void' AND deleted_at IS NULL",
                [],
                |r| r.get(0),
            )?;
            let collected: i64 = conn.query_row(
                "SELECT COALESCE(SUM(amount_minor), 0) FROM payments WHERE status = 'posted' AND deleted_at IS NULL",
                [],
                |r| r.get(0),
            )?;
            Ok(json!({
                "edition_domain": domain,
                "total_billed_minor": billed,
                "total_collected_minor": collected,
                "outstanding_minor": (billed - collected).max(0),
                "currency": "UGX",
            }))
        }
        "academic" | "teaching" => {
            let students: i64 = conn.query_row(
                "SELECT COUNT(*) FROM students WHERE status = 'active' AND deleted_at IS NULL",
                [],
                |r| r.get(0),
            )?;
            let assessments: i64 = conn.query_row(
                "SELECT COUNT(*) FROM assessments WHERE deleted_at IS NULL",
                [],
                |r| r.get(0),
            )?;
            let avg_x100: f64 = conn
                .query_row(
                    "SELECT COALESCE(AVG(raw_score_x100), 0.0) FROM assessment_results WHERE raw_score_x100 IS NOT NULL AND deleted_at IS NULL",
                    [],
                    |r| r.get(0),
                )
                .unwrap_or(0.0);
            Ok(json!({
                "edition_domain": domain,
                "active_students": students,
                "assessments_count": assessments,
                "mean_score_percent": (avg_x100 / 100.0),
            }))
        }
        _ => {
            let students: i64 = conn.query_row(
                "SELECT COUNT(*) FROM students WHERE status = 'active' AND deleted_at IS NULL",
                [],
                |r| r.get(0),
            )?;
            let classes: i64 = conn.query_row(
                "SELECT COUNT(*) FROM classes WHERE deleted_at IS NULL",
                [],
                |r| r.get(0),
            )?;
            Ok(json!({
                "edition_domain": domain,
                "active_students": students,
                "classes_count": classes,
            }))
        }
    }
}

pub fn prepare_ai_request(
    conn: &Connection,
    session: &AuthSession,
    input: &PrepareAiInput,
) -> EmpResult<PreparedAiPreview> {
    if !matches!(
        input.edition_domain.as_str(),
        "early_childhood" | "primary" | "secondary" | "higher_ed"
    ) {
        return Err(EmpError::validation(
            "Edition domain must be one of early_childhood, primary, secondary, higher_ed.",
        ));
    }
    if input.prompt.trim().is_empty() {
        return Err(EmpError::validation("Prompt cannot be empty."));
    }

    // Step 1: Local RBAC gate before reading any domain metrics
    check_local_agent_permission(session, &input.agent_code)?;

    // Step 2: Deterministic aggregates + local PII pseudonymisation
    let names = collect_known_person_names(conn)?;
    let (redacted_prompt, redaction_count) = pseudonymise_text_and_names(&input.prompt, &names);
    let structured_context_json =
        build_deterministic_context(conn, &input.agent_code, &input.edition_domain)?;

    let base_weight = match input.agent_code.as_str() {
        "communication" | "admin" => 2,
        "teaching" => 3,
        "academic" | "finance" => 4,
        _ => 5,
    };
    let chars = redacted_prompt.len() + structured_context_json.to_string().len();
    let estimated_credits = (base_weight + ((chars as i64 + 799) / 800) - 1).max(base_weight);

    let requires_ec = input.edition_domain == "early_childhood";
    let disclosure = if requires_ec {
        format!(
            "Agent '{}' will send only pseudonymised text ({} PII redaction(s)) and aggregate counts; Early Childhood strict privacy acknowledgement required.",
            input.agent_code, redaction_count
        )
    } else {
        format!(
            "Agent '{}' will send only pseudonymised text ({} PII redaction(s)) and verified aggregate metrics (no raw student/guardian tables).",
            input.agent_code, redaction_count
        )
    };

    Ok(PreparedAiPreview {
        agent_code: input.agent_code.clone(),
        edition_domain: input.edition_domain.clone(),
        redacted_prompt,
        redaction_count,
        structured_context_json,
        estimated_credits,
        requires_ec_acknowledgement: requires_ec,
        data_disclosure_summary: disclosure,
    })
}

fn load_gateway_creds(conn: &Connection) -> EmpResult<(String, String)> {
    let row: Option<(String, String)> = conn
        .query_row(
            "SELECT api_base_url, COALESCE(installation_jwt, '') FROM cloud_sync_state LIMIT 1",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
    let Some((url, jwt)) = row else {
        return Err(EmpError::validation(
            "Cloud Gateway URL and Installation JWT are not configured yet (open Cloud & Sync to connect).",
        ));
    };
    if jwt.trim().is_empty() {
        return Err(EmpError::validation(
            "Installation JWT is missing. Configure Cloud Gateway connection before querying AI.",
        ));
    }
    Ok((url, jwt))
}

pub fn execute_ai_query(
    conn: &Connection,
    session: &AuthSession,
    origin_installation_id: &str,
    input: &ExecuteAiInput,
) -> EmpResult<AiQueryResultView> {
    if !input.user_consented {
        return Err(EmpError::validation(
            "Explicit user consent is required before sending pseudonymised data to Cloud AI.",
        ));
    }
    if input.edition_domain == "early_childhood" && !input.child_privacy_acknowledged {
        return Err(EmpError::validation(
            "Early Childhood queries require explicit child-data minimisation acknowledgement.",
        ));
    }

    let preview = prepare_ai_request(
        conn,
        session,
        &PrepareAiInput {
            agent_code: input.agent_code.clone(),
            edition_domain: input.edition_domain.clone(),
            prompt: input.prompt.clone(),
        },
    )?;

    let (base, jwt) = load_gateway_creds(conn)?;
    let backend = CloudGatewayAiBackend;
    let res = backend.execute_gateway_query(
        &base,
        &jwt,
        &preview,
        input.user_consented,
        input.child_privacy_acknowledged,
    )?;

    record_audit_event(
        conn,
        &session.institution_id,
        Some(&session.user_id),
        &session.username,
        "export",
        "ai_gateway_query",
        None,
        &json!({
            "agent_code": input.agent_code,
            "edition_domain": input.edition_domain,
            "redaction_count": preview.redaction_count,
            "credits_charged": res.credits_charged,
            "model_used": res.model_used,
        }),
        origin_installation_id,
    )?;

    Ok(res)
}

pub fn get_ai_balance(conn: &Connection) -> EmpResult<Value> {
    let (base, jwt) = load_gateway_creds(conn)?;
    let resp = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| EmpError::Internal(format!("HTTP error: {e}")))?
        .get(format!("{base}/api/v1/ai/credits/balance"))
        .bearer_auth(&jwt)
        .send()
        .map_err(|e| EmpError::validation(format!("Unable to reach AI Gateway: {e}")))?;
    if !resp.status().is_success() {
        let st = resp.status();
        let text = resp.text().unwrap_or_default();
        return Err(EmpError::validation(format!(
            "Failed fetching AI credit balance (HTTP {st}): {text}"
        )));
    }
    resp.json::<Value>()
        .map_err(|e| EmpError::validation(format!("Invalid balance JSON: {e}")))
}

pub fn list_ai_usage(conn: &Connection) -> EmpResult<Value> {
    let (base, jwt) = load_gateway_creds(conn)?;
    let resp = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| EmpError::Internal(format!("HTTP error: {e}")))?
        .get(format!("{base}/api/v1/ai/usage"))
        .bearer_auth(&jwt)
        .send()
        .map_err(|e| EmpError::validation(format!("Unable to reach AI Gateway: {e}")))?;
    if !resp.status().is_success() {
        let st = resp.status();
        let text = resp.text().unwrap_or_default();
        return Err(EmpError::validation(format!(
            "Failed fetching AI usage ledger (HTTP {st}): {text}"
        )));
    }
    resp.json::<Value>()
        .map_err(|e| EmpError::validation(format!("Invalid usage JSON: {e}")))
}

pub fn index_ai_knowledge_doc(
    conn: &Connection,
    title: &str,
    edition_domain: &str,
    content: &str,
) -> EmpResult<Value> {
    let (base, jwt) = load_gateway_creds(conn)?;
    let resp = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| EmpError::Internal(format!("HTTP error: {e}")))?
        .post(format!("{base}/api/v1/ai/knowledge"))
        .bearer_auth(&jwt)
        .json(&json!({
            "document_title": title,
            "edition_domain": edition_domain,
            "content": content,
        }))
        .send()
        .map_err(|e| EmpError::validation(format!("Unable to reach AI Gateway: {e}")))?;
    if !resp.status().is_success() {
        let st = resp.status();
        let text = resp.text().unwrap_or_default();
        return Err(EmpError::validation(format!(
            "Knowledge indexing failed (HTTP {st}): {text}"
        )));
    }
    resp.json::<Value>()
        .map_err(|e| EmpError::validation(format!("Invalid knowledge JSON: {e}")))
}
