use serde::Serialize;
use std::collections::BTreeMap;
use thiserror::Error;

#[derive(Debug, Clone, Serialize)]
pub struct EmpErrorPayload {
    pub code: String,
    pub message: String,
    pub user_action: String,
    pub field_errors: BTreeMap<String, String>,
}

#[derive(Debug, Error)]
pub enum EmpError {
    #[error("{message}")]
    Validation {
        message: String,
        user_action: String,
        field_errors: BTreeMap<String, String>,
    },

    #[error("{message}")]
    Unauthorized { message: String, user_action: String },

    #[error("{message}")]
    Forbidden { message: String, user_action: String },

    #[error("{message}")]
    NotFound { message: String },

    #[error("{message}")]
    Conflict { message: String, user_action: String },

    #[error("Database migration failed and was rolled back: {message}")]
    MigrationRolledBack { message: String, user_action: String },

    #[error("Database integrity check failed: {message}")]
    IntegrityFailure { message: String, user_action: String },

    #[error("Database error: {0}")]
    Database(#[from] rusqlite::Error),

    #[error("Filesystem error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Archive error: {0}")]
    Zip(#[from] zip::result::ZipError),

    #[error("Serialization error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("CSV error: {0}")]
    Csv(#[from] csv::Error),

    #[error("Internal error: {0}")]
    Internal(String),
}

impl EmpError {
    pub fn validation(message: impl Into<String>) -> Self {
        Self::Validation {
            message: message.into(),
            user_action: "Check the highlighted fields and try again.".into(),
            field_errors: BTreeMap::new(),
        }
    }

    pub fn validation_field(
        field: impl Into<String>,
        field_msg: impl Into<String>,
        message: impl Into<String>,
    ) -> Self {
        let mut field_errors = BTreeMap::new();
        field_errors.insert(field.into(), field_msg.into());
        Self::Validation {
            message: message.into(),
            user_action: "Correct the invalid input and retry.".into(),
            field_errors,
        }
    }

    pub fn unauthorized(message: impl Into<String>, user_action: impl Into<String>) -> Self {
        Self::Unauthorized {
            message: message.into(),
            user_action: user_action.into(),
        }
    }

    pub fn forbidden(message: impl Into<String>) -> Self {
        Self::Forbidden {
            message: message.into(),
            user_action: "Sign in with an account that holds the required role permission.".into(),
        }
    }

    pub fn not_found(entity: impl Into<String>, id: impl Into<String>) -> Self {
        Self::NotFound {
            message: format!("{} '{}' was not found.", entity.into(), id.into()),
        }
    }

    pub fn conflict(message: impl Into<String>) -> Self {
        Self::Conflict {
            message: message.into(),
            user_action: "Choose a different value or review the existing record.".into(),
        }
    }

    pub fn to_payload(&self) -> EmpErrorPayload {
        match self {
            Self::Validation {
                message,
                user_action,
                field_errors,
            } => EmpErrorPayload {
                code: "VALIDATION_ERROR".into(),
                message: message.clone(),
                user_action: user_action.clone(),
                field_errors: field_errors.clone(),
            },
            Self::Unauthorized {
                message,
                user_action,
            } => EmpErrorPayload {
                code: "UNAUTHORIZED".into(),
                message: message.clone(),
                user_action: user_action.clone(),
                field_errors: BTreeMap::new(),
            },
            Self::Forbidden {
                message,
                user_action,
            } => EmpErrorPayload {
                code: "FORBIDDEN".into(),
                message: message.clone(),
                user_action: user_action.clone(),
                field_errors: BTreeMap::new(),
            },
            Self::NotFound { message } => EmpErrorPayload {
                code: "NOT_FOUND".into(),
                message: message.clone(),
                user_action: "Refresh the view and verify the record still exists.".into(),
                field_errors: BTreeMap::new(),
            },
            Self::Conflict {
                message,
                user_action,
            } => EmpErrorPayload {
                code: "CONFLICT".into(),
                message: message.clone(),
                user_action: user_action.clone(),
                field_errors: BTreeMap::new(),
            },
            Self::MigrationRolledBack {
                message,
                user_action,
            } => EmpErrorPayload {
                code: "MIGRATION_ROLLED_BACK".into(),
                message: message.clone(),
                user_action: user_action.clone(),
                field_errors: BTreeMap::new(),
            },
            Self::IntegrityFailure {
                message,
                user_action,
            } => EmpErrorPayload {
                code: "INTEGRITY_FAILURE".into(),
                message: message.clone(),
                user_action: user_action.clone(),
                field_errors: BTreeMap::new(),
            },
            Self::Database(err) => EmpErrorPayload {
                code: "DATABASE_ERROR".into(),
                message: err.to_string(),
                user_action: "Retry the operation or check database integrity in Backups.".into(),
                field_errors: BTreeMap::new(),
            },
            Self::Io(err) => EmpErrorPayload {
                code: "FILESYSTEM_ERROR".into(),
                message: err.to_string(),
                user_action: "Ensure SchoolData is writable and has sufficient disk space.".into(),
                field_errors: BTreeMap::new(),
            },
            Self::Zip(err) => EmpErrorPayload {
                code: "ARCHIVE_ERROR".into(),
                message: err.to_string(),
                user_action: "Verify the backup or export archive file is valid and complete.".into(),
                field_errors: BTreeMap::new(),
            },
            Self::Json(err) => EmpErrorPayload {
                code: "SERIALIZATION_ERROR".into(),
                message: err.to_string(),
                user_action: "Report this diagnostic message to technical support.".into(),
                field_errors: BTreeMap::new(),
            },
            Self::Csv(err) => EmpErrorPayload {
                code: "CSV_ERROR".into(),
                message: err.to_string(),
                user_action: "Verify disk space and export permissions.".into(),
                field_errors: BTreeMap::new(),
            },
            Self::Internal(msg) => EmpErrorPayload {
                code: "INTERNAL_ERROR".into(),
                message: msg.clone(),
                user_action: "Export support logs and contact technical support if this persists."
                    .into(),
                field_errors: BTreeMap::new(),
            },
        }
    }
}

impl Serialize for EmpError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        self.to_payload().serialize(serializer)
    }
}

pub type EmpResult<T> = Result<T, EmpError>;
