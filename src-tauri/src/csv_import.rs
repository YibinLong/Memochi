// CSV Import Module
// Handles parsing and importing CSV/TSV files into Memochi

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::File;
use std::io::{BufReader, Read};

use crate::db::connection::DbResult;
use crate::db::queries;

// ============================================================================
// Types
// ============================================================================

/// Configuration for CSV parsing
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CsvConfig {
    /// Whether the first row contains headers
    pub has_header: bool,
    /// Field delimiter character (comma, tab, semicolon)
    pub delimiter: char,
    /// Quote character for fields containing delimiter
    pub quote_char: char,
}

impl Default for CsvConfig {
    fn default() -> Self {
        Self {
            has_header: true,
            delimiter: ',',
            quote_char: '"',
        }
    }
}

/// Represents a parsed CSV file structure
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CsvPreview {
    /// Column headers (from file or generated)
    pub headers: Vec<String>,
    /// First few rows for preview
    pub preview_rows: Vec<Vec<String>>,
    /// Total number of rows (excluding header if present)
    pub total_rows: usize,
    /// Detected delimiter
    pub detected_delimiter: char,
}

/// Field mapping from CSV columns to note fields
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FieldMapping {
    /// CSV column index -> Note field index
    /// None means the column is ignored
    pub column_to_field: Vec<Option<usize>>,
    /// CSV column index for tags (if any, comma-separated)
    pub tags_column: Option<usize>,
}

/// Options for CSV import
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CsvImportOptions {
    /// Path to CSV file
    pub path: String,
    /// CSV parsing configuration
    pub config: CsvConfig,
    /// Field mapping configuration
    pub mapping: FieldMapping,
    /// Target deck ID
    pub deck_id: i64,
    /// Note type ID to use for created notes
    pub note_type_id: i64,
    /// Duplicate detection mode
    pub duplicate_mode: DuplicateMode,
    /// Which field to use for duplicate detection (index)
    pub duplicate_field_index: Option<usize>,
}

/// How to handle duplicate cards
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum DuplicateMode {
    /// Import all rows, even duplicates
    ImportAll,
    /// Skip rows that have duplicate first field
    SkipDuplicates,
    /// Update existing notes with new values
    UpdateExisting,
}

/// Result of CSV import operation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CsvImportResult {
    pub notes_imported: u32,
    pub notes_skipped: u32,
    pub notes_updated: u32,
    pub cards_created: u32,
    pub errors: Vec<String>,
    pub warnings: Vec<String>,
}

impl Default for CsvImportResult {
    fn default() -> Self {
        Self {
            notes_imported: 0,
            notes_skipped: 0,
            notes_updated: 0,
            cards_created: 0,
            errors: Vec::new(),
            warnings: Vec::new(),
        }
    }
}

// ============================================================================
// CSV Parsing Functions
// ============================================================================

/// Detect delimiter from file content
fn detect_delimiter(content: &str) -> char {
    let first_line = content.lines().next().unwrap_or("");

    // Count occurrences of common delimiters
    let tab_count = first_line.matches('\t').count();
    let comma_count = first_line.matches(',').count();
    let semicolon_count = first_line.matches(';').count();

    // Return the most common delimiter
    if tab_count > comma_count && tab_count > semicolon_count {
        '\t'
    } else if semicolon_count > comma_count {
        ';'
    } else {
        ','
    }
}

/// Parse CSV file and return preview
pub fn parse_csv_preview(path: &str, config: &CsvConfig, max_rows: usize) -> Result<CsvPreview, String> {
    let file = File::open(path).map_err(|e| format!("Failed to open file: {}", e))?;
    let mut reader = BufReader::new(file);

    // Read file content to detect delimiter if needed
    let mut content = String::new();
    reader.read_to_string(&mut content)
        .map_err(|e| format!("Failed to read file: {}", e))?;

    // Detect delimiter if not specified or use configured one
    let delimiter = if config.delimiter == ',' {
        detect_delimiter(&content)
    } else {
        config.delimiter
    };

    // Build CSV reader
    let mut csv_reader = csv::ReaderBuilder::new()
        .delimiter(delimiter as u8)
        .quote(config.quote_char as u8)
        .has_headers(config.has_header)
        .flexible(true) // Allow varying number of fields
        .from_reader(content.as_bytes());

    // Get headers
    let headers: Vec<String> = if config.has_header {
        csv_reader.headers()
            .map_err(|e| format!("Failed to parse headers: {}", e))?
            .iter()
            .map(|s| s.to_string())
            .collect()
    } else {
        // Generate column names if no header
        let first_record = csv_reader.records().next();
        if let Some(Ok(record)) = first_record {
            (0..record.len())
                .map(|i| format!("Column {}", i + 1))
                .collect()
        } else {
            vec![]
        }
    };

    // Reset and re-read for preview rows
    let mut csv_reader = csv::ReaderBuilder::new()
        .delimiter(delimiter as u8)
        .quote(config.quote_char as u8)
        .has_headers(config.has_header)
        .flexible(true)
        .from_reader(content.as_bytes());

    // Collect preview rows
    let mut preview_rows: Vec<Vec<String>> = Vec::new();
    let mut total_rows = 0;

    for result in csv_reader.records() {
        match result {
            Ok(record) => {
                total_rows += 1;
                if preview_rows.len() < max_rows {
                    preview_rows.push(record.iter().map(|s| s.to_string()).collect());
                }
            }
            Err(e) => {
                return Err(format!("Error parsing row {}: {}", total_rows + 1, e));
            }
        }
    }

    Ok(CsvPreview {
        headers,
        preview_rows,
        total_rows,
        detected_delimiter: delimiter,
    })
}

/// Parse all rows from CSV file
pub fn parse_csv_all(path: &str, config: &CsvConfig) -> Result<(Vec<String>, Vec<Vec<String>>), String> {
    let file = File::open(path).map_err(|e| format!("Failed to open file: {}", e))?;
    let mut reader = BufReader::new(file);

    let mut content = String::new();
    reader.read_to_string(&mut content)
        .map_err(|e| format!("Failed to read file: {}", e))?;

    let delimiter = if config.delimiter == ',' {
        detect_delimiter(&content)
    } else {
        config.delimiter
    };

    let mut csv_reader = csv::ReaderBuilder::new()
        .delimiter(delimiter as u8)
        .quote(config.quote_char as u8)
        .has_headers(config.has_header)
        .flexible(true)
        .from_reader(content.as_bytes());

    let headers: Vec<String> = if config.has_header {
        csv_reader.headers()
            .map_err(|e| format!("Failed to parse headers: {}", e))?
            .iter()
            .map(|s| s.to_string())
            .collect()
    } else {
        let first_record = csv_reader.records().next();
        if let Some(Ok(record)) = first_record {
            (0..record.len())
                .map(|i| format!("Column {}", i + 1))
                .collect()
        } else {
            vec![]
        }
    };

    // Re-read for all rows if no header (since we consumed one record)
    let mut csv_reader = csv::ReaderBuilder::new()
        .delimiter(delimiter as u8)
        .quote(config.quote_char as u8)
        .has_headers(config.has_header)
        .flexible(true)
        .from_reader(content.as_bytes());

    let mut rows: Vec<Vec<String>> = Vec::new();

    for (row_idx, result) in csv_reader.records().enumerate() {
        match result {
            Ok(record) => {
                rows.push(record.iter().map(|s| s.to_string()).collect());
            }
            Err(e) => {
                return Err(format!("Error parsing row {}: {}", row_idx + 1, e));
            }
        }
    }

    Ok((headers, rows))
}

// ============================================================================
// Import Functions
// ============================================================================

/// Import CSV data into the database
pub fn import_csv(conn: &Connection, options: &CsvImportOptions) -> Result<CsvImportResult, String> {
    let mut result = CsvImportResult::default();

    // Parse CSV file
    let (_headers, rows) = parse_csv_all(&options.path, &options.config)?;

    if rows.is_empty() {
        result.warnings.push("CSV file is empty".to_string());
        return Ok(result);
    }

    // Get note type to determine expected field count
    let note_type = queries::get_note_type_by_id(conn, options.note_type_id)
        .map_err(|e| format!("Failed to get note type: {}", e))?
        .ok_or_else(|| format!("Note type {} not found", options.note_type_id))?;

    let expected_field_count = note_type.fields.len();

    // Build existing content index for duplicate detection
    let existing_content: HashMap<String, i64> = match options.duplicate_mode {
        DuplicateMode::ImportAll => HashMap::new(),
        _ => build_content_index(conn, options.deck_id, options.duplicate_field_index)
            .map_err(|e| format!("Failed to build content index: {}", e))?,
    };

    // Begin transaction
    conn.execute("BEGIN TRANSACTION", [])
        .map_err(|e| format!("Failed to begin transaction: {}", e))?;

    let import_result = (|| {
        for (row_idx, row) in rows.iter().enumerate() {
            // Map CSV columns to note fields
            let mut fields: Vec<String> = vec![String::new(); expected_field_count];
            let mut tags: Vec<String> = Vec::new();

            for (col_idx, cell) in row.iter().enumerate() {
                if col_idx < options.mapping.column_to_field.len() {
                    if let Some(field_idx) = options.mapping.column_to_field[col_idx] {
                        if field_idx < expected_field_count {
                            fields[field_idx] = cell.clone();
                        }
                    }
                }

                // Extract tags from designated column
                if Some(col_idx) == options.mapping.tags_column {
                    tags = cell
                        .split(',')
                        .map(|s| s.trim().to_string())
                        .filter(|s| !s.is_empty())
                        .collect();
                }
            }

            // Check for empty required fields
            let first_field = fields.first().map(|s| s.as_str()).unwrap_or("");
            if first_field.is_empty() {
                result.warnings.push(format!("Row {}: First field is empty, skipping", row_idx + 1));
                result.notes_skipped += 1;
                continue;
            }

            // Handle duplicates based on mode
            let duplicate_key = if let Some(dup_field_idx) = options.duplicate_field_index {
                fields.get(dup_field_idx).cloned().unwrap_or_default()
            } else {
                first_field.to_string()
            };

            match options.duplicate_mode {
                DuplicateMode::ImportAll => {
                    // Import regardless of duplicates
                    match create_note_from_fields(conn, options, &fields, &tags) {
                        Ok(card_count) => {
                            result.notes_imported += 1;
                            result.cards_created += card_count;
                        }
                        Err(e) => {
                            result.errors.push(format!("Row {}: {}", row_idx + 1, e));
                        }
                    }
                }
                DuplicateMode::SkipDuplicates => {
                    if existing_content.contains_key(&duplicate_key) {
                        result.notes_skipped += 1;
                        result.warnings.push(format!(
                            "Row {}: Skipped duplicate content",
                            row_idx + 1
                        ));
                    } else {
                        match create_note_from_fields(conn, options, &fields, &tags) {
                            Ok(card_count) => {
                                result.notes_imported += 1;
                                result.cards_created += card_count;
                            }
                            Err(e) => {
                                result.errors.push(format!("Row {}: {}", row_idx + 1, e));
                            }
                        }
                    }
                }
                DuplicateMode::UpdateExisting => {
                    if let Some(&note_id) = existing_content.get(&duplicate_key) {
                        // Update existing note
                        match queries::update_note(conn, note_id, &fields, &tags) {
                            Ok(()) => {
                                result.notes_updated += 1;
                            }
                            Err(e) => {
                                result.errors.push(format!("Row {}: Failed to update: {}", row_idx + 1, e));
                            }
                        }
                    } else {
                        match create_note_from_fields(conn, options, &fields, &tags) {
                            Ok(card_count) => {
                                result.notes_imported += 1;
                                result.cards_created += card_count;
                            }
                            Err(e) => {
                                result.errors.push(format!("Row {}: {}", row_idx + 1, e));
                            }
                        }
                    }
                }
            }
        }
        Ok(())
    })();

    match import_result {
        Ok(()) => {
            conn.execute("COMMIT", [])
                .map_err(|e| format!("Failed to commit transaction: {}", e))?;
            Ok(result)
        }
        Err(e) => {
            let _ = conn.execute("ROLLBACK", []);
            Err(e)
        }
    }
}

/// Create a note from field values
fn create_note_from_fields(
    conn: &Connection,
    options: &CsvImportOptions,
    fields: &[String],
    tags: &[String],
) -> Result<u32, String> {
    // Get note type to count templates
    let note_type = queries::get_note_type_by_id(conn, options.note_type_id)
        .map_err(|e| format!("Failed to get note type: {}", e))?
        .ok_or_else(|| "Note type not found".to_string())?;

    let template_count = note_type.templates.len() as u32;

    // Insert note (this also creates cards based on templates)
    queries::insert_note(conn, options.note_type_id, options.deck_id, fields, tags)
        .map_err(|e| format!("Failed to insert note: {}", e))?;

    Ok(template_count)
}

/// Build an index of existing content for duplicate detection
fn build_content_index(
    conn: &Connection,
    deck_id: i64,
    field_index: Option<usize>,
) -> DbResult<HashMap<String, i64>> {
    let mut index = HashMap::new();
    let field_idx = field_index.unwrap_or(0);

    // Get all notes in the deck
    let notes = queries::get_notes_by_deck(conn, deck_id)?;

    for note in notes {
        if let Some(field_value) = note.fields.get(field_idx) {
            if !field_value.is_empty() {
                index.insert(field_value.clone(), note.id);
            }
        }
    }

    Ok(index)
}

// ============================================================================
// Tests
// ============================================================================

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use tempfile::NamedTempFile;

    fn create_test_csv(content: &str) -> NamedTempFile {
        let mut file = NamedTempFile::new().unwrap();
        file.write_all(content.as_bytes()).unwrap();
        file.flush().unwrap();
        file
    }

    #[test]
    fn test_detect_delimiter_comma() {
        let content = "front,back,tags\nhello,world,test";
        assert_eq!(detect_delimiter(content), ',');
    }

    #[test]
    fn test_detect_delimiter_tab() {
        let content = "front\tback\ttags\nhello\tworld\ttest";
        assert_eq!(detect_delimiter(content), '\t');
    }

    #[test]
    fn test_detect_delimiter_semicolon() {
        let content = "front;back;tags\nhello;world;test";
        assert_eq!(detect_delimiter(content), ';');
    }

    #[test]
    fn test_parse_csv_preview_basic() {
        let csv_content = "Front,Back\nHello,World\nFoo,Bar\nBaz,Qux";
        let file = create_test_csv(csv_content);

        let config = CsvConfig::default();
        let preview = parse_csv_preview(file.path().to_str().unwrap(), &config, 2).unwrap();

        assert_eq!(preview.headers, vec!["Front", "Back"]);
        assert_eq!(preview.preview_rows.len(), 2);
        assert_eq!(preview.preview_rows[0], vec!["Hello", "World"]);
        assert_eq!(preview.preview_rows[1], vec!["Foo", "Bar"]);
        assert_eq!(preview.total_rows, 3);
        assert_eq!(preview.detected_delimiter, ',');
    }

    #[test]
    fn test_parse_csv_preview_no_header() {
        let csv_content = "Hello,World\nFoo,Bar";
        let file = create_test_csv(csv_content);

        let config = CsvConfig {
            has_header: false,
            ..Default::default()
        };
        let preview = parse_csv_preview(file.path().to_str().unwrap(), &config, 5).unwrap();

        assert_eq!(preview.headers, vec!["Column 1", "Column 2"]);
        assert_eq!(preview.preview_rows.len(), 2);
        assert_eq!(preview.total_rows, 2);
    }

    #[test]
    fn test_parse_csv_with_quotes() {
        let csv_content = r#"Front,Back
"Hello, World","This is a ""quoted"" value"
Simple,Value"#;
        let file = create_test_csv(csv_content);

        let config = CsvConfig::default();
        let preview = parse_csv_preview(file.path().to_str().unwrap(), &config, 10).unwrap();

        assert_eq!(preview.preview_rows[0][0], "Hello, World");
        assert_eq!(preview.preview_rows[0][1], "This is a \"quoted\" value");
    }

    #[test]
    fn test_parse_csv_all() {
        let csv_content = "Front,Back,Tags\nHello,World,tag1\nFoo,Bar,tag2";
        let file = create_test_csv(csv_content);

        let config = CsvConfig::default();
        let (headers, rows) = parse_csv_all(file.path().to_str().unwrap(), &config).unwrap();

        assert_eq!(headers, vec!["Front", "Back", "Tags"]);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0], vec!["Hello", "World", "tag1"]);
        assert_eq!(rows[1], vec!["Foo", "Bar", "tag2"]);
    }

    #[test]
    fn test_parse_tsv() {
        let tsv_content = "Front\tBack\tTags\nHello\tWorld\ttest";
        let file = create_test_csv(tsv_content);

        let config = CsvConfig::default();
        let preview = parse_csv_preview(file.path().to_str().unwrap(), &config, 5).unwrap();

        assert_eq!(preview.detected_delimiter, '\t');
        assert_eq!(preview.headers, vec!["Front", "Back", "Tags"]);
        assert_eq!(preview.preview_rows[0], vec!["Hello", "World", "test"]);
    }

    #[test]
    fn test_field_mapping() {
        // Test that field mapping correctly handles column to field assignments
        let mapping = FieldMapping {
            column_to_field: vec![Some(0), Some(1), None],
            tags_column: Some(2),
        };

        assert_eq!(mapping.column_to_field[0], Some(0));
        assert_eq!(mapping.column_to_field[1], Some(1));
        assert_eq!(mapping.column_to_field[2], None);
        assert_eq!(mapping.tags_column, Some(2));
    }
}
