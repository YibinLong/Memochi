// APKG file parser

use std::io::Read;
use std::path::Path;
use thiserror::Error;
use zip::ZipArchive;

#[derive(Error, Debug)]
pub enum ApkgError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Zip error: {0}")]
    Zip(#[from] zip::result::ZipError),
    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("Invalid APKG format: {0}")]
    InvalidFormat(String),
    #[error("Database error: {0}")]
    Database(String),
}

pub type ApkgResult<T> = Result<T, ApkgError>;

/// Parsed APKG data
#[derive(Debug)]
pub struct ApkgData {
    pub decks: Vec<ApkgDeck>,
    pub cards: Vec<ApkgCard>,
    pub media: Vec<ApkgMedia>,
}

#[derive(Debug)]
pub struct ApkgDeck {
    pub id: i64,
    pub name: String,
}

#[derive(Debug)]
pub struct ApkgCard {
    pub deck_id: i64,
    pub front: String,
    pub back: String,
}

#[derive(Debug)]
pub struct ApkgMedia {
    pub filename: String,
    pub data: Vec<u8>,
}

/// Parse an APKG file
pub fn parse_apkg<P: AsRef<Path>>(path: P) -> ApkgResult<ApkgData> {
    let file = std::fs::File::open(path)?;
    let mut archive = ZipArchive::new(file)?;

    // APKG files contain:
    // - collection.anki2 or collection.anki21 (SQLite database)
    // - media (JSON mapping of numeric filenames to original names)
    // - 0, 1, 2... (media files)

    let mut collection_data = Vec::new();
    let mut media_map: serde_json::Value = serde_json::Value::Null;
    let mut media_files: Vec<(String, Vec<u8>)> = Vec::new();

    for i in 0..archive.len() {
        let mut file = archive.by_index(i)?;
        let name = file.name().to_string();

        if name == "collection.anki2" || name == "collection.anki21" {
            file.read_to_end(&mut collection_data)?;
        } else if name == "media" {
            let mut media_json = String::new();
            file.read_to_string(&mut media_json)?;
            media_map = serde_json::from_str(&media_json)?;
        } else if name.chars().all(|c| c.is_ascii_digit()) {
            let mut data = Vec::new();
            file.read_to_end(&mut data)?;
            media_files.push((name, data));
        }
    }

    // Parse the collection database
    // For now, return a placeholder - full implementation will be done later
    Ok(ApkgData {
        decks: Vec::new(),
        cards: Vec::new(),
        media: Vec::new(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_nonexistent_file() {
        let result = parse_apkg("nonexistent.apkg");
        assert!(result.is_err());
    }
}
