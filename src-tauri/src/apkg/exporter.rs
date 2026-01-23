// APKG file exporter - Full implementation
//
// Creates Anki .apkg files by:
// 1. Creating a SQLite database with Anki's schema
// 2. Exporting notes, cards, decks, and models
// 3. Packaging as a ZIP archive

use std::collections::HashMap;
use std::io::Write;
use std::path::Path;

use chrono::Utc;
use rusqlite::{params, Connection};
use zip::write::FileOptions;
use zip::ZipWriter;

use crate::db::models::{Card, CardState, CardTemplate, Deck, FieldDefinition, Note, NoteType, ReviewLog};

use super::error::{ApkgError, ApkgResult};
use super::mapping::{
    calculate_csum, generate_anki_id, generate_guid, memochi_to_anki_factor,
    memochi_to_anki_fields, memochi_to_anki_tags,
    memochi_to_anki_field_defs, memochi_to_anki_templates,
};
use super::schema::{AnkiCollection, AnkiDeck, AnkiDeckConfig, AnkiModel};

// ============================================================================
// Export Result
// ============================================================================

/// Export statistics
#[derive(Debug, Default, Clone)]
pub struct ExportStats {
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

/// Export options
#[derive(Debug, Clone, Default)]
pub struct ExportOptions {
    /// Include scheduling data (due dates, intervals, ease)
    pub include_scheduling: bool,
    /// Include review history
    pub include_reviews: bool,
    /// Include media files
    pub include_media: bool,
    /// Deck IDs to export (None = all decks)
    pub deck_ids: Option<Vec<i64>>,
}

// ============================================================================
// Export Data Structures
// ============================================================================

/// Data to export
pub struct ExportData {
    pub note_types: Vec<NoteType>,
    pub decks: Vec<Deck>,
    pub notes: Vec<Note>,
    pub cards: Vec<Card>,
    pub reviews: Vec<ReviewLog>,
    pub media: Vec<(String, Vec<u8>)>, // (filename, data)
}

// ============================================================================
// Main Export Function
// ============================================================================

/// Export data to an APKG file
pub fn export_apkg_full<P: AsRef<Path>>(
    path: P,
    data: &ExportData,
    options: &ExportOptions,
) -> ApkgResult<ExportStats> {
    let mut stats = ExportStats::default();

    // Create unique temp directory for building the APKG
    let unique_id = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let temp_dir = std::env::temp_dir().join(format!("memochi_export_{}", unique_id));
    std::fs::create_dir_all(&temp_dir)?;
    let db_path = temp_dir.join("collection.anki2");

    // Create the Anki SQLite database
    let conn = Connection::open(&db_path)?;
    create_anki_schema(&conn)?;

    // Get collection creation time (use earliest deck or now)
    let crt = data
        .decks
        .iter()
        .map(|d| d.created_at.timestamp())
        .min()
        .unwrap_or_else(|| Utc::now().timestamp());

    // Build ID mappings (Memochi ID -> Anki ID)
    let mut note_type_ids: HashMap<i64, i64> = HashMap::new();
    let mut deck_ids: HashMap<i64, i64> = HashMap::new();
    let mut note_ids: HashMap<i64, i64> = HashMap::new();
    let mut card_ids: HashMap<i64, i64> = HashMap::new();

    // Export note types (models)
    let mut models_json: HashMap<String, serde_json::Value> = HashMap::new();
    for nt in &data.note_types {
        let anki_id = generate_anki_id();
        note_type_ids.insert(nt.id, anki_id);

        let model = convert_note_type_to_anki(nt, anki_id);
        models_json.insert(anki_id.to_string(), serde_json::to_value(&model)?);
        stats.note_types_exported += 1;
    }

    // Export decks
    let mut decks_json: HashMap<String, serde_json::Value> = HashMap::new();
    for deck in &data.decks {
        let anki_id = generate_anki_id();
        deck_ids.insert(deck.id, anki_id);

        let anki_deck = convert_deck_to_anki(deck, anki_id);
        decks_json.insert(anki_id.to_string(), serde_json::to_value(&anki_deck)?);
        stats.decks_exported += 1;
    }

    // Add default deck if needed
    if !decks_json.contains_key("1") {
        let default_deck = AnkiDeck::default();
        decks_json.insert("1".to_string(), serde_json::to_value(&default_deck)?);
    }

    // Create default deck config
    let mut dconf_json: HashMap<String, serde_json::Value> = HashMap::new();
    let default_config = AnkiDeckConfig::default();
    dconf_json.insert("1".to_string(), serde_json::to_value(&default_config)?);

    // Insert collection row
    let collection = AnkiCollection {
        id: 1,
        crt,
        mod_: Utc::now().timestamp(),
        scm: Utc::now().timestamp_millis(),
        ver: 11,
        dty: 0,
        usn: -1,
        ls: 0,
        conf: "{}".to_string(),
        models: serde_json::to_string(&models_json)?,
        decks: serde_json::to_string(&decks_json)?,
        dconf: serde_json::to_string(&dconf_json)?,
        tags: "{}".to_string(),
    };

    insert_collection(&conn, &collection)?;

    // Export notes
    for note in &data.notes {
        let anki_note_type_id = match note_type_ids.get(&note.note_type_id) {
            Some(&id) => id,
            None => {
                stats.warnings.push(format!("Note {} has unknown note type", note.id));
                continue;
            }
        };

        let anki_id = generate_anki_id();
        note_ids.insert(note.id, anki_id);

        match export_note(&conn, note, anki_id, anki_note_type_id) {
            Ok(_) => stats.notes_exported += 1,
            Err(e) => stats.warnings.push(format!("Note {}: {}", note.id, e)),
        }
    }

    // Export cards
    for card in &data.cards {
        let anki_note_id = match note_ids.get(&card.note_id) {
            Some(&id) => id,
            None => {
                stats.warnings.push(format!("Card {} has unknown note", card.id));
                continue;
            }
        };

        let anki_deck_id = match deck_ids.get(&card.deck_id) {
            Some(&id) => id,
            None => 1, // Use default deck
        };

        let anki_id = generate_anki_id();
        card_ids.insert(card.id, anki_id);

        match export_card(&conn, card, anki_id, anki_note_id, anki_deck_id, crt, options) {
            Ok(_) => stats.cards_exported += 1,
            Err(e) => stats.warnings.push(format!("Card {}: {}", card.id, e)),
        }
    }

    // Export review log
    if options.include_reviews {
        for review in &data.reviews {
            let anki_card_id = match card_ids.get(&review.card_id) {
                Some(&id) => id,
                None => continue, // Skip if card wasn't exported
            };

            match export_review(&conn, review, anki_card_id) {
                Ok(_) => stats.reviews_exported += 1,
                Err(e) => stats.warnings.push(format!("Review {}: {}", review.id, e)),
            }
        }
    }

    // Close database connection before packaging
    drop(conn);

    // Create the APKG ZIP file
    let file = std::fs::File::create(&path)?;
    let mut zip = ZipWriter::new(file);

    let zip_options = FileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated);

    // Add collection database
    zip.start_file("collection.anki2", zip_options)?;
    let db_data = std::fs::read(&db_path)?;
    zip.write_all(&db_data)?;

    // Add media
    let mut media_manifest: HashMap<String, String> = HashMap::new();
    if options.include_media {
        for (idx, (filename, media_data)) in data.media.iter().enumerate() {
            let media_filename = idx.to_string();
            zip.start_file(&media_filename, zip_options)?;
            zip.write_all(media_data)?;
            media_manifest.insert(media_filename, filename.clone());
            stats.media_exported += 1;
        }
    }

    // Add media manifest
    zip.start_file("media", zip_options)?;
    let manifest_json = serde_json::to_string(&media_manifest)?;
    zip.write_all(manifest_json.as_bytes())?;

    zip.finish()?;

    // Cleanup
    let _ = std::fs::remove_file(&db_path);
    let _ = std::fs::remove_dir(&temp_dir);

    // Get file size
    stats.file_size_bytes = std::fs::metadata(&path)?.len();

    Ok(stats)
}

/// Export data to an APKG file (legacy interface)
pub fn export_apkg<P: AsRef<Path>>(
    path: P,
    deck_name: &str,
    cards: &[(String, String)], // (front, back)
) -> ApkgResult<()> {
    // Create minimal data for export
    let now = Utc::now();

    let note_type = NoteType {
        id: 1,
        name: "Basic".to_string(),
        fields: vec![
            FieldDefinition { name: "Front".to_string(), ord: 0 },
            FieldDefinition { name: "Back".to_string(), ord: 1 },
        ],
        templates: vec![CardTemplate {
            name: "Card 1".to_string(),
            qfmt: "{{Front}}".to_string(),
            afmt: "{{FrontSide}}<hr id=\"answer\">{{Back}}".to_string(),
            ord: 0,
        }],
        css: ".card { font-family: arial; font-size: 20px; text-align: center; color: black; background-color: white; }".to_string(),
        created_at: now,
        modified_at: now,
    };

    let deck = Deck {
        id: 1,
        name: deck_name.to_string(),
        description: None,
        settings: Default::default(),
        created_at: now,
        updated_at: now,
    };

    let mut notes = Vec::new();
    let mut card_list = Vec::new();

    for (idx, (front, back)) in cards.iter().enumerate() {
        let note_id = (idx + 1) as i64;
        notes.push(Note {
            id: note_id,
            note_type_id: 1,
            fields: vec![front.clone(), back.clone()],
            tags: Vec::new(),
            created_at: now,
            modified_at: now,
        });

        card_list.push(Card {
            id: note_id,
            note_id,
            deck_id: 1,
            template_index: 0,
            due: None,
            interval: 0,
            ease_factor: 2.5,
            review_count: 0,
            lapses: 0,
            state: CardState::New,
            created_at: now,
            modified_at: now,
        });
    }

    let data = ExportData {
        note_types: vec![note_type],
        decks: vec![deck],
        notes,
        cards: card_list,
        reviews: Vec::new(),
        media: Vec::new(),
    };

    let options = ExportOptions::default();
    export_apkg_full(path, &data, &options)?;

    Ok(())
}

// ============================================================================
// Anki Database Schema Creation
// ============================================================================

fn create_anki_schema(conn: &Connection) -> ApkgResult<()> {
    conn.execute_batch(
        r#"
        -- Collection table (single row with metadata)
        CREATE TABLE col (
            id INTEGER PRIMARY KEY,
            crt INTEGER NOT NULL,
            mod INTEGER NOT NULL,
            scm INTEGER NOT NULL,
            ver INTEGER NOT NULL,
            dty INTEGER NOT NULL,
            usn INTEGER NOT NULL,
            ls INTEGER NOT NULL,
            conf TEXT NOT NULL,
            models TEXT NOT NULL,
            decks TEXT NOT NULL,
            dconf TEXT NOT NULL,
            tags TEXT NOT NULL
        );

        -- Notes table
        CREATE TABLE notes (
            id INTEGER PRIMARY KEY,
            guid TEXT NOT NULL,
            mid INTEGER NOT NULL,
            mod INTEGER NOT NULL,
            usn INTEGER NOT NULL,
            tags TEXT NOT NULL,
            flds TEXT NOT NULL,
            sfld TEXT NOT NULL,
            csum INTEGER NOT NULL,
            flags INTEGER NOT NULL,
            data TEXT NOT NULL
        );

        -- Cards table
        CREATE TABLE cards (
            id INTEGER PRIMARY KEY,
            nid INTEGER NOT NULL,
            did INTEGER NOT NULL,
            ord INTEGER NOT NULL,
            mod INTEGER NOT NULL,
            usn INTEGER NOT NULL,
            type INTEGER NOT NULL,
            queue INTEGER NOT NULL,
            due INTEGER NOT NULL,
            ivl INTEGER NOT NULL,
            factor INTEGER NOT NULL,
            reps INTEGER NOT NULL,
            lapses INTEGER NOT NULL,
            left INTEGER NOT NULL,
            odue INTEGER NOT NULL,
            odid INTEGER NOT NULL,
            flags INTEGER NOT NULL,
            data TEXT NOT NULL
        );

        -- Review log table
        CREATE TABLE revlog (
            id INTEGER PRIMARY KEY,
            cid INTEGER NOT NULL,
            usn INTEGER NOT NULL,
            ease INTEGER NOT NULL,
            ivl INTEGER NOT NULL,
            lastIvl INTEGER NOT NULL,
            factor INTEGER NOT NULL,
            time INTEGER NOT NULL,
            type INTEGER NOT NULL
        );

        -- Graves table (for sync)
        CREATE TABLE graves (
            usn INTEGER NOT NULL,
            oid INTEGER NOT NULL,
            type INTEGER NOT NULL
        );

        -- Indexes
        CREATE INDEX ix_notes_csum ON notes (csum);
        CREATE INDEX ix_notes_usn ON notes (usn);
        CREATE INDEX ix_cards_nid ON cards (nid);
        CREATE INDEX ix_cards_sched ON cards (did, queue, due);
        CREATE INDEX ix_cards_usn ON cards (usn);
        CREATE INDEX ix_revlog_cid ON revlog (cid);
        CREATE INDEX ix_revlog_usn ON revlog (usn);
        "#,
    )?;

    Ok(())
}

fn insert_collection(conn: &Connection, col: &AnkiCollection) -> ApkgResult<()> {
    conn.execute(
        "INSERT INTO col (id, crt, mod, scm, ver, dty, usn, ls, conf, models, decks, dconf, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![
            col.id,
            col.crt,
            col.mod_,
            col.scm,
            col.ver,
            col.dty,
            col.usn,
            col.ls,
            col.conf,
            col.models,
            col.decks,
            col.dconf,
            col.tags,
        ],
    )?;

    Ok(())
}

// ============================================================================
// Data Conversion
// ============================================================================

fn convert_note_type_to_anki(nt: &NoteType, anki_id: i64) -> AnkiModel {
    AnkiModel {
        id: anki_id,
        name: nt.name.clone(),
        type_: 0, // Standard type
        mod_: Utc::now().timestamp(),
        usn: -1,
        sortf: 0,
        did: None,
        flds: memochi_to_anki_field_defs(&nt.fields),
        tmpls: memochi_to_anki_templates(&nt.templates),
        tags: Vec::new(),
        css: nt.css.clone(),
        latex_pre: "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n".to_string(),
        latex_post: "\\end{document}".to_string(),
        latex_svg: false,
        req: Vec::new(),
    }
}

fn convert_deck_to_anki(deck: &Deck, anki_id: i64) -> AnkiDeck {
    AnkiDeck {
        id: anki_id,
        name: deck.name.clone(),
        mod_: Utc::now().timestamp(),
        usn: -1,
        lrn_today: vec![0, 0],
        rev_today: vec![0, 0],
        new_today: vec![0, 0],
        time_today: vec![0, 0],
        collapsed: false,
        browser_collapsed: false,
        desc: deck.description.clone().unwrap_or_default(),
        dyn_: 0,
        conf: 1,
        extend_new: 10,
        extend_rev: 50,
    }
}

fn export_note(
    conn: &Connection,
    note: &Note,
    anki_id: i64,
    anki_note_type_id: i64,
) -> ApkgResult<()> {
    let flds = memochi_to_anki_fields(&note.fields);
    let tags = memochi_to_anki_tags(&note.tags);
    let sfld = note.fields.first().cloned().unwrap_or_default();
    let csum = calculate_csum(&sfld);
    let guid = generate_guid();

    conn.execute(
        "INSERT INTO notes (id, guid, mid, mod, usn, tags, flds, sfld, csum, flags, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![
            anki_id,
            guid,
            anki_note_type_id,
            Utc::now().timestamp(),
            -1,
            tags,
            flds,
            sfld,
            csum,
            0,
            "",
        ],
    )?;

    Ok(())
}

fn export_card(
    conn: &Connection,
    card: &Card,
    anki_id: i64,
    anki_note_id: i64,
    anki_deck_id: i64,
    crt: i64,
    options: &ExportOptions,
) -> ApkgResult<()> {
    let (due, type_, queue) = if options.include_scheduling {
        super::mapping::memochi_to_anki_due(card.due, card.state, crt)
    } else {
        (0, 0, 0) // Export as new cards
    };

    let ivl = if options.include_scheduling {
        card.interval
    } else {
        0
    };

    let factor = if options.include_scheduling {
        memochi_to_anki_factor(card.ease_factor)
    } else {
        0
    };

    let reps = if options.include_scheduling {
        card.review_count
    } else {
        0
    };

    let lapses = if options.include_scheduling {
        card.lapses
    } else {
        0
    };

    conn.execute(
        "INSERT INTO cards (id, nid, did, ord, mod, usn, type, queue, due, ivl, factor, reps, lapses, left, odue, odid, flags, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![
            anki_id,
            anki_note_id,
            anki_deck_id,
            card.template_index,
            Utc::now().timestamp(),
            -1,
            type_,
            queue,
            due,
            ivl,
            factor,
            reps,
            lapses,
            0, // left
            0, // odue
            0, // odid
            0, // flags
            "", // data
        ],
    )?;

    Ok(())
}

fn export_review(
    conn: &Connection,
    review: &ReviewLog,
    anki_card_id: i64,
) -> ApkgResult<()> {
    // Use review timestamp as ID (Anki convention)
    let review_id = review.reviewed_at.timestamp_millis();

    conn.execute(
        "INSERT INTO revlog (id, cid, usn, ease, ivl, lastIvl, factor, time, type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![
            review_id,
            anki_card_id,
            -1,
            review.ease.as_i32(),
            review.interval,
            review.last_interval,
            0, // Factor not stored in Memochi review log
            review.time_taken_ms as i32,
            1, // Review type
        ],
    )?;

    Ok(())
}

// ============================================================================
// Helper: Export from Memochi Database
// ============================================================================

/// Collect export data from Memochi database
pub fn collect_export_data(
    conn: &rusqlite::Connection,
    options: &ExportOptions,
) -> ApkgResult<ExportData> {
    use crate::db::queries;

    // Get all note types
    let note_types = queries::get_all_note_types(conn)
        .map_err(|e| ApkgError::Database(e.to_string()))?;

    // Get decks (filtered if specified)
    let all_decks = queries::get_all_decks(conn)
        .map_err(|e| ApkgError::Database(e.to_string()))?;

    let decks: Vec<Deck> = match &options.deck_ids {
        Some(ids) => all_decks.into_iter().filter(|d| ids.contains(&d.id)).collect(),
        None => all_decks,
    };

    let deck_ids: Vec<i64> = decks.iter().map(|d| d.id).collect();

    // Get notes for the selected decks
    let mut notes = Vec::new();
    let mut note_ids_set = std::collections::HashSet::new();
    for deck_id in &deck_ids {
        let deck_notes = queries::get_notes_by_deck(conn, *deck_id)
            .map_err(|e| ApkgError::Database(e.to_string()))?;
        for note in deck_notes {
            if !note_ids_set.contains(&note.id) {
                note_ids_set.insert(note.id);
                notes.push(note);
            }
        }
    }

    // Get cards for the selected decks
    let mut cards = Vec::new();
    for deck_id in &deck_ids {
        let deck_cards = queries::get_cards_by_deck(conn, *deck_id)
            .map_err(|e| ApkgError::Database(e.to_string()))?;
        cards.extend(deck_cards);
    }

    // Get review logs if requested
    let reviews = if options.include_reviews {
        let mut all_reviews = Vec::new();
        for card in &cards {
            let card_reviews = queries::get_review_log_by_card(conn, card.id)
                .map_err(|e| ApkgError::Database(e.to_string()))?;
            all_reviews.extend(card_reviews);
        }
        all_reviews
    } else {
        Vec::new()
    };

    // Get media if requested
    let media = if options.include_media {
        collect_media_for_notes(conn, &notes)?
    } else {
        Vec::new()
    };

    Ok(ExportData {
        note_types,
        decks,
        notes,
        cards,
        reviews,
        media,
    })
}

fn collect_media_for_notes(
    conn: &rusqlite::Connection,
    notes: &[Note],
) -> ApkgResult<Vec<(String, Vec<u8>)>> {
    let mut media = Vec::new();
    let mut seen_files = std::collections::HashSet::new();

    // Extract media references from note fields
    for note in notes {
        for field in &note.fields {
            // Look for src="filename" or [sound:filename] patterns
            let references = extract_media_references(field);
            for filename in references {
                if seen_files.contains(&filename) {
                    continue;
                }

                // Try to load media from database
                if let Ok(Some(media_record)) = crate::db::queries::get_media_by_filename(conn, &filename) {
                    if let Ok(Some(data)) = crate::db::queries::get_media_data(conn, media_record.id) {
                        media.push((filename.clone(), data));
                        seen_files.insert(filename);
                    }
                } else {
                    // Try loading from filesystem
                    if let Ok(data) = super::media::get_media(&filename) {
                        media.push((filename.clone(), data));
                        seen_files.insert(filename);
                    }
                }
            }
        }
    }

    Ok(media)
}

fn extract_media_references(html: &str) -> Vec<String> {
    let mut references = Vec::new();

    // Find src="filename" patterns
    let src_pattern = regex_lite::Regex::new(r#"src="([^"]+)""#).ok();
    if let Some(re) = src_pattern {
        for cap in re.captures_iter(html) {
            if let Some(filename) = cap.get(1) {
                let f = filename.as_str().to_string();
                if !f.starts_with("http://") && !f.starts_with("https://") {
                    references.push(f);
                }
            }
        }
    }

    // Find [sound:filename] patterns (Anki audio format)
    let sound_pattern = regex_lite::Regex::new(r"\[sound:([^\]]+)\]").ok();
    if let Some(re) = sound_pattern {
        for cap in re.captures_iter(html) {
            if let Some(filename) = cap.get(1) {
                references.push(filename.as_str().to_string());
            }
        }
    }

    references
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn test_export_creates_file() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("test.apkg");

        let cards = vec![
            ("Front 1".to_string(), "Back 1".to_string()),
            ("Front 2".to_string(), "Back 2".to_string()),
        ];

        let result = export_apkg(&path, "Test Deck", &cards);
        assert!(result.is_ok());
        assert!(path.exists());
    }

    #[test]
    fn test_export_full() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("full_test.apkg");
        let now = Utc::now();

        let data = ExportData {
            note_types: vec![NoteType {
                id: 1,
                name: "Basic".to_string(),
                fields: vec![
                    FieldDefinition { name: "Front".to_string(), ord: 0 },
                    FieldDefinition { name: "Back".to_string(), ord: 1 },
                ],
                templates: vec![CardTemplate {
                    name: "Card 1".to_string(),
                    qfmt: "{{Front}}".to_string(),
                    afmt: "{{Back}}".to_string(),
                    ord: 0,
                }],
                css: String::new(),
                created_at: now,
                modified_at: now,
            }],
            decks: vec![Deck {
                id: 1,
                name: "Test".to_string(),
                description: None,
                settings: Default::default(),
                created_at: now,
                updated_at: now,
            }],
            notes: vec![Note {
                id: 1,
                note_type_id: 1,
                fields: vec!["Q".to_string(), "A".to_string()],
                tags: vec!["tag1".to_string()],
                created_at: now,
                modified_at: now,
            }],
            cards: vec![Card {
                id: 1,
                note_id: 1,
                deck_id: 1,
                template_index: 0,
                due: Some(now),
                interval: 10,
                ease_factor: 2.5,
                review_count: 5,
                lapses: 1,
                state: CardState::Review,
                created_at: now,
                modified_at: now,
            }],
            reviews: Vec::new(),
            media: Vec::new(),
        };

        let options = ExportOptions {
            include_scheduling: true,
            include_reviews: false,
            include_media: false,
            deck_ids: None,
        };

        let result = export_apkg_full(&path, &data, &options);
        if let Err(ref e) = result {
            panic!("Export failed with error: {:?}", e);
        }
        assert!(path.exists());

        let stats = result.unwrap();
        assert_eq!(stats.note_types_exported, 1);
        assert_eq!(stats.decks_exported, 1);
        assert_eq!(stats.notes_exported, 1);
        assert_eq!(stats.cards_exported, 1);
    }

    #[test]
    fn test_extract_media_references() {
        let html = r#"<img src="image.png"> [sound:audio.mp3] <img src="https://example.com/x.png">"#;
        let refs = extract_media_references(html);
        assert!(refs.contains(&"image.png".to_string()));
        assert!(refs.contains(&"audio.mp3".to_string()));
        assert!(!refs.iter().any(|r| r.starts_with("http")));
    }
}
