use crate::error::{EmpError, EmpResult};
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};

pub const DOCUMENT_CATEGORIES: &[&str] = &[
    "student_photos",
    "certificates",
    "receipts",
    "attachments",
];

pub const VALID_EDITIONS: &[&str] = &[
    "early_childhood",
    "primary",
    "secondary",
    "higher_ed",
    "institution_suite",
];

pub fn detect_exe_bundled_edition() -> Option<String> {
    if let Ok(env_ed) = std::env::var("EMP_BUNDLED_EDITION") {
        let trimmed = env_ed.trim();
        if VALID_EDITIONS.contains(&trimmed) {
            return Some(trimmed.to_string());
        }
    }
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(dir) = exe_path.parent() {
            let lock_path = dir.join("edition.lock");
            if let Ok(contents) = fs::read_to_string(lock_path) {
                let trimmed = contents.trim();
                if VALID_EDITIONS.contains(&trimmed) {
                    return Some(trimmed.to_string());
                }
            }
        }
    }
    None
}

#[derive(Debug, Clone)]
pub struct SchoolDataPaths {
    pub root: PathBuf,
}

impl SchoolDataPaths {
    pub fn new(root: PathBuf) -> Self {
        Self { root }
    }

    pub fn default_root() -> PathBuf {
        let folder = match detect_exe_bundled_edition() {
            Some(ed) => format!("SchoolData-{ed}"),
            None => "SchoolData".to_string(),
        };
        if let Some(base) = dirs::data_local_dir() {
            base.join("EMP").join(folder)
        } else {
            PathBuf::from(folder)
        }
    }

    pub fn bundled_edition(&self) -> Option<String> {
        let root_lock = self.root.join("edition.lock");
        if let Ok(contents) = fs::read_to_string(root_lock) {
            let trimmed = contents.trim();
            if VALID_EDITIONS.contains(&trimmed) {
                return Some(trimmed.to_string());
            }
        }
        detect_exe_bundled_edition()
    }

    pub fn admin_recovery_hash_file(&self) -> PathBuf {
        self.database_dir().join("admin_recovery.hash")
    }

    pub fn database_dir(&self) -> PathBuf {
        self.root.join("database")
    }

    pub fn db_file(&self) -> PathBuf {
        self.database_dir().join("school.db")
    }

    pub fn documents_dir(&self) -> PathBuf {
        self.root.join("documents")
    }

    pub fn document_category_dir(&self, category: &str) -> EmpResult<PathBuf> {
        if !DOCUMENT_CATEGORIES.contains(&category) {
            return Err(EmpError::validation(format!(
                "Invalid document category: {category}"
            )));
        }
        Ok(self.documents_dir().join(category))
    }

    pub fn backups_dir(&self) -> PathBuf {
        self.root.join("backups")
    }

    pub fn backup_tier_dir(&self, tier: &str) -> EmpResult<PathBuf> {
        match tier {
            "daily" | "weekly" | "monthly" | "pre_migration" => {
                Ok(self.backups_dir().join(tier))
            }
            "manual" => Ok(self.backups_dir().join("daily")),
            _ => Err(EmpError::validation(format!(
                "Invalid local backup tier: {tier}"
            ))),
        }
    }

    pub fn exports_dir(&self) -> PathBuf {
        self.root.join("exports")
    }

    pub fn logs_dir(&self) -> PathBuf {
        self.root.join("logs")
    }

    pub fn updates_dir(&self) -> PathBuf {
        self.root.join("updates")
    }

    pub fn updates_staging_dir(&self) -> PathBuf {
        self.updates_dir().join("staging")
    }

    pub fn updates_quarantine_dir(&self) -> PathBuf {
        self.updates_dir().join("quarantine")
    }

    pub fn pending_install_file(&self) -> PathBuf {
        self.updates_dir().join("pending_install.json")
    }

    pub fn ensure_dirs(&self) -> EmpResult<()> {
        fs::create_dir_all(self.database_dir())?;
        for cat in DOCUMENT_CATEGORIES {
            fs::create_dir_all(self.documents_dir().join(cat))?;
        }
        for sub in ["daily", "weekly", "monthly", "pre_migration"] {
            fs::create_dir_all(self.backups_dir().join(sub))?;
        }
        fs::create_dir_all(self.exports_dir())?;
        fs::create_dir_all(self.logs_dir())?;
        fs::create_dir_all(self.updates_staging_dir())?;
        fs::create_dir_all(self.updates_quarantine_dir())?;
        Ok(())
    }

    /// Resolves a safe single-component filename inside `SchoolData/documents/<category>/`,
    /// rejecting path traversal (`..`), slashes, drive prefixes, and symlink escapes.
    pub fn safe_document_path(&self, category: &str, file_name: &str) -> EmpResult<PathBuf> {
        let cat_dir = self.document_category_dir(category)?;
        if file_name.is_empty()
            || file_name.contains('/')
            || file_name.contains('\\')
            || file_name.contains('\0')
        {
            return Err(EmpError::validation(
                "Document file name contains disallowed path characters",
            ));
        }

        let candidate = Path::new(file_name);
        let mut components = candidate.components();
        match (components.next(), components.next()) {
            (Some(Component::Normal(_)), None) => {}
            _ => {
                return Err(EmpError::validation(
                    "Document file name must be a plain filename without traversal",
                ));
            }
        }

        fs::create_dir_all(&cat_dir)?;
        let canonical_base = fs::canonicalize(&cat_dir)?;
        let joined = canonical_base.join(file_name);
        if joined.exists() {
            let meta = fs::symlink_metadata(&joined)?;
            if meta.file_type().is_symlink() {
                return Err(EmpError::validation("Symlinks are not permitted in SchoolData"));
            }
        }
        Ok(joined)
    }

    pub fn installation_id_file(&self) -> PathBuf {
        self.root.join("installation.id")
    }
}

pub fn atomic_write(target: &Path, bytes: &[u8]) -> EmpResult<()> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    let tmp_name = format!(
        "{}.tmp.{}",
        target
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("file"),
        uuid::Uuid::now_v7()
    );
    let tmp_path = target.with_file_name(tmp_name);
    {
        let mut f = File::create(&tmp_path)?;
        f.write_all(bytes)?;
        f.sync_all()?;
    }
    if target.exists() {
        let _ = fs::remove_file(target);
    }
    fs::rename(&tmp_path, target)?;
    Ok(())
}

pub fn sha256_bytes(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

pub fn sha256_file(path: &Path) -> EmpResult<String> {
    let mut f = File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = f.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}
