// Database queries

pub mod bulk;
pub mod deck;
pub mod stats;
pub mod tag;

use chrono::{DateTime, Utc};
use rusqlite::{params, Connection};

use super::connection::DbResult;
use super::models::{
    Card, CardState, CardTemplate, CardWithContent, Deck, DeckSettings, DeckStats,
    FieldDefinition, Media, Note, NoteType, Rating, ReviewLog,
};

// ============================================================================
// Note Type queries
// ============================================================================

pub fn get_all_note_types(conn: &Connection) -> DbResult<Vec<NoteType>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, fields, templates, css, created_at, modified_at FROM note_types ORDER BY name",
    )?;

    let note_types = stmt
        .query_map([], |row| {
            let fields_json: String = row.get(2)?;
            let templates_json: String = row.get(3)?;
            Ok(NoteType {
                id: row.get(0)?,
                name: row.get(1)?,
                fields: serde_json::from_str(&fields_json).unwrap_or_default(),
                templates: serde_json::from_str(&templates_json).unwrap_or_default(),
                css: row.get(4)?,
                created_at: row.get(5)?,
                modified_at: row.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(note_types)
}

pub fn get_note_type_by_id(conn: &Connection, id: i64) -> DbResult<Option<NoteType>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, fields, templates, css, created_at, modified_at FROM note_types WHERE id = ?",
    )?;

    let note_type = stmt
        .query_row([id], |row| {
            let fields_json: String = row.get(2)?;
            let templates_json: String = row.get(3)?;
            Ok(NoteType {
                id: row.get(0)?,
                name: row.get(1)?,
                fields: serde_json::from_str(&fields_json).unwrap_or_default(),
                templates: serde_json::from_str(&templates_json).unwrap_or_default(),
                css: row.get(4)?,
                created_at: row.get(5)?,
                modified_at: row.get(6)?,
            })
        })
        .ok();

    Ok(note_type)
}

pub fn get_note_type_by_name(conn: &Connection, name: &str) -> DbResult<Option<NoteType>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, fields, templates, css, created_at, modified_at FROM note_types WHERE name = ?",
    )?;

    let note_type = stmt
        .query_row([name], |row| {
            let fields_json: String = row.get(2)?;
            let templates_json: String = row.get(3)?;
            Ok(NoteType {
                id: row.get(0)?,
                name: row.get(1)?,
                fields: serde_json::from_str(&fields_json).unwrap_or_default(),
                templates: serde_json::from_str(&templates_json).unwrap_or_default(),
                css: row.get(4)?,
                created_at: row.get(5)?,
                modified_at: row.get(6)?,
            })
        })
        .ok();

    Ok(note_type)
}

pub fn insert_note_type(
    conn: &Connection,
    name: &str,
    fields: &[FieldDefinition],
    templates: &[CardTemplate],
    css: &str,
) -> DbResult<i64> {
    let fields_json = serde_json::to_string(fields).unwrap_or_else(|_| "[]".to_string());
    let templates_json = serde_json::to_string(templates).unwrap_or_else(|_| "[]".to_string());

    conn.execute(
        "INSERT INTO note_types (name, fields, templates, css) VALUES (?, ?, ?, ?)",
        params![name, fields_json, templates_json, css],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn update_note_type(
    conn: &Connection,
    id: i64,
    name: &str,
    fields: &[FieldDefinition],
    templates: &[CardTemplate],
    css: &str,
) -> DbResult<()> {
    let fields_json = serde_json::to_string(fields).unwrap_or_else(|_| "[]".to_string());
    let templates_json = serde_json::to_string(templates).unwrap_or_else(|_| "[]".to_string());

    conn.execute(
        "UPDATE note_types SET name = ?, fields = ?, templates = ?, css = ?, modified_at = datetime('now') WHERE id = ?",
        params![name, fields_json, templates_json, css, id],
    )?;
    Ok(())
}

pub fn delete_note_type(conn: &Connection, id: i64) -> DbResult<()> {
    conn.execute("DELETE FROM note_types WHERE id = ?", [id])?;
    Ok(())
}

// ============================================================================
// Note queries
// ============================================================================

pub fn get_note_by_id(conn: &Connection, id: i64) -> DbResult<Option<Note>> {
    let mut stmt = conn.prepare(
        "SELECT id, note_type_id, fields, tags, created_at, modified_at FROM notes WHERE id = ?",
    )?;

    let note = stmt
        .query_row([id], |row| {
            let fields_json: String = row.get(2)?;
            let tags_json: String = row.get(3)?;
            Ok(Note {
                id: row.get(0)?,
                note_type_id: row.get(1)?,
                fields: serde_json::from_str(&fields_json).unwrap_or_default(),
                tags: serde_json::from_str(&tags_json).unwrap_or_default(),
                created_at: row.get(4)?,
                modified_at: row.get(5)?,
            })
        })
        .ok();

    Ok(note)
}

pub fn get_notes_by_deck(conn: &Connection, deck_id: i64) -> DbResult<Vec<Note>> {
    let mut stmt = conn.prepare(
        "SELECT DISTINCT n.id, n.note_type_id, n.fields, n.tags, n.created_at, n.modified_at
         FROM notes n
         JOIN cards c ON c.note_id = n.id
         WHERE c.deck_id = ?
         ORDER BY n.created_at",
    )?;

    let notes = stmt
        .query_map([deck_id], |row| {
            let fields_json: String = row.get(2)?;
            let tags_json: String = row.get(3)?;
            Ok(Note {
                id: row.get(0)?,
                note_type_id: row.get(1)?,
                fields: serde_json::from_str(&fields_json).unwrap_or_default(),
                tags: serde_json::from_str(&tags_json).unwrap_or_default(),
                created_at: row.get(4)?,
                modified_at: row.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(notes)
}

/// Insert a note and auto-generate cards based on the note type templates
pub fn insert_note(
    conn: &Connection,
    note_type_id: i64,
    deck_id: i64,
    fields: &[String],
    tags: &[String],
) -> DbResult<i64> {
    let fields_json = serde_json::to_string(fields).unwrap_or_else(|_| "[]".to_string());
    let tags_json = serde_json::to_string(tags).unwrap_or_else(|_| "[]".to_string());

    // Insert the note
    conn.execute(
        "INSERT INTO notes (note_type_id, fields, tags) VALUES (?, ?, ?)",
        params![note_type_id, fields_json, tags_json],
    )?;
    let note_id = conn.last_insert_rowid();

    // Get the note type to know how many cards to create
    let note_type = get_note_type_by_id(conn, note_type_id)?;
    if let Some(nt) = note_type {
        // Create a card for each template (cards_ai trigger populates FTS on first card insert)
        for (idx, _template) in nt.templates.iter().enumerate() {
            conn.execute(
                "INSERT INTO cards (note_id, deck_id, template_index) VALUES (?, ?, ?)",
                params![note_id, deck_id, idx as i32],
            )?;
        }
    }

    Ok(note_id)
}

pub fn update_note(
    conn: &Connection,
    id: i64,
    fields: &[String],
    tags: &[String],
) -> DbResult<()> {
    let fields_json = serde_json::to_string(fields).unwrap_or_else(|_| "[]".to_string());
    let tags_json = serde_json::to_string(tags).unwrap_or_else(|_| "[]".to_string());

    conn.execute(
        "UPDATE notes SET fields = ?, tags = ?, modified_at = datetime('now') WHERE id = ?",
        params![fields_json, tags_json, id],
    )?;
    Ok(())
}

pub fn delete_note(conn: &Connection, id: i64) -> DbResult<()> {
    // Cards will be deleted by cascade
    conn.execute("DELETE FROM notes WHERE id = ?", [id])?;
    Ok(())
}

// ============================================================================
// Deck queries
// ============================================================================

pub fn get_all_decks(conn: &Connection) -> DbResult<Vec<Deck>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, settings, created_at, updated_at FROM decks ORDER BY name",
    )?;

    let decks = stmt
        .query_map([], |row| {
            let settings_json: Option<String> = row.get(3)?;
            let settings: DeckSettings = settings_json
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_default();
            Ok(Deck {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                settings,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(decks)
}

pub fn get_deck_by_id(conn: &Connection, id: i64) -> DbResult<Option<Deck>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, settings, created_at, updated_at FROM decks WHERE id = ?",
    )?;

    let deck = stmt
        .query_row([id], |row| {
            let settings_json: Option<String> = row.get(3)?;
            let settings: DeckSettings = settings_json
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_default();
            Ok(Deck {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                settings,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .ok();

    Ok(deck)
}

pub fn insert_deck(conn: &Connection, name: &str, description: Option<&str>) -> DbResult<i64> {
    let now = Utc::now();
    conn.execute(
        "INSERT INTO decks (name, description, settings, created_at, updated_at) VALUES (?, ?, '{}', ?, ?)",
        params![name, description, now, now],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn update_deck(
    conn: &Connection,
    id: i64,
    name: &str,
    description: Option<&str>,
) -> DbResult<()> {
    let now = Utc::now();
    conn.execute(
        "UPDATE decks SET name = ?, description = ?, updated_at = ? WHERE id = ?",
        params![name, description, now, id],
    )?;
    Ok(())
}

pub fn update_deck_settings(conn: &Connection, id: i64, settings: &DeckSettings) -> DbResult<()> {
    let settings_json = serde_json::to_string(settings).unwrap_or_else(|_| "{}".to_string());
    let now = Utc::now();
    conn.execute(
        "UPDATE decks SET settings = ?, updated_at = ? WHERE id = ?",
        params![settings_json, now, id],
    )?;
    Ok(())
}

pub fn delete_deck(conn: &Connection, id: i64) -> DbResult<()> {
    conn.execute("DELETE FROM decks WHERE id = ?", [id])?;
    Ok(())
}

// ============================================================================
// Card queries
// ============================================================================

pub fn get_card_by_id(conn: &Connection, id: i64) -> DbResult<Option<Card>> {
    let mut stmt = conn.prepare(
        "SELECT id, note_id, deck_id, template_index, due, interval, ease_factor, review_count, lapses, state, created_at, modified_at
         FROM cards WHERE id = ?",
    )?;

    let card = stmt
        .query_row([id], |row| {
            Ok(Card {
                id: row.get(0)?,
                note_id: row.get(1)?,
                deck_id: row.get(2)?,
                template_index: row.get(3)?,
                due: row.get(4)?,
                interval: row.get(5)?,
                ease_factor: row.get(6)?,
                review_count: row.get(7)?,
                lapses: row.get(8)?,
                state: CardState::from_str(&row.get::<_, String>(9)?),
                created_at: row.get(10)?,
                modified_at: row.get(11)?,
            })
        })
        .ok();

    Ok(card)
}

pub fn get_cards_by_deck(conn: &Connection, deck_id: i64) -> DbResult<Vec<Card>> {
    let mut stmt = conn.prepare(
        "SELECT id, note_id, deck_id, template_index, due, interval, ease_factor, review_count, lapses, state, created_at, modified_at
         FROM cards WHERE deck_id = ? ORDER BY created_at",
    )?;

    let cards = stmt
        .query_map([deck_id], |row| {
            Ok(Card {
                id: row.get(0)?,
                note_id: row.get(1)?,
                deck_id: row.get(2)?,
                template_index: row.get(3)?,
                due: row.get(4)?,
                interval: row.get(5)?,
                ease_factor: row.get(6)?,
                review_count: row.get(7)?,
                lapses: row.get(8)?,
                state: CardState::from_str(&row.get::<_, String>(9)?),
                created_at: row.get(10)?,
                modified_at: row.get(11)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(cards)
}

pub fn get_cards_by_note(conn: &Connection, note_id: i64) -> DbResult<Vec<Card>> {
    let mut stmt = conn.prepare(
        "SELECT id, note_id, deck_id, template_index, due, interval, ease_factor, review_count, lapses, state, created_at, modified_at
         FROM cards WHERE note_id = ? ORDER BY template_index",
    )?;

    let cards = stmt
        .query_map([note_id], |row| {
            Ok(Card {
                id: row.get(0)?,
                note_id: row.get(1)?,
                deck_id: row.get(2)?,
                template_index: row.get(3)?,
                due: row.get(4)?,
                interval: row.get(5)?,
                ease_factor: row.get(6)?,
                review_count: row.get(7)?,
                lapses: row.get(8)?,
                state: CardState::from_str(&row.get::<_, String>(9)?),
                created_at: row.get(10)?,
                modified_at: row.get(11)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(cards)
}

pub fn get_due_cards(conn: &Connection, deck_id: i64, limit: i32) -> DbResult<Vec<Card>> {
    let now = Utc::now();
    let mut stmt = conn.prepare(
        "SELECT id, note_id, deck_id, template_index, due, interval, ease_factor, review_count, lapses, state, created_at, modified_at
         FROM cards
         WHERE deck_id = ? AND (due IS NULL OR due <= ?) AND state != 'suspended'
         ORDER BY
           CASE state WHEN 'new' THEN 0 WHEN 'learning' THEN 1 ELSE 2 END,
           due
         LIMIT ?",
    )?;

    let cards = stmt
        .query_map(params![deck_id, now, limit], |row| {
            Ok(Card {
                id: row.get(0)?,
                note_id: row.get(1)?,
                deck_id: row.get(2)?,
                template_index: row.get(3)?,
                due: row.get(4)?,
                interval: row.get(5)?,
                ease_factor: row.get(6)?,
                review_count: row.get(7)?,
                lapses: row.get(8)?,
                state: CardState::from_str(&row.get::<_, String>(9)?),
                created_at: row.get(10)?,
                modified_at: row.get(11)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(cards)
}

/// Get a card with its rendered content
pub fn get_card_with_content(conn: &Connection, card_id: i64) -> DbResult<Option<CardWithContent>> {
    let card = match get_card_by_id(conn, card_id)? {
        Some(c) => c,
        None => return Ok(None),
    };

    let note = match get_note_by_id(conn, card.note_id)? {
        Some(n) => n,
        None => return Ok(None),
    };

    let note_type = match get_note_type_by_id(conn, note.note_type_id)? {
        Some(nt) => nt,
        None => return Ok(None),
    };

    let deck = match get_deck_by_id(conn, card.deck_id)? {
        Some(d) => d,
        None => return Ok(None),
    };

    let template = note_type
        .templates
        .get(card.template_index as usize)
        .cloned()
        .unwrap_or_else(|| CardTemplate {
            name: "Unknown".to_string(),
            qfmt: "{{Front}}".to_string(),
            afmt: "{{Back}}".to_string(),
            ord: 0,
        });

    // Render front and back by substituting field values
    let front = render_template(&template.qfmt, &note_type.fields, &note.fields);
    let back = render_template(&template.afmt, &note_type.fields, &note.fields)
        .replace("{{FrontSide}}", &front);

    Ok(Some(CardWithContent {
        card,
        front,
        back,
        note_type_name: note_type.name,
        deck_name: deck.name,
    }))
}

/// Render a template by substituting field placeholders
fn render_template(template: &str, field_defs: &[FieldDefinition], field_values: &[String]) -> String {
    let mut result = template.to_string();

    for (def, value) in field_defs.iter().zip(field_values.iter()) {
        let placeholder = format!("{{{{{}}}}}", def.name);
        result = result.replace(&placeholder, value);
    }

    result
}

pub fn update_card_schedule(
    conn: &Connection,
    id: i64,
    state: CardState,
    due: DateTime<Utc>,
    interval: i32,
    ease_factor: f64,
    review_count: i32,
    lapses: i32,
) -> DbResult<()> {
    conn.execute(
        "UPDATE cards SET state = ?, due = ?, interval = ?, ease_factor = ?, review_count = ?, lapses = ?, modified_at = datetime('now') WHERE id = ?",
        params![state.as_str(), due, interval, ease_factor, review_count, lapses, id],
    )?;
    Ok(())
}

pub fn move_card_to_deck(conn: &Connection, card_id: i64, deck_id: i64) -> DbResult<()> {
    conn.execute(
        "UPDATE cards SET deck_id = ?, modified_at = datetime('now') WHERE id = ?",
        params![deck_id, card_id],
    )?;
    Ok(())
}

pub fn delete_card(conn: &Connection, id: i64) -> DbResult<()> {
    conn.execute("DELETE FROM cards WHERE id = ?", [id])?;
    Ok(())
}

// ============================================================================
// Media queries
// ============================================================================

pub fn get_media_by_filename(conn: &Connection, filename: &str) -> DbResult<Option<Media>> {
    let mut stmt = conn.prepare(
        "SELECT id, filename, hash, mime_type, size, created_at FROM media WHERE filename = ?",
    )?;

    let media = stmt
        .query_row([filename], |row| {
            Ok(Media {
                id: row.get(0)?,
                filename: row.get(1)?,
                hash: row.get(2)?,
                mime_type: row.get(3)?,
                size: row.get(4)?,
                created_at: row.get(5)?,
            })
        })
        .ok();

    Ok(media)
}

pub fn get_media_by_hash(conn: &Connection, hash: &str) -> DbResult<Option<Media>> {
    let mut stmt = conn.prepare(
        "SELECT id, filename, hash, mime_type, size, created_at FROM media WHERE hash = ?",
    )?;

    let media = stmt
        .query_row([hash], |row| {
            Ok(Media {
                id: row.get(0)?,
                filename: row.get(1)?,
                hash: row.get(2)?,
                mime_type: row.get(3)?,
                size: row.get(4)?,
                created_at: row.get(5)?,
            })
        })
        .ok();

    Ok(media)
}

pub fn store_media(
    conn: &Connection,
    filename: &str,
    hash: &str,
    mime_type: Option<&str>,
    size: i64,
    data: Option<&[u8]>,
    path: Option<&str>,
) -> DbResult<i64> {
    conn.execute(
        "INSERT INTO media (filename, hash, mime_type, size, data, path) VALUES (?, ?, ?, ?, ?, ?)",
        params![filename, hash, mime_type, size, data, path],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn get_media_data(conn: &Connection, id: i64) -> DbResult<Option<Vec<u8>>> {
    let data: Option<Vec<u8>> = conn
        .query_row("SELECT data FROM media WHERE id = ?", [id], |row| row.get(0))
        .ok()
        .flatten();
    Ok(data)
}

pub fn delete_media(conn: &Connection, id: i64) -> DbResult<()> {
    conn.execute("DELETE FROM media WHERE id = ?", [id])?;
    Ok(())
}

pub fn delete_unused_media(conn: &Connection) -> DbResult<i32> {
    let count = conn.execute(
        "DELETE FROM media WHERE id NOT IN (SELECT DISTINCT media_id FROM media_refs)",
        [],
    )?;
    Ok(count as i32)
}

// ============================================================================
// Review Log queries
// ============================================================================

pub fn append_review_log(
    conn: &Connection,
    card_id: i64,
    ease: Rating,
    interval: i32,
    last_interval: i32,
    time_taken_ms: i64,
) -> DbResult<i64> {
    conn.execute(
        "INSERT INTO review_log (card_id, ease, interval, last_interval, time_taken_ms) VALUES (?, ?, ?, ?, ?)",
        params![card_id, ease.as_i32(), interval, last_interval, time_taken_ms],
    )?;
    Ok(conn.last_insert_rowid())
}

/// Append a review log entry with full previous card state for undo support
pub fn append_review_log_with_state(
    conn: &Connection,
    card_id: i64,
    ease: Rating,
    interval: i32,
    last_interval: i32,
    time_taken_ms: i64,
    last_state: CardState,
    last_ease_factor: f64,
    last_review_count: i32,
    last_lapses: i32,
    last_due: Option<DateTime<Utc>>,
) -> DbResult<i64> {
    conn.execute(
        "INSERT INTO review_log (card_id, ease, interval, last_interval, time_taken_ms, last_state, last_ease_factor, last_review_count, last_lapses, last_due) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![
            card_id,
            ease.as_i32(),
            interval,
            last_interval,
            time_taken_ms,
            last_state.as_str(),
            last_ease_factor,
            last_review_count,
            last_lapses,
            last_due
        ],
    )?;
    Ok(conn.last_insert_rowid())
}

/// Get the most recent review log entry for a card
pub fn get_last_review_for_card(conn: &Connection, card_id: i64) -> DbResult<Option<ReviewLog>> {
    let mut stmt = conn.prepare(
        "SELECT id, card_id, ease, interval, last_interval, time_taken_ms, reviewed_at, last_state, last_ease_factor, last_review_count, last_lapses, last_due
         FROM review_log WHERE card_id = ? ORDER BY reviewed_at DESC, id DESC LIMIT 1",
    )?;

    let review = stmt
        .query_row([card_id], |row| {
            Ok(ReviewLog {
                id: row.get(0)?,
                card_id: row.get(1)?,
                ease: Rating::from_i32(row.get(2)?).unwrap_or(Rating::Good),
                interval: row.get(3)?,
                last_interval: row.get(4)?,
                time_taken_ms: row.get(5)?,
                reviewed_at: row.get(6)?,
                last_state: row.get::<_, Option<String>>(7)?.map(|s| CardState::from_str(&s)),
                last_ease_factor: row.get(8)?,
                last_review_count: row.get(9)?,
                last_lapses: row.get(10)?,
                last_due: row.get(11)?,
            })
        })
        .ok();

    Ok(review)
}

/// Delete a review log entry by ID
pub fn delete_review_log(conn: &Connection, id: i64) -> DbResult<()> {
    conn.execute("DELETE FROM review_log WHERE id = ?", [id])?;
    Ok(())
}

pub fn get_review_log_by_card(conn: &Connection, card_id: i64) -> DbResult<Vec<ReviewLog>> {
    let mut stmt = conn.prepare(
        "SELECT id, card_id, ease, interval, last_interval, time_taken_ms, reviewed_at, last_state, last_ease_factor, last_review_count, last_lapses, last_due
         FROM review_log WHERE card_id = ? ORDER BY reviewed_at",
    )?;

    let reviews = stmt
        .query_map([card_id], |row| {
            Ok(ReviewLog {
                id: row.get(0)?,
                card_id: row.get(1)?,
                ease: Rating::from_i32(row.get(2)?).unwrap_or(Rating::Good),
                interval: row.get(3)?,
                last_interval: row.get(4)?,
                time_taken_ms: row.get(5)?,
                reviewed_at: row.get(6)?,
                last_state: row.get::<_, Option<String>>(7)?.map(|s| CardState::from_str(&s)),
                last_ease_factor: row.get(8)?,
                last_review_count: row.get(9)?,
                last_lapses: row.get(10)?,
                last_due: row.get(11)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(reviews)
}

pub fn get_review_log_in_range(
    conn: &Connection,
    start: DateTime<Utc>,
    end: DateTime<Utc>,
) -> DbResult<Vec<ReviewLog>> {
    let mut stmt = conn.prepare(
        "SELECT id, card_id, ease, interval, last_interval, time_taken_ms, reviewed_at, last_state, last_ease_factor, last_review_count, last_lapses, last_due
         FROM review_log WHERE reviewed_at >= ? AND reviewed_at <= ? ORDER BY reviewed_at",
    )?;

    let reviews = stmt
        .query_map(params![start, end], |row| {
            Ok(ReviewLog {
                id: row.get(0)?,
                card_id: row.get(1)?,
                ease: Rating::from_i32(row.get(2)?).unwrap_or(Rating::Good),
                interval: row.get(3)?,
                last_interval: row.get(4)?,
                time_taken_ms: row.get(5)?,
                reviewed_at: row.get(6)?,
                last_state: row.get::<_, Option<String>>(7)?.map(|s| CardState::from_str(&s)),
                last_ease_factor: row.get(8)?,
                last_review_count: row.get(9)?,
                last_lapses: row.get(10)?,
                last_due: row.get(11)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(reviews)
}

pub fn get_reviews_today(conn: &Connection) -> DbResult<i32> {
    let today = Utc::now().date_naive();
    let count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM review_log WHERE date(reviewed_at) = ?",
        [today.to_string()],
        |row| row.get(0),
    )?;
    Ok(count)
}

// ============================================================================
// Stats queries
// ============================================================================

pub fn get_deck_stats(conn: &Connection, deck_id: i64) -> DbResult<DeckStats> {
    let now = Utc::now();

    let total: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ?",
        [deck_id],
        |row| row.get(0),
    )?;

    let new: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ? AND state = 'new'",
        [deck_id],
        |row| row.get(0),
    )?;

    let learning: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ? AND state = 'learning'",
        [deck_id],
        |row| row.get(0),
    )?;

    let review: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ? AND state = 'review'",
        [deck_id],
        |row| row.get(0),
    )?;

    let due: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ? AND (due IS NULL OR due <= ?) AND state != 'suspended'",
        params![deck_id, now],
        |row| row.get(0),
    )?;

    Ok(DeckStats {
        deck_id,
        total_cards: total,
        new_cards: new,
        learning_cards: learning,
        review_cards: review,
        due_cards: due,
    })
}

// ============================================================================
// Optimized batch queries for performance
// ============================================================================

/// Get due cards with their content in a single optimized query
/// This avoids the N+1 query problem by fetching all needed data in one go
pub fn get_due_cards_with_content(
    conn: &Connection,
    deck_id: i64,
    limit: i32,
) -> DbResult<Vec<CardWithContent>> {
    let now = Utc::now();

    // Single query that joins cards, notes, note_types, and decks
    let mut stmt = conn.prepare(
        "SELECT
            c.id, c.note_id, c.deck_id, c.template_index, c.due, c.interval,
            c.ease_factor, c.review_count, c.lapses, c.state, c.created_at, c.modified_at,
            n.fields, n.tags, n.note_type_id,
            nt.name as note_type_name, nt.fields as field_defs, nt.templates,
            d.name as deck_name
         FROM cards c
         JOIN notes n ON c.note_id = n.id
         JOIN note_types nt ON n.note_type_id = nt.id
         JOIN decks d ON c.deck_id = d.id
         WHERE c.deck_id = ? AND (c.due IS NULL OR c.due <= ?) AND c.state != 'suspended'
         ORDER BY
           CASE c.state WHEN 'new' THEN 0 WHEN 'learning' THEN 1 ELSE 2 END,
           c.due
         LIMIT ?",
    )?;

    let cards = stmt
        .query_map(params![deck_id, now, limit], |row| {
            // Parse card
            let card = Card {
                id: row.get(0)?,
                note_id: row.get(1)?,
                deck_id: row.get(2)?,
                template_index: row.get(3)?,
                due: row.get(4)?,
                interval: row.get(5)?,
                ease_factor: row.get(6)?,
                review_count: row.get(7)?,
                lapses: row.get(8)?,
                state: CardState::from_str(&row.get::<_, String>(9)?),
                created_at: row.get(10)?,
                modified_at: row.get(11)?,
            };

            // Parse note fields
            let fields_json: String = row.get(12)?;
            let field_values: Vec<String> = serde_json::from_str(&fields_json).unwrap_or_default();

            // Parse note type info for template rendering
            let note_type_name: String = row.get(15)?;
            let field_defs_json: String = row.get(16)?;
            let templates_json: String = row.get(17)?;
            let deck_name: String = row.get(18)?;

            let field_defs: Vec<FieldDefinition> =
                serde_json::from_str(&field_defs_json).unwrap_or_default();
            let templates: Vec<CardTemplate> =
                serde_json::from_str(&templates_json).unwrap_or_default();

            // Get the template for this card
            let template = templates
                .get(card.template_index as usize)
                .cloned()
                .unwrap_or_else(|| CardTemplate {
                    name: "Unknown".to_string(),
                    qfmt: "{{Front}}".to_string(),
                    afmt: "{{Back}}".to_string(),
                    ord: 0,
                });

            // Render front and back
            let front = render_template(&template.qfmt, &field_defs, &field_values);
            let back = render_template(&template.afmt, &field_defs, &field_values)
                .replace("{{FrontSide}}", &front);

            Ok(CardWithContent {
                card,
                front,
                back,
                note_type_name,
                deck_name,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(cards)
}

/// Get deck stats in a single optimized query instead of multiple queries
pub fn get_deck_stats_optimized(conn: &Connection, deck_id: i64) -> DbResult<DeckStats> {
    let now = Utc::now();

    // Single query with conditional counts
    let mut stmt = conn.prepare(
        "SELECT
            COUNT(*) as total,
            SUM(CASE WHEN state = 'new' THEN 1 ELSE 0 END) as new_count,
            SUM(CASE WHEN state = 'learning' THEN 1 ELSE 0 END) as learning_count,
            SUM(CASE WHEN state = 'review' THEN 1 ELSE 0 END) as review_count,
            SUM(CASE WHEN (due IS NULL OR due <= ?) AND state != 'suspended' THEN 1 ELSE 0 END) as due_count
         FROM cards
         WHERE deck_id = ?",
    )?;

    let stats = stmt.query_row(params![now, deck_id], |row| {
        Ok(DeckStats {
            deck_id,
            total_cards: row.get(0)?,
            new_cards: row.get(1)?,
            learning_cards: row.get(2)?,
            review_cards: row.get(3)?,
            due_cards: row.get(4)?,
        })
    })?;

    Ok(stats)
}

/// Get stats for all decks in a single query (batch operation)
pub fn get_all_deck_stats(conn: &Connection) -> DbResult<Vec<DeckStats>> {
    let now = Utc::now();

    let mut stmt = conn.prepare(
        "SELECT
            deck_id,
            COUNT(*) as total,
            SUM(CASE WHEN state = 'new' THEN 1 ELSE 0 END) as new_count,
            SUM(CASE WHEN state = 'learning' THEN 1 ELSE 0 END) as learning_count,
            SUM(CASE WHEN state = 'review' THEN 1 ELSE 0 END) as review_count,
            SUM(CASE WHEN (due IS NULL OR due <= ?) AND state != 'suspended' THEN 1 ELSE 0 END) as due_count
         FROM cards
         GROUP BY deck_id",
    )?;

    let stats = stmt
        .query_map([now], |row| {
            Ok(DeckStats {
                deck_id: row.get(0)?,
                total_cards: row.get(1)?,
                new_cards: row.get(2)?,
                learning_cards: row.get(3)?,
                review_cards: row.get(4)?,
                due_cards: row.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(stats)
}
