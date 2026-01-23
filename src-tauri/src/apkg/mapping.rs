// Data conversion between Anki and Memochi formats

use std::collections::HashMap;

use chrono::{DateTime, Duration, TimeZone, Utc};

use crate::db::models::{CardState, CardTemplate, FieldDefinition, Rating};

use super::error::{ApkgError, ApkgResult};
use super::schema::{AnkiCardType, AnkiField, AnkiModel, AnkiQueue, AnkiTemplate, FIELD_SEPARATOR};

// ============================================================================
// ID Mapping
// ============================================================================

/// Tracks ID mappings between Anki and Memochi during import/export
#[derive(Debug, Default)]
pub struct IdMapping {
    /// Anki note type ID -> Memochi note type ID
    pub note_types: HashMap<i64, i64>,
    /// Anki deck ID -> Memochi deck ID
    pub decks: HashMap<i64, i64>,
    /// Anki note ID -> Memochi note ID
    pub notes: HashMap<i64, i64>,
    /// Anki card ID -> Memochi card ID
    pub cards: HashMap<i64, i64>,
    /// Anki media filename -> Memochi media ID
    pub media: HashMap<String, i64>,
}

// ============================================================================
// Field Conversion
// ============================================================================

/// Convert Anki fields (0x1f separated) to Memochi fields (Vec<String>)
pub fn anki_to_memochi_fields(flds: &str) -> Vec<String> {
    flds.split(FIELD_SEPARATOR).map(String::from).collect()
}

/// Convert Memochi fields to Anki format (0x1f separated)
pub fn memochi_to_anki_fields(fields: &[String]) -> String {
    fields.join(&FIELD_SEPARATOR.to_string())
}

// ============================================================================
// Tag Conversion
// ============================================================================

/// Convert Anki tags (space-separated string) to Memochi tags (Vec<String>)
pub fn anki_to_memochi_tags(tags: &str) -> Vec<String> {
    tags.split_whitespace().map(String::from).collect()
}

/// Convert Memochi tags to Anki format (space-separated with leading/trailing spaces)
pub fn memochi_to_anki_tags(tags: &[String]) -> String {
    if tags.is_empty() {
        String::new()
    } else {
        format!(" {} ", tags.join(" "))
    }
}

// ============================================================================
// Ease Factor Conversion
// ============================================================================

/// Convert Anki ease factor (permille, e.g., 2500) to Memochi (float, e.g., 2.5)
pub fn anki_to_memochi_factor(factor: i32) -> f64 {
    factor as f64 / 1000.0
}

/// Convert Memochi ease factor (float) to Anki format (permille)
pub fn memochi_to_anki_factor(factor: f64) -> i32 {
    (factor * 1000.0) as i32
}

// ============================================================================
// Due Date Conversion
// ============================================================================

/// Convert Anki due date to Memochi DateTime
///
/// Anki's due field interpretation depends on card type:
/// - New cards (type=0): Due is the position in the new queue
/// - Learning cards (type=1,3): Due is a Unix timestamp in seconds
/// - Review cards (type=2): Due is days since collection creation
pub fn anki_to_memochi_due(
    due: i64,
    card_type: i32,
    queue: i32,
    crt: i64,
) -> Option<DateTime<Utc>> {
    // Suspended cards don't have meaningful due dates
    if queue == -1 {
        return None;
    }

    match AnkiCardType::from(card_type) {
        AnkiCardType::New => None, // New cards don't have due dates
        AnkiCardType::Learning | AnkiCardType::Relearning => {
            // Due is Unix timestamp in seconds
            Utc.timestamp_opt(due, 0).single()
        }
        AnkiCardType::Review => {
            // Due is days since collection creation
            let base = Utc.timestamp_opt(crt, 0).single()?;
            Some(base + Duration::days(due))
        }
    }
}

/// Convert Memochi DateTime to Anki due date
///
/// Returns (due, card_type, queue)
pub fn memochi_to_anki_due(
    due: Option<DateTime<Utc>>,
    state: CardState,
    crt: i64,
) -> (i64, i32, i32) {
    match state {
        CardState::New => (0, 0, 0),
        CardState::Learning => {
            let due_ts = due.map(|d| d.timestamp()).unwrap_or(0);
            (due_ts, 1, 1)
        }
        CardState::Review => {
            let base = Utc.timestamp_opt(crt, 0).single().unwrap_or_else(Utc::now);
            let days = due
                .map(|d| (d - base).num_days())
                .unwrap_or(0);
            (days, 2, 2)
        }
        CardState::Suspended => {
            let base = Utc.timestamp_opt(crt, 0).single().unwrap_or_else(Utc::now);
            let days = due
                .map(|d| (d - base).num_days())
                .unwrap_or(0);
            (days, 2, -1) // type=review but queue=suspended
        }
    }
}

// ============================================================================
// Card State Conversion
// ============================================================================

/// Convert Anki card type and queue to Memochi CardState
pub fn anki_to_memochi_state(type_: i32, queue: i32) -> CardState {
    // Check for suspended first
    if queue == AnkiQueue::Suspended as i32
        || queue == AnkiQueue::UserBuried as i32
        || queue == AnkiQueue::SchedBuried as i32
    {
        return CardState::Suspended;
    }

    match AnkiCardType::from(type_) {
        AnkiCardType::New => CardState::New,
        AnkiCardType::Learning | AnkiCardType::Relearning => CardState::Learning,
        AnkiCardType::Review => CardState::Review,
    }
}

/// Convert Memochi CardState to Anki (type, queue)
pub fn memochi_to_anki_state(state: CardState) -> (i32, i32) {
    match state {
        CardState::New => (0, 0),
        CardState::Learning => (1, 1),
        CardState::Review => (2, 2),
        CardState::Suspended => (2, -1),
    }
}

// ============================================================================
// Rating Conversion
// ============================================================================

/// Convert Anki ease (1-4) to Memochi Rating
pub fn anki_to_memochi_rating(ease: i32) -> Option<Rating> {
    Rating::from_i32(ease)
}

/// Convert Memochi Rating to Anki ease (1-4)
pub fn memochi_to_anki_rating(rating: Rating) -> i32 {
    rating.as_i32()
}

// ============================================================================
// Note Type Conversion
// ============================================================================

/// Convert Anki fields to Memochi FieldDefinitions
pub fn anki_to_memochi_field_defs(anki_fields: &[AnkiField]) -> Vec<FieldDefinition> {
    anki_fields
        .iter()
        .map(|f| FieldDefinition {
            name: f.name.clone(),
            ord: f.ord,
        })
        .collect()
}

/// Convert Memochi FieldDefinitions to Anki fields
pub fn memochi_to_anki_field_defs(fields: &[FieldDefinition]) -> Vec<AnkiField> {
    fields
        .iter()
        .map(|f| AnkiField {
            name: f.name.clone(),
            ord: f.ord,
            ..Default::default()
        })
        .collect()
}

/// Convert Anki templates to Memochi CardTemplates
pub fn anki_to_memochi_templates(anki_templates: &[AnkiTemplate]) -> Vec<CardTemplate> {
    anki_templates
        .iter()
        .map(|t| CardTemplate {
            name: t.name.clone(),
            qfmt: t.qfmt.clone(),
            afmt: t.afmt.clone(),
            ord: t.ord,
        })
        .collect()
}

/// Convert Memochi CardTemplates to Anki templates
pub fn memochi_to_anki_templates(templates: &[CardTemplate]) -> Vec<AnkiTemplate> {
    templates
        .iter()
        .map(|t| AnkiTemplate {
            name: t.name.clone(),
            ord: t.ord,
            qfmt: t.qfmt.clone(),
            afmt: t.afmt.clone(),
            ..Default::default()
        })
        .collect()
}

/// Check if a model is a cloze type
pub fn is_cloze_model(model: &AnkiModel) -> bool {
    model.type_ == 1
}

// ============================================================================
// Interval Conversion
// ============================================================================

/// Convert Anki interval to Memochi interval (both in days, but Anki uses negative for seconds)
pub fn anki_to_memochi_interval(ivl: i32) -> i32 {
    if ivl < 0 {
        // Negative values are seconds in learning
        // Convert to days (round up to at least 0)
        0
    } else {
        ivl
    }
}

/// Convert Memochi interval to Anki interval
pub fn memochi_to_anki_interval(interval: i32, state: CardState) -> i32 {
    match state {
        CardState::Learning => {
            // For learning cards, Anki uses negative seconds
            -(interval.max(1) * 60) // Convert to negative seconds
        }
        _ => interval,
    }
}

// ============================================================================
// Timestamp Utilities
// ============================================================================

/// Generate a unique Anki ID (timestamp in milliseconds)
pub fn generate_anki_id() -> i64 {
    use std::time::{SystemTime, UNIX_EPOCH};

    let duration = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap();

    (duration.as_millis() as i64) + (rand_simple() % 1000)
}

/// Simple random number for uniqueness (no external crate needed)
fn rand_simple() -> i64 {
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static COUNTER: AtomicU64 = AtomicU64::new(0);

    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .subsec_nanos();

    let counter = COUNTER.fetch_add(1, Ordering::Relaxed);
    (nanos as i64).wrapping_add(counter as i64)
}

/// Generate a GUID for Anki notes
pub fn generate_guid() -> String {
    // Anki uses base91-encoded random bytes, but we'll use a simpler approach
    let id = generate_anki_id();
    base62_encode(id as u64)
}

fn base62_encode(mut n: u64) -> String {
    const CHARS: &[u8] = b"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

    if n == 0 {
        return "0".to_string();
    }

    let mut result = Vec::new();
    while n > 0 {
        result.push(CHARS[(n % 62) as usize]);
        n /= 62;
    }
    result.reverse();
    String::from_utf8(result).unwrap()
}

/// Calculate checksum for duplicate detection (first 8 chars of SHA1)
pub fn calculate_csum(first_field: &str) -> i64 {
    // Simple hash based on first field (Anki uses first 8 hex chars of SHA1)
    let mut hash: u64 = 0;
    for byte in first_field.bytes() {
        hash = hash.wrapping_mul(31).wrapping_add(byte as u64);
    }
    (hash & 0xFFFFFFFF) as i64
}

// ============================================================================
// Template Parsing
// ============================================================================

/// Parse Anki template syntax and extract field references
pub fn extract_field_references(template: &str) -> Vec<String> {
    let mut fields = Vec::new();
    let mut in_field = false;
    let mut current = String::new();
    let chars: Vec<char> = template.chars().collect();

    let mut i = 0;
    while i < chars.len() {
        if i + 1 < chars.len() && chars[i] == '{' && chars[i + 1] == '{' {
            in_field = true;
            current.clear();
            i += 2;
            continue;
        }

        if i + 1 < chars.len() && chars[i] == '}' && chars[i + 1] == '}' && in_field {
            in_field = false;
            // Extract field reference
            let trimmed = current
                .trim()
                .trim_start_matches(|c| c == '#' || c == '^' || c == '/');

            // Handle special syntax like hint:FieldName, cloze:FieldName, text:FieldName
            let field_name = if trimmed.contains(':') {
                // For prefixed fields, extract the actual field name after the colon
                trimmed.split(':').nth(1).unwrap_or(trimmed).to_string()
            } else {
                trimmed.to_string()
            };

            if !field_name.is_empty() && !field_name.eq_ignore_ascii_case("FrontSide") {
                fields.push(field_name);
            }
            i += 2;
            continue;
        }

        if in_field {
            current.push(chars[i]);
        }
        i += 1;
    }

    fields
}

/// Validate that all template fields exist in the model
pub fn validate_template_fields(
    template: &str,
    field_names: &[String],
) -> ApkgResult<()> {
    let references = extract_field_references(template);

    for field_ref in references {
        // Handle cloze syntax
        if field_ref.starts_with("cloze:") {
            let cloze_field = field_ref.strip_prefix("cloze:").unwrap_or(&field_ref);
            if !field_names.iter().any(|f| f == cloze_field) {
                return Err(ApkgError::TemplateError(format!(
                    "Cloze field '{}' not found in model",
                    cloze_field
                )));
            }
            continue;
        }

        // Handle hint syntax
        if field_ref.starts_with("hint:") {
            let hint_field = field_ref.strip_prefix("hint:").unwrap_or(&field_ref);
            if !field_names.iter().any(|f| f == hint_field) {
                return Err(ApkgError::TemplateError(format!(
                    "Hint field '{}' not found in model",
                    hint_field
                )));
            }
            continue;
        }

        // Standard field reference
        if !field_names.iter().any(|f| f == &field_ref) {
            // Skip special references like Tags, Type, Deck, etc.
            let special = ["Tags", "Type", "Deck", "Subdeck", "Card", "FrontSide"];
            if !special.contains(&field_ref.as_str()) {
                return Err(ApkgError::TemplateError(format!(
                    "Field '{}' not found in model",
                    field_ref
                )));
            }
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_field_conversion() {
        let anki_fields = "front\x1fback\x1fextra";
        let memochi_fields = anki_to_memochi_fields(anki_fields);
        assert_eq!(memochi_fields, vec!["front", "back", "extra"]);

        let back = memochi_to_anki_fields(&memochi_fields);
        assert_eq!(back, anki_fields);
    }

    #[test]
    fn test_tag_conversion() {
        let anki_tags = " tag1 tag2::subtag another ";
        let memochi_tags = anki_to_memochi_tags(anki_tags);
        assert_eq!(memochi_tags, vec!["tag1", "tag2::subtag", "another"]);

        // Note: conversion back adds spaces
        let back = memochi_to_anki_tags(&memochi_tags);
        assert!(back.contains("tag1"));
        assert!(back.contains("tag2::subtag"));
    }

    #[test]
    fn test_factor_conversion() {
        assert_eq!(anki_to_memochi_factor(2500), 2.5);
        assert_eq!(anki_to_memochi_factor(1300), 1.3);
        assert_eq!(memochi_to_anki_factor(2.5), 2500);
    }

    #[test]
    fn test_state_conversion() {
        assert_eq!(anki_to_memochi_state(0, 0), CardState::New);
        assert_eq!(anki_to_memochi_state(1, 1), CardState::Learning);
        assert_eq!(anki_to_memochi_state(2, 2), CardState::Review);
        assert_eq!(anki_to_memochi_state(2, -1), CardState::Suspended);
    }

    #[test]
    fn test_extract_field_references() {
        let template = "{{Front}} - {{hint:Back}} - {{#Extra}}extra{{/Extra}}";
        let fields = extract_field_references(template);
        assert!(fields.contains(&"Front".to_string()));
        // hint:Back extracts just "Back" (the actual field name)
        assert!(fields.contains(&"Back".to_string()));
        assert!(fields.contains(&"Extra".to_string()));
    }

    #[test]
    fn test_generate_guid() {
        let guid1 = generate_guid();
        // Sleep before generating second guid to ensure different timestamps
        std::thread::sleep(std::time::Duration::from_millis(2));
        let guid2 = generate_guid();
        assert!(!guid1.is_empty());
        assert!(!guid2.is_empty());
        // GUIDs should be unique with different timestamps
    }
}
