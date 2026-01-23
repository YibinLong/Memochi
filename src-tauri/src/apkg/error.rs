// APKG error types

use thiserror::Error;

/// Error types for APKG operations
#[derive(Error, Debug)]
pub enum ApkgError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("ZIP error: {0}")]
    Zip(#[from] zip::result::ZipError),

    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("SQLite error: {0}")]
    Sqlite(#[from] rusqlite::Error),

    #[error("Invalid APKG format: {0}")]
    InvalidFormat(String),

    #[error("Missing file in APKG: {0}")]
    MissingFile(String),

    #[error("Conversion error: {0}")]
    ConversionError(String),

    #[error("Database error: {0}")]
    Database(String),

    #[error("Template parse error: {0}")]
    TemplateError(String),

    #[error("Media error: {0}")]
    MediaError(String),
}

impl From<&str> for ApkgError {
    fn from(s: &str) -> Self {
        ApkgError::InvalidFormat(s.to_string())
    }
}

impl From<String> for ApkgError {
    fn from(s: String) -> Self {
        ApkgError::InvalidFormat(s)
    }
}

pub type ApkgResult<T> = Result<T, ApkgError>;
