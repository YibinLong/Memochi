// Import/Export command handlers
// Story 12.2: Data Safety - Includes automatic backup before destructive operations

use serde::{Deserialize, Serialize};
use std::path::Path;

use crate::apkg::{
    exporter::{collect_export_data, export_apkg_full, ExportOptions, ExportStats},
    parser::{parse_apkg_full, import_to_memochi, ImportStats},
};
use crate::csv_import::{
    self, CsvConfig, CsvImportOptions, CsvImportResult as CsvImportResultInternal, CsvPreview,
    DuplicateMode, FieldMapping,
};
use crate::db::backup::{
    create_backup, delete_backup, get_total_backup_size, list_all_backups, restore_from_backup,
    BackupInfo, BackupType,
};
use crate::db::connection::create_connection;

// ============================================================================
// Types
// ============================================================================

/// Result of an import operation
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub note_types_imported: u32,
    pub decks_imported: u32,
    pub notes_imported: u32,
    pub cards_imported: u32,
    pub media_imported: u32,
    pub reviews_imported: u32,
    pub errors: Vec<String>,
    pub warnings: Vec<String>,
}

impl From<ImportStats> for ImportResult {
    fn from(stats: ImportStats) -> Self {
        Self {
            note_types_imported: stats.note_types_imported,
            decks_imported: stats.decks_imported,
            notes_imported: stats.notes_imported,
            cards_imported: stats.cards_imported,
            media_imported: stats.media_imported,
            reviews_imported: stats.reviews_imported,
            errors: stats.errors,
            warnings: stats.warnings,
        }
    }
}

/// Result of an export operation
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub note_types_exported: u32,
    pub decks_exported: u32,
    pub notes_exported: u32,
    pub cards_exported: u32,
    pub media_exported: u32,
    pub reviews_exported: u32,
    pub file_size_bytes: u64,
    pub errors: Vec<String>,
    pub warnings: Vec<String>,
}

impl From<ExportStats> for ExportResult {
    fn from(stats: ExportStats) -> Self {
        Self {
            note_types_exported: stats.note_types_exported,
            decks_exported: stats.decks_exported,
            notes_exported: stats.notes_exported,
            cards_exported: stats.cards_exported,
            media_exported: stats.media_exported,
            reviews_exported: stats.reviews_exported,
            file_size_bytes: stats.file_size_bytes,
            errors: stats.errors,
            warnings: stats.warnings,
        }
    }
}

/// Export request parameters
#[derive(Debug, Serialize, Deserialize)]
pub struct ExportRequest {
    /// Path to save the .apkg file
    pub path: String,
    /// Deck IDs to export (None = all decks)
    pub deck_ids: Option<Vec<i64>>,
    /// Include scheduling data (due dates, intervals, ease factors)
    #[serde(default = "default_true")]
    pub include_scheduling: bool,
    /// Include review history
    #[serde(default)]
    pub include_reviews: bool,
    /// Include media files
    #[serde(default = "default_true")]
    pub include_media: bool,
}

fn default_true() -> bool {
    true
}

/// Backup result
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BackupResult {
    pub path: String,
    pub size_bytes: u64,
    pub timestamp: String,
    #[serde(default)]
    pub backup_type: String,
}

impl From<BackupInfo> for BackupResult {
    fn from(info: BackupInfo) -> Self {
        Self {
            path: info.path.to_string_lossy().to_string(),
            size_bytes: info.size_bytes,
            timestamp: info.timestamp,
            backup_type: info.backup_type.prefix().to_string(),
        }
    }
}

// ============================================================================
// Commands
// ============================================================================

/// Import an APKG file into Memochi
#[tauri::command]
pub async fn import_apkg(path: String) -> Result<ImportResult, String> {
    // Run the import in a blocking task since it involves SQLite
    tokio::task::spawn_blocking(move || {
        import_apkg_sync(&path)
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))?
}

fn import_apkg_sync(path: &str) -> Result<ImportResult, String> {
    // Create automatic backup before import (destructive operation)
    if let Err(e) = create_backup(BackupType::AutoBeforeImport) {
        eprintln!("[BACKUP] Warning: Failed to create automatic backup before import: {}", e);
        // Continue with import even if backup fails - just warn
    } else {
        eprintln!("[BACKUP] Created automatic backup before APKG import");
    }

    // Parse the APKG file
    let parsed = parse_apkg_full(path).map_err(|e| format!("Failed to parse APKG: {}", e))?;

    // Create database connection
    let conn = create_connection().map_err(|e| format!("Database error: {}", e))?;

    // Import into Memochi database
    let (stats, _mapping) =
        import_to_memochi(&conn, &parsed).map_err(|e| format!("Import failed: {}", e))?;

    Ok(ImportResult::from(stats))
}

/// Export decks to an APKG file
#[tauri::command]
pub async fn export_apkg(request: ExportRequest) -> Result<ExportResult, String> {
    // Run the export in a blocking task
    tokio::task::spawn_blocking(move || {
        export_apkg_sync(&request)
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))?
}

fn export_apkg_sync(request: &ExportRequest) -> Result<ExportResult, String> {
    // Create database connection
    let conn = create_connection().map_err(|e| format!("Database error: {}", e))?;

    // Build export options
    let options = ExportOptions {
        include_scheduling: request.include_scheduling,
        include_reviews: request.include_reviews,
        include_media: request.include_media,
        deck_ids: request.deck_ids.clone(),
    };

    // Collect data to export
    let data = collect_export_data(&conn, &options)
        .map_err(|e| format!("Failed to collect export data: {}", e))?;

    // Export to file
    let stats = export_apkg_full(&request.path, &data, &options)
        .map_err(|e| format!("Export failed: {}", e))?;

    Ok(ExportResult::from(stats))
}

/// Create a backup of the database (manual backup)
#[tauri::command]
pub async fn backup_database() -> Result<BackupResult, String> {
    tokio::task::spawn_blocking(|| backup_database_sync())
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

fn backup_database_sync() -> Result<BackupResult, String> {
    let backup_info = create_backup(BackupType::Manual)?;
    Ok(BackupResult::from(backup_info))
}

/// List available backups
#[tauri::command]
pub async fn list_backups() -> Result<Vec<BackupResult>, String> {
    tokio::task::spawn_blocking(|| list_backups_sync())
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

fn list_backups_sync() -> Result<Vec<BackupResult>, String> {
    let backups = list_all_backups()?;
    Ok(backups.into_iter().map(BackupResult::from).collect())
}

/// Restore from a backup
#[tauri::command]
pub async fn restore_backup(backup_path: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || restore_backup_sync(&backup_path))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

fn restore_backup_sync(backup_path: &str) -> Result<(), String> {
    // Create automatic backup before restore (destructive operation)
    if let Err(e) = create_backup(BackupType::AutoBeforeRestore) {
        eprintln!("[BACKUP] Warning: Failed to create automatic backup before restore: {}", e);
        // Continue with restore even if backup fails
    } else {
        eprintln!("[BACKUP] Created automatic backup before restore");
    }

    let backup = Path::new(backup_path);
    restore_from_backup(backup)
}

/// Delete a specific backup
#[tauri::command]
pub async fn delete_backup_file(backup_path: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        let path = Path::new(&backup_path);
        delete_backup(path)
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))?
}

/// Get total size of all backups in bytes
#[tauri::command]
pub async fn get_backup_total_size() -> Result<u64, String> {
    tokio::task::spawn_blocking(|| get_total_backup_size())
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

/// Get database path for display in settings
#[tauri::command]
pub async fn get_database_path() -> Result<String, String> {
    Ok(crate::db::connection::get_db_path()
        .to_string_lossy()
        .to_string())
}

// ============================================================================
// Legacy compatibility - keeping simple import for backward compatibility
// ============================================================================

/// Legacy import result for backward compatibility
#[derive(Debug, Serialize, Deserialize)]
pub struct LegacyImportResult {
    pub decks_imported: i32,
    pub cards_imported: i32,
}

/// Legacy import command
#[tauri::command]
pub fn import_apkg_legacy(path: String) -> Result<LegacyImportResult, String> {
    use crate::apkg::parse_apkg;
    use crate::db::queries;

    let apkg_data = parse_apkg(&path).map_err(|e| e.to_string())?;
    let conn = create_connection().map_err(|e| e.to_string())?;

    let mut decks_imported = 0;
    let mut cards_imported = 0;

    // Get or create Basic note type (id=1 from migrations)
    let basic_note_type_id = 1i64;

    // Import decks and cards
    for deck in &apkg_data.decks {
        let deck_id = queries::insert_deck(&conn, &deck.name, None).map_err(|e| e.to_string())?;
        decks_imported += 1;

        for card in apkg_data.cards.iter().filter(|c| c.deck_id == deck.id) {
            let fields = vec![card.front.clone(), card.back.clone()];
            let tags: Vec<String> = vec![];

            queries::insert_note(&conn, basic_note_type_id, deck_id, &fields, &tags)
                .map_err(|e| e.to_string())?;
            cards_imported += 1;
        }
    }

    Ok(LegacyImportResult {
        decks_imported,
        cards_imported,
    })
}

/// Legacy export request
#[derive(Debug, Serialize, Deserialize)]
pub struct LegacyExportRequest {
    pub deck_id: i64,
    pub path: String,
}

/// Legacy export command
#[tauri::command]
pub fn export_apkg_legacy(request: LegacyExportRequest) -> Result<(), String> {
    use crate::apkg::export_apkg as apkg_export;
    use crate::db::queries;

    let conn = create_connection().map_err(|e| e.to_string())?;

    // Get deck
    let deck = queries::get_deck_by_id(&conn, request.deck_id)
        .map_err(|e| e.to_string())?
        .ok_or("Deck not found")?;

    // Get cards with content
    let cards = queries::get_cards_by_deck(&conn, request.deck_id).map_err(|e| e.to_string())?;

    let mut card_data: Vec<(String, String)> = Vec::new();
    for card in cards {
        if let Some(card_with_content) =
            queries::get_card_with_content(&conn, card.id).map_err(|e| e.to_string())?
        {
            card_data.push((card_with_content.front, card_with_content.back));
        }
    }

    apkg_export(&request.path, &deck.name, &card_data).map_err(|e| e.to_string())?;

    Ok(())
}

// ============================================================================
// CSV Import Commands
// ============================================================================

/// CSV preview result for frontend
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CsvPreviewResult {
    pub headers: Vec<String>,
    pub preview_rows: Vec<Vec<String>>,
    pub total_rows: usize,
    pub detected_delimiter: String,
}

impl From<CsvPreview> for CsvPreviewResult {
    fn from(preview: CsvPreview) -> Self {
        Self {
            headers: preview.headers,
            preview_rows: preview.preview_rows,
            total_rows: preview.total_rows,
            detected_delimiter: preview.detected_delimiter.to_string(),
        }
    }
}

/// CSV import configuration for frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CsvConfigRequest {
    #[serde(default = "default_true")]
    pub has_header: bool,
    #[serde(default = "default_comma")]
    pub delimiter: String,
}

fn default_comma() -> String {
    ",".to_string()
}

impl From<CsvConfigRequest> for CsvConfig {
    fn from(req: CsvConfigRequest) -> Self {
        Self {
            has_header: req.has_header,
            delimiter: req.delimiter.chars().next().unwrap_or(','),
            quote_char: '"',
        }
    }
}

/// Field mapping request from frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FieldMappingRequest {
    /// CSV column index -> Note field index (None = -1 means ignore)
    pub column_to_field: Vec<i32>,
    /// CSV column index for tags (-1 = no tags column)
    pub tags_column: i32,
}

impl From<FieldMappingRequest> for FieldMapping {
    fn from(req: FieldMappingRequest) -> Self {
        Self {
            column_to_field: req
                .column_to_field
                .iter()
                .map(|&i| if i >= 0 { Some(i as usize) } else { None })
                .collect(),
            tags_column: if req.tags_column >= 0 {
                Some(req.tags_column as usize)
            } else {
                None
            },
        }
    }
}

/// CSV import request from frontend
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CsvImportRequest {
    pub path: String,
    pub config: CsvConfigRequest,
    pub mapping: FieldMappingRequest,
    pub deck_id: i64,
    pub note_type_id: i64,
    /// "importAll", "skipDuplicates", or "updateExisting"
    #[serde(default = "default_duplicate_mode")]
    pub duplicate_mode: String,
    /// Field index for duplicate detection (-1 = first field)
    #[serde(default = "default_dup_field")]
    pub duplicate_field_index: i32,
}

fn default_duplicate_mode() -> String {
    "skipDuplicates".to_string()
}

fn default_dup_field() -> i32 {
    -1
}

/// CSV import result for frontend
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CsvImportResultResponse {
    pub notes_imported: u32,
    pub notes_skipped: u32,
    pub notes_updated: u32,
    pub cards_created: u32,
    pub errors: Vec<String>,
    pub warnings: Vec<String>,
}

impl From<CsvImportResultInternal> for CsvImportResultResponse {
    fn from(result: CsvImportResultInternal) -> Self {
        Self {
            notes_imported: result.notes_imported,
            notes_skipped: result.notes_skipped,
            notes_updated: result.notes_updated,
            cards_created: result.cards_created,
            errors: result.errors,
            warnings: result.warnings,
        }
    }
}

/// Preview a CSV file before import
#[tauri::command]
pub async fn preview_csv(path: String, config: CsvConfigRequest) -> Result<CsvPreviewResult, String> {
    tokio::task::spawn_blocking(move || {
        let csv_config = CsvConfig::from(config);
        let preview = csv_import::parse_csv_preview(&path, &csv_config, 10)?;
        Ok(CsvPreviewResult::from(preview))
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))?
}

/// Import a CSV file into the database
#[tauri::command]
pub async fn import_csv(request: CsvImportRequest) -> Result<CsvImportResultResponse, String> {
    tokio::task::spawn_blocking(move || {
        import_csv_sync(&request)
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))?
}

fn import_csv_sync(request: &CsvImportRequest) -> Result<CsvImportResultResponse, String> {
    let conn = create_connection().map_err(|e| format!("Database error: {}", e))?;

    let duplicate_mode = match request.duplicate_mode.as_str() {
        "importAll" => DuplicateMode::ImportAll,
        "updateExisting" => DuplicateMode::UpdateExisting,
        _ => DuplicateMode::SkipDuplicates,
    };

    let options = CsvImportOptions {
        path: request.path.clone(),
        config: CsvConfig::from(request.config.clone()),
        mapping: FieldMapping::from(request.mapping.clone()),
        deck_id: request.deck_id,
        note_type_id: request.note_type_id,
        duplicate_mode,
        duplicate_field_index: if request.duplicate_field_index >= 0 {
            Some(request.duplicate_field_index as usize)
        } else {
            None
        },
    };

    let result = csv_import::import_csv(&conn, &options)?;
    Ok(CsvImportResultResponse::from(result))
}
