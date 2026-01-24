// APKG file parser - Full implementation
//
// Parses Anki .apkg files which are ZIP archives containing:
// - collection.anki2 or collection.anki21 (SQLite database)
// - media (JSON mapping of numeric filenames to original names)
// - 0, 1, 2, ... (media files with numeric names)

use std::collections::HashMap;
use std::io::Read;
use std::path::Path;

use chrono::TimeZone;
use rusqlite::{params, types::ValueRef, Connection};
use zip::ZipArchive;

use super::error::{ApkgError, ApkgResult};
use super::mapping::{
    anki_to_memochi_factor, anki_to_memochi_fields, anki_to_memochi_state,
    anki_to_memochi_tags, IdMapping,
};
use super::schema::{
    parse_decks, parse_models, AnkiCard, AnkiCollection, AnkiDeck, AnkiModel,
    AnkiNote, AnkiRevlog,
};

// ============================================================================
// Parsed APKG Data
// ============================================================================

/// Fully parsed APKG data ready for import
#[derive(Debug)]
pub struct ParsedApkg {
    /// Collection metadata
    pub collection: AnkiCollection,
    /// Note types (models)
    pub models: Vec<AnkiModel>,
    /// Decks
    pub decks: Vec<AnkiDeck>,
    /// Notes
    pub notes: Vec<AnkiNote>,
    /// Cards
    pub cards: Vec<AnkiCard>,
    /// Review log entries
    pub revlog: Vec<AnkiRevlog>,
    /// Media files: (numeric filename, original filename, data)
    pub media: Vec<(String, String, Vec<u8>)>,
}

/// Import statistics
#[derive(Debug, Default, Clone)]
pub struct ImportStats {
    pub note_types_imported: u32,
    pub decks_imported: u32,
    pub notes_imported: u32,
    pub cards_imported: u32,
    pub media_imported: u32,
    pub reviews_imported: u32,
    pub errors: Vec<String>,
    pub warnings: Vec<String>,
}

// ============================================================================
// Legacy types for backward compatibility
// ============================================================================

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

// ============================================================================
// Main Parser Functions
// ============================================================================

/// Parse an APKG file into structured data
pub fn parse_apkg_full<P: AsRef<Path>>(path: P) -> ApkgResult<ParsedApkg> {
    let file = std::fs::File::open(&path)?;
    let mut archive = ZipArchive::new(file)?;

    // Extract collection database
    let collection_data = extract_collection(&mut archive)?;

    // Parse media manifest
    let media_map = extract_media_manifest(&mut archive)?;

    // Extract media files
    let media = extract_media_files(&mut archive, &media_map)?;

    // Create temp file for SQLite with unique directory to avoid race conditions
    let unique_id = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let temp_dir = std::env::temp_dir().join(format!("memochi_import_{}", unique_id));
    std::fs::create_dir_all(&temp_dir)?;
    let db_path = temp_dir.join("collection.anki2");
    std::fs::write(&db_path, &collection_data)?;

    // Parse the SQLite database
    let conn = Connection::open(&db_path)?;
    let parsed = parse_anki_database(&conn)?;

    // Cleanup temp file
    let _ = std::fs::remove_file(&db_path);
    let _ = std::fs::remove_dir(&temp_dir);

    Ok(ParsedApkg {
        collection: parsed.0,
        models: parsed.1,
        decks: parsed.2,
        notes: parsed.3,
        cards: parsed.4,
        revlog: parsed.5,
        media,
    })
}

/// Parse an APKG file (legacy interface for backward compatibility)
pub fn parse_apkg<P: AsRef<Path>>(path: P) -> ApkgResult<ApkgData> {
    let parsed = parse_apkg_full(path)?;

    // Convert to legacy format
    let decks: Vec<ApkgDeck> = parsed
        .decks
        .iter()
        .map(|d| ApkgDeck {
            id: d.id,
            name: d.name.clone(),
        })
        .collect();

    // Build model map for rendering
    let model_map: HashMap<i64, &AnkiModel> = parsed
        .models
        .iter()
        .map(|m| (m.id, m))
        .collect();

    // Build note map
    let note_map: HashMap<i64, &AnkiNote> = parsed
        .notes
        .iter()
        .map(|n| (n.id, n))
        .collect();

    // Convert cards
    let mut cards = Vec::new();
    for card in &parsed.cards {
        if let Some(note) = note_map.get(&card.nid) {
            if let Some(model) = model_map.get(&note.mid) {
                let fields = anki_to_memochi_fields(&note.flds);

                // Get front and back from template
                let (front, back) = if let Some(template) = model.tmpls.get(card.ord as usize) {
                    let front = render_simple_template(&template.qfmt, &model.flds, &fields);
                    let back = render_simple_template(&template.afmt, &model.flds, &fields)
                        .replace("{{FrontSide}}", &front);
                    (front, back)
                } else {
                    // Fallback: use first two fields
                    (
                        fields.first().cloned().unwrap_or_default(),
                        fields.get(1).cloned().unwrap_or_default(),
                    )
                };

                cards.push(ApkgCard {
                    deck_id: card.did,
                    front,
                    back,
                });
            }
        }
    }

    // Convert media
    let media: Vec<ApkgMedia> = parsed
        .media
        .into_iter()
        .map(|(_, orig_name, data)| ApkgMedia {
            filename: orig_name,
            data,
        })
        .collect();

    Ok(ApkgData {
        decks,
        cards,
        media,
    })
}

// ============================================================================
// ZIP Extraction
// ============================================================================

fn extract_collection<R: Read + std::io::Seek>(
    archive: &mut ZipArchive<R>,
) -> ApkgResult<Vec<u8>> {
    // Try collection.anki21 first (newer format), then collection.anki2
    for name in &["collection.anki21", "collection.anki2"] {
        if let Ok(mut file) = archive.by_name(name) {
            let mut data = Vec::new();
            file.read_to_end(&mut data)?;
            return Ok(data);
        }
    }

    Err(ApkgError::MissingFile(
        "collection.anki2 or collection.anki21".to_string(),
    ))
}

fn extract_media_manifest<R: Read + std::io::Seek>(
    archive: &mut ZipArchive<R>,
) -> ApkgResult<HashMap<String, String>> {
    match archive.by_name("media") {
        Ok(mut file) => {
            let mut json = String::new();
            file.read_to_string(&mut json)?;
            let map: HashMap<String, String> = serde_json::from_str(&json)?;
            Ok(map)
        }
        Err(_) => Ok(HashMap::new()), // No media file is OK
    }
}

fn extract_media_files<R: Read + std::io::Seek>(
    archive: &mut ZipArchive<R>,
    manifest: &HashMap<String, String>,
) -> ApkgResult<Vec<(String, String, Vec<u8>)>> {
    let mut media = Vec::new();

    for i in 0..archive.len() {
        let mut file = archive.by_index(i)?;
        let name = file.name().to_string();

        // Media files have numeric names
        if name.chars().all(|c| c.is_ascii_digit()) {
            let mut data = Vec::new();
            file.read_to_end(&mut data)?;

            let original_name = manifest
                .get(&name)
                .cloned()
                .unwrap_or_else(|| format!("media_{}", name));

            media.push((name, original_name, data));
        }
    }

    Ok(media)
}

// ============================================================================
// SQLite Database Parsing
// ============================================================================

type ParsedDb = (
    AnkiCollection,
    Vec<AnkiModel>,
    Vec<AnkiDeck>,
    Vec<AnkiNote>,
    Vec<AnkiCard>,
    Vec<AnkiRevlog>,
);

fn parse_anki_database(conn: &Connection) -> ApkgResult<ParsedDb> {
    // Parse collection metadata
    let collection = parse_col_table(conn)?;

    // Parse models from JSON
    let models = parse_models_from_json(&collection.models)?;

    // Parse decks from JSON
    let decks = parse_decks_from_json(&collection.decks)?;

    // Parse notes table
    let notes = parse_notes_table(conn)?;

    // Parse cards table
    let cards = parse_cards_table(conn)?;

    // Parse revlog table
    let revlog = parse_revlog_table(conn)?;

    Ok((collection, models, decks, notes, cards, revlog))
}

fn parse_col_table(conn: &Connection) -> ApkgResult<AnkiCollection> {
    let mut stmt = conn.prepare(
        "SELECT id, crt, mod, scm, ver, dty, usn, ls, conf, models, decks, dconf, tags FROM col",
    )?;

    let collection = stmt.query_row([], |row| {
        Ok(AnkiCollection {
            id: row.get(0)?,
            crt: row.get(1)?,
            mod_: row.get(2)?,
            scm: row.get(3)?,
            ver: row.get(4)?,
            dty: row.get(5)?,
            usn: row.get(6)?,
            ls: row.get(7)?,
            conf: row.get(8)?,
            models: row.get(9)?,
            decks: row.get(10)?,
            dconf: row.get(11)?,
            tags: row.get(12)?,
        })
    })?;

    Ok(collection)
}

fn parse_models_from_json(json: &str) -> ApkgResult<Vec<AnkiModel>> {
    let map = parse_models(json).map_err(|e| ApkgError::Json(e))?;
    Ok(map.into_values().collect())
}

fn parse_decks_from_json(json: &str) -> ApkgResult<Vec<AnkiDeck>> {
    let map = parse_decks(json).map_err(|e| ApkgError::Json(e))?;
    Ok(map.into_values().collect())
}

fn parse_notes_table(conn: &Connection) -> ApkgResult<Vec<AnkiNote>> {
    let mut stmt =
        conn.prepare("SELECT id, guid, mid, mod, usn, tags, flds, sfld, csum, flags, data FROM notes")?;

    let notes = stmt
        .query_map([], |row| {
            let flds: String = row.get(6)?;

            // Handle sfld being either String (newer Anki) or Integer (older Anki)
            let sfld = match row.get_ref(7)? {
                ValueRef::Text(bytes) => {
                    String::from_utf8_lossy(bytes).to_string()
                }
                ValueRef::Integer(_) | ValueRef::Real(_) | ValueRef::Null => {
                    // For integer sfld (sort field index) or missing, use first field
                    flds.split('\x1f').next().unwrap_or("").to_string()
                }
                ValueRef::Blob(bytes) => {
                    String::from_utf8_lossy(bytes).to_string()
                }
            };

            Ok(AnkiNote {
                id: row.get(0)?,
                guid: row.get(1)?,
                mid: row.get(2)?,
                mod_: row.get(3)?,
                usn: row.get(4)?,
                tags: row.get(5)?,
                flds,
                sfld,
                csum: row.get(8)?,
                flags: row.get(9)?,
                data: row.get(10)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(notes)
}

fn parse_cards_table(conn: &Connection) -> ApkgResult<Vec<AnkiCard>> {
    let mut stmt = conn.prepare(
        "SELECT id, nid, did, ord, mod, usn, type, queue, due, ivl, factor, reps, lapses, left, odue, odid, flags, data FROM cards",
    )?;

    let cards = stmt
        .query_map([], |row| {
            Ok(AnkiCard {
                id: row.get(0)?,
                nid: row.get(1)?,
                did: row.get(2)?,
                ord: row.get(3)?,
                mod_: row.get(4)?,
                usn: row.get(5)?,
                type_: row.get(6)?,
                queue: row.get(7)?,
                due: row.get(8)?,
                ivl: row.get(9)?,
                factor: row.get(10)?,
                reps: row.get(11)?,
                lapses: row.get(12)?,
                left: row.get(13)?,
                odue: row.get(14)?,
                odid: row.get(15)?,
                flags: row.get(16)?,
                data: row.get(17)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(cards)
}

fn parse_revlog_table(conn: &Connection) -> ApkgResult<Vec<AnkiRevlog>> {
    // Check if revlog table exists (older exports might not have it)
    let has_revlog: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='revlog'",
            [],
            |row| row.get::<_, i32>(0),
        )
        .map(|c| c > 0)
        .unwrap_or(false);

    if !has_revlog {
        return Ok(Vec::new());
    }

    let mut stmt = conn.prepare(
        "SELECT id, cid, usn, ease, ivl, lastIvl, factor, time, type FROM revlog",
    )?;

    let revlog = stmt
        .query_map([], |row| {
            Ok(AnkiRevlog {
                id: row.get(0)?,
                cid: row.get(1)?,
                usn: row.get(2)?,
                ease: row.get(3)?,
                ivl: row.get(4)?,
                last_ivl: row.get(5)?,
                factor: row.get(6)?,
                time: row.get(7)?,
                type_: row.get(8)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(revlog)
}

// ============================================================================
// Template Rendering (Simple)
// ============================================================================

/// Simple template rendering for basic {{field}} syntax
fn render_simple_template(
    template: &str,
    field_defs: &[super::schema::AnkiField],
    field_values: &[String],
) -> String {
    let mut result = template.to_string();

    // Build field name to value map
    for (def, value) in field_defs.iter().zip(field_values.iter()) {
        // Handle basic {{FieldName}} syntax
        let placeholder = format!("{{{{{}}}}}", def.name);
        result = result.replace(&placeholder, value);

        // Handle {{text:FieldName}} syntax (strip HTML)
        let text_placeholder = format!("{{{{text:{}}}}}", def.name);
        let stripped = strip_html(value);
        result = result.replace(&text_placeholder, &stripped);

        // Handle {{hint:FieldName}} syntax
        let hint_placeholder = format!("{{{{hint:{}}}}}", def.name);
        if result.contains(&hint_placeholder) {
            let hint_html = if value.is_empty() {
                String::new()
            } else {
                format!(
                    "<a class=\"hint\" href=\"#\" onclick=\"this.style.display='none';this.nextSibling.style.display='inline';return false;\">[{}]</a><span style=\"display:none\">{}</span>",
                    def.name, value
                )
            };
            result = result.replace(&hint_placeholder, &hint_html);
        }
    }

    // Handle cloze deletion syntax {{cloze:FieldName}}
    // This is a simplified version - full cloze handling would need more work
    for (def, value) in field_defs.iter().zip(field_values.iter()) {
        let cloze_placeholder = format!("{{{{cloze:{}}}}}", def.name);
        if result.contains(&cloze_placeholder) {
            // For now, just show the field with cloze syntax visible
            result = result.replace(&cloze_placeholder, value);
        }
    }

    // Handle conditional sections {{#FieldName}}...{{/FieldName}}
    result = handle_conditionals(&result, field_defs, field_values);

    // Handle negative conditionals {{^FieldName}}...{{/FieldName}}
    result = handle_negative_conditionals(&result, field_defs, field_values);

    result
}

fn handle_conditionals(
    template: &str,
    field_defs: &[super::schema::AnkiField],
    field_values: &[String],
) -> String {
    let mut result = template.to_string();

    for (def, value) in field_defs.iter().zip(field_values.iter()) {
        let start_tag = format!("{{{{#{}}}}}", def.name);
        let end_tag = format!("{{{{/{}}}}}", def.name);

        // Find and process conditional sections
        while let Some(start_idx) = result.find(&start_tag) {
            if let Some(end_idx) = result.find(&end_tag) {
                let before = &result[..start_idx];
                let content = &result[start_idx + start_tag.len()..end_idx];
                let after = &result[end_idx + end_tag.len()..];

                if value.trim().is_empty() {
                    // Field is empty, remove the entire section
                    result = format!("{}{}", before, after);
                } else {
                    // Field has content, keep the content but remove tags
                    result = format!("{}{}{}", before, content, after);
                }
            } else {
                break; // Malformed template, stop processing
            }
        }
    }

    result
}

fn handle_negative_conditionals(
    template: &str,
    field_defs: &[super::schema::AnkiField],
    field_values: &[String],
) -> String {
    let mut result = template.to_string();

    for (def, value) in field_defs.iter().zip(field_values.iter()) {
        let start_tag = format!("{{{{^{}}}}}", def.name);
        let end_tag = format!("{{{{/{}}}}}", def.name);

        // Find and process negative conditional sections
        while let Some(start_idx) = result.find(&start_tag) {
            if let Some(end_idx) = result.find(&end_tag) {
                let before = &result[..start_idx];
                let content = &result[start_idx + start_tag.len()..end_idx];
                let after = &result[end_idx + end_tag.len()..];

                if value.trim().is_empty() {
                    // Field is empty, keep the content
                    result = format!("{}{}{}", before, content, after);
                } else {
                    // Field has content, remove the section
                    result = format!("{}{}", before, after);
                }
            } else {
                break;
            }
        }
    }

    result
}

/// Strip HTML tags from text
fn strip_html(html: &str) -> String {
    let mut result = String::new();
    let mut in_tag = false;

    for c in html.chars() {
        if c == '<' {
            in_tag = true;
        } else if c == '>' {
            in_tag = false;
        } else if !in_tag {
            result.push(c);
        }
    }

    // Decode common HTML entities
    result
        .replace("&nbsp;", " ")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
}

// ============================================================================
// Import Functions (to Memochi database)
// ============================================================================

/// Import parsed APKG data into Memochi database
pub fn import_to_memochi(
    conn: &rusqlite::Connection,
    parsed: &ParsedApkg,
) -> ApkgResult<(ImportStats, IdMapping)> {
    let mut stats = ImportStats::default();
    let mut mapping = IdMapping::default();

    // Start transaction
    conn.execute("BEGIN TRANSACTION", [])?;

    let result = (|| {
        // Import note types
        for model in &parsed.models {
            match import_note_type(conn, model, &mut mapping) {
                Ok(_) => stats.note_types_imported += 1,
                Err(e) => stats.warnings.push(format!("Note type '{}': {}", model.name, e)),
            }
        }

        // Import decks
        for deck in &parsed.decks {
            match import_deck(conn, deck, &mut mapping) {
                Ok(_) => stats.decks_imported += 1,
                Err(e) => stats.warnings.push(format!("Deck '{}': {}", deck.name, e)),
            }
        }

        // Import notes
        for note in &parsed.notes {
            match import_note(conn, note, &mut mapping, &parsed.collection.crt) {
                Ok(_) => stats.notes_imported += 1,
                Err(e) => stats.warnings.push(format!("Note {}: {}", note.id, e)),
            }
        }

        // Import cards
        for card in &parsed.cards {
            match import_card(conn, card, &mut mapping, &parsed.collection.crt) {
                Ok(_) => stats.cards_imported += 1,
                Err(e) => stats.warnings.push(format!("Card {}: {}", card.id, e)),
            }
        }

        // Import review log
        for revlog in &parsed.revlog {
            match import_revlog(conn, revlog, &mut mapping) {
                Ok(_) => stats.reviews_imported += 1,
                Err(e) => stats.warnings.push(format!("Revlog {}: {}", revlog.id, e)),
            }
        }

        // Import media
        for (_, orig_name, data) in &parsed.media {
            match import_media(conn, orig_name, data, &mut mapping) {
                Ok(_) => stats.media_imported += 1,
                Err(e) => stats.warnings.push(format!("Media '{}': {}", orig_name, e)),
            }
        }

        Ok(())
    })();

    match result {
        Ok(_) => {
            conn.execute("COMMIT", [])?;
            Ok((stats, mapping))
        }
        Err(e) => {
            let _ = conn.execute("ROLLBACK", []);
            Err(e)
        }
    }
}

fn import_note_type(
    conn: &rusqlite::Connection,
    model: &AnkiModel,
    mapping: &mut IdMapping,
) -> ApkgResult<i64> {
    use super::mapping::{anki_to_memochi_field_defs, anki_to_memochi_templates};

    let fields = anki_to_memochi_field_defs(&model.flds);
    let templates = anki_to_memochi_templates(&model.tmpls);

    let fields_json = serde_json::to_string(&fields)?;
    let templates_json = serde_json::to_string(&templates)?;

    conn.execute(
        "INSERT INTO note_types (name, fields, templates, css) VALUES (?, ?, ?, ?)",
        params![model.name, fields_json, templates_json, model.css],
    )?;

    let memochi_id = conn.last_insert_rowid();
    mapping.note_types.insert(model.id, memochi_id);

    Ok(memochi_id)
}

fn import_deck(
    conn: &rusqlite::Connection,
    deck: &AnkiDeck,
    mapping: &mut IdMapping,
) -> ApkgResult<i64> {
    let now = chrono::Utc::now();

    conn.execute(
        "INSERT INTO decks (name, description, settings, created_at, updated_at) VALUES (?, ?, '{}', ?, ?)",
        params![deck.name, deck.desc, now, now],
    )?;

    let memochi_id = conn.last_insert_rowid();
    mapping.decks.insert(deck.id, memochi_id);

    Ok(memochi_id)
}

fn import_note(
    conn: &rusqlite::Connection,
    note: &AnkiNote,
    mapping: &mut IdMapping,
    _crt: &i64,
) -> ApkgResult<i64> {
    // Get mapped note type ID
    let note_type_id = mapping
        .note_types
        .get(&note.mid)
        .copied()
        .ok_or_else(|| ApkgError::ConversionError(format!("Unknown note type {}", note.mid)))?;

    let fields = anki_to_memochi_fields(&note.flds);
    let tags = anki_to_memochi_tags(&note.tags);

    let fields_json = serde_json::to_string(&fields)?;
    let tags_json = serde_json::to_string(&tags)?;

    conn.execute(
        "INSERT INTO notes (note_type_id, fields, tags) VALUES (?, ?, ?)",
        params![note_type_id, fields_json, tags_json],
    )?;

    let memochi_id = conn.last_insert_rowid();
    mapping.notes.insert(note.id, memochi_id);

    Ok(memochi_id)
}

fn import_card(
    conn: &rusqlite::Connection,
    card: &AnkiCard,
    mapping: &mut IdMapping,
    crt: &i64,
) -> ApkgResult<i64> {
    use super::mapping::anki_to_memochi_due;

    // Get mapped IDs
    let note_id = mapping
        .notes
        .get(&card.nid)
        .copied()
        .ok_or_else(|| ApkgError::ConversionError(format!("Unknown note {}", card.nid)))?;

    let deck_id = mapping
        .decks
        .get(&card.did)
        .copied()
        .ok_or_else(|| ApkgError::ConversionError(format!("Unknown deck {}", card.did)))?;

    // Convert scheduling data
    let state = anki_to_memochi_state(card.type_, card.queue);
    let due = anki_to_memochi_due(card.due, card.type_, card.queue, *crt);
    let interval = card.ivl.max(0); // Negative intervals are for learning cards
    let ease_factor = anki_to_memochi_factor(card.factor.max(1300)); // Min ease is 1.3

    conn.execute(
        "INSERT INTO cards (note_id, deck_id, template_index, due, interval, ease_factor, review_count, lapses, state) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![note_id, deck_id, card.ord, due, interval, ease_factor, card.reps, card.lapses, state.as_str()],
    )?;

    let memochi_id = conn.last_insert_rowid();
    mapping.cards.insert(card.id, memochi_id);

    Ok(memochi_id)
}

fn import_revlog(
    conn: &rusqlite::Connection,
    revlog: &AnkiRevlog,
    mapping: &mut IdMapping,
) -> ApkgResult<i64> {
    // Get mapped card ID
    let card_id = match mapping.cards.get(&revlog.cid) {
        Some(&id) => id,
        None => return Ok(0), // Skip if card wasn't imported
    };

    let ease = revlog.ease.max(1).min(4); // Clamp to 1-4
    let interval = revlog.ivl.max(0);
    let last_interval = revlog.last_ivl.max(0);

    // Convert timestamp (Anki revlog ID is timestamp in ms)
    let reviewed_at = chrono::Utc
        .timestamp_millis_opt(revlog.id)
        .single()
        .unwrap_or_else(chrono::Utc::now);

    conn.execute(
        "INSERT INTO review_log (card_id, ease, interval, last_interval, time_taken_ms, reviewed_at) VALUES (?, ?, ?, ?, ?, ?)",
        params![card_id, ease, interval, last_interval, revlog.time as i64, reviewed_at],
    )?;

    Ok(conn.last_insert_rowid())
}

fn import_media(
    conn: &rusqlite::Connection,
    filename: &str,
    data: &[u8],
    mapping: &mut IdMapping,
) -> ApkgResult<i64> {
    use sha2::{Digest, Sha256};

    // Calculate hash
    let mut hasher = Sha256::new();
    hasher.update(data);
    let hash = format!("{:x}", hasher.finalize());

    // Detect MIME type from extension
    let mime_type = guess_mime_type(filename);

    // Store in database
    conn.execute(
        "INSERT INTO media (filename, hash, mime_type, size, data) VALUES (?, ?, ?, ?, ?)",
        params![filename, hash, mime_type, data.len() as i64, data],
    )?;

    let memochi_id = conn.last_insert_rowid();
    mapping.media.insert(filename.to_string(), memochi_id);

    // Also save to filesystem
    if let Err(e) = super::media::save_media(filename, data) {
        eprintln!("Warning: Failed to save media file '{}' to filesystem: {}", filename, e);
    }

    Ok(memochi_id)
}

fn guess_mime_type(filename: &str) -> Option<String> {
    let ext = filename.rsplit('.').next()?.to_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        _ => return None,
    };
    Some(mime.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_nonexistent_file() {
        let result = parse_apkg("nonexistent.apkg");
        assert!(result.is_err());
    }

    #[test]
    fn test_strip_html() {
        assert_eq!(strip_html("<b>bold</b>"), "bold");
        assert_eq!(strip_html("no tags"), "no tags");
        assert_eq!(strip_html("<p>text&nbsp;here</p>"), "text here");
    }

    #[test]
    fn test_render_simple_template() {
        use super::super::schema::AnkiField;

        let fields = vec![
            AnkiField {
                name: "Front".to_string(),
                ord: 0,
                ..Default::default()
            },
            AnkiField {
                name: "Back".to_string(),
                ord: 1,
                ..Default::default()
            },
        ];
        let values = vec!["Question".to_string(), "Answer".to_string()];

        let template = "{{Front}}";
        let result = render_simple_template(template, &fields, &values);
        assert_eq!(result, "Question");

        let template = "Q: {{Front}}\nA: {{Back}}";
        let result = render_simple_template(template, &fields, &values);
        assert_eq!(result, "Q: Question\nA: Answer");
    }
}
