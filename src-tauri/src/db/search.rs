// FTS5 search query builder and search functions

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

use super::connection::DbResult;
use super::models::{Card, CardState, CardTemplate, CardWithContent, FieldDefinition, Highlight, SearchResult};
use super::queries::get_card_with_content;

/// A search query with filters
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SearchQuery {
    pub text: Option<String>,
    pub deck: Option<String>,
    pub tags: Vec<String>,
    pub state: Option<CardState>,
    pub note_type: Option<String>,
    pub limit: Option<i32>,
}

impl SearchQuery {
    /// Parse a search query string into a SearchQuery struct
    /// Supports Anki-style query syntax:
    /// - `deck:Japanese` - filter by deck name
    /// - `tag:verb` - filter by tag
    /// - `is:due` / `is:new` / `is:suspended` - filter by state
    /// - `type:Basic` - filter by note type
    /// - Any other text is treated as a full-text search
    pub fn parse(query: &str) -> Self {
        let mut result = SearchQuery::default();
        let mut text_parts = Vec::new();

        for part in query.split_whitespace() {
            if let Some(deck) = part.strip_prefix("deck:") {
                result.deck = Some(deck.to_string());
            } else if let Some(tag) = part.strip_prefix("tag:") {
                result.tags.push(tag.to_string());
            } else if let Some(state) = part.strip_prefix("is:") {
                result.state = match state {
                    "new" => Some(CardState::New),
                    "learning" => Some(CardState::Learning),
                    "review" | "due" => Some(CardState::Review),
                    "suspended" => Some(CardState::Suspended),
                    _ => None,
                };
            } else if let Some(note_type) = part.strip_prefix("type:") {
                result.note_type = Some(note_type.to_string());
            } else {
                text_parts.push(part);
            }
        }

        if !text_parts.is_empty() {
            result.text = Some(text_parts.join(" "));
        }

        result
    }
}

/// Escape special FTS5 characters and format for search
fn escape_fts5_query(query: &str) -> String {
    // FTS5 special characters: " - * ( ) : ^ + -
    // For a simple prefix search, we escape/remove special chars and add * for prefix matching
    let escaped = query
        .replace('"', "")
        .replace('*', "")
        .replace('(', "")
        .replace(')', "")
        .replace(':', "")
        .replace('^', "")
        .replace('+', "")
        .replace('-', " "); // Replace hyphen with space to split words

    // Split into words and add prefix matching
    escaped
        .split_whitespace()
        .filter(|word| !word.is_empty())
        .map(|word| format!("{}*", word))
        .collect::<Vec<_>>()
        .join(" ")
}

/// Search for cards matching the query
pub fn search_cards(
    conn: &Connection,
    query: &SearchQuery,
    limit: i32,
) -> DbResult<Vec<CardWithContent>> {
    // If there's text to search, use FTS
    if let Some(text) = &query.text {
        search_with_fts(conn, text, query, limit)
    } else {
        // No text search, just filter
        search_without_fts(conn, query, limit)
    }
}

/// Search using FTS5
fn search_with_fts(
    conn: &Connection,
    text: &str,
    query: &SearchQuery,
    limit: i32,
) -> DbResult<Vec<CardWithContent>> {
    let escaped = escape_fts5_query(text);

    // Search the FTS table to get matching card_ids (one FTS row per card)
    let mut fts_stmt = conn.prepare(
        "SELECT card_id FROM cards_fts WHERE cards_fts MATCH ? LIMIT ?",
    )?;

    let card_ids: Vec<i64> = fts_stmt
        .query_map(params![escaped, limit * 2], |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;

    if card_ids.is_empty() {
        return Ok(Vec::new());
    }

    // Apply additional filters
    let placeholders = card_ids.iter().map(|_| "?").collect::<Vec<_>>().join(",");

    let mut sql = format!(
        r#"SELECT c.id
           FROM cards c
           JOIN notes n ON n.id = c.note_id
           JOIN note_types nt ON nt.id = n.note_type_id
           JOIN decks d ON d.id = c.deck_id
           WHERE c.id IN ({})
        "#,
        placeholders
    );

    let mut params_vec: Vec<Box<dyn rusqlite::ToSql>> = card_ids
        .iter()
        .map(|id| Box::new(*id) as Box<dyn rusqlite::ToSql>)
        .collect();

    if let Some(deck) = &query.deck {
        sql.push_str(" AND d.name = ?");
        params_vec.push(Box::new(deck.clone()));
    }

    for tag in &query.tags {
        sql.push_str(" AND n.tags LIKE ?");
        params_vec.push(Box::new(format!("%\"{}\"%%", tag)));
    }

    if let Some(state) = &query.state {
        sql.push_str(" AND c.state = ?");
        params_vec.push(Box::new(state.as_str().to_string()));
    }

    if let Some(note_type) = &query.note_type {
        sql.push_str(" AND nt.name = ?");
        params_vec.push(Box::new(note_type.clone()));
    }

    sql.push_str(" ORDER BY c.id LIMIT ?");
    params_vec.push(Box::new(limit));

    let mut stmt = conn.prepare(&sql)?;
    let params_refs: Vec<&dyn rusqlite::ToSql> = params_vec.iter().map(|p| p.as_ref()).collect();

    let filtered_ids: Vec<i64> = stmt
        .query_map(params_refs.as_slice(), |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;

    let mut results = Vec::new();
    for card_id in filtered_ids {
        if let Some(card_with_content) = get_card_with_content(conn, card_id)? {
            results.push(card_with_content);
        }
    }

    Ok(results)
}

/// Search without FTS (just filters)
fn search_without_fts(
    conn: &Connection,
    query: &SearchQuery,
    limit: i32,
) -> DbResult<Vec<CardWithContent>> {
    let mut sql = String::from(
        r#"SELECT DISTINCT c.id
           FROM cards c
           JOIN notes n ON n.id = c.note_id
           JOIN note_types nt ON nt.id = n.note_type_id
           JOIN decks d ON d.id = c.deck_id
           WHERE 1=1
        "#,
    );

    let mut params_vec: Vec<Box<dyn rusqlite::ToSql>> = Vec::new();

    if let Some(deck) = &query.deck {
        sql.push_str(" AND d.name = ?");
        params_vec.push(Box::new(deck.clone()));
    }

    for tag in &query.tags {
        sql.push_str(" AND n.tags LIKE ?");
        params_vec.push(Box::new(format!("%\"{}\"%%", tag)));
    }

    if let Some(state) = &query.state {
        sql.push_str(" AND c.state = ?");
        params_vec.push(Box::new(state.as_str().to_string()));
    }

    if let Some(note_type) = &query.note_type {
        sql.push_str(" AND nt.name = ?");
        params_vec.push(Box::new(note_type.clone()));
    }

    sql.push_str(" ORDER BY c.id LIMIT ?");
    params_vec.push(Box::new(limit));

    let mut stmt = conn.prepare(&sql)?;
    let params_refs: Vec<&dyn rusqlite::ToSql> = params_vec.iter().map(|p| p.as_ref()).collect();

    let card_ids: Vec<i64> = stmt
        .query_map(params_refs.as_slice(), |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;

    let mut results = Vec::new();
    for card_id in card_ids {
        if let Some(card_with_content) = get_card_with_content(conn, card_id)? {
            results.push(card_with_content);
        }
    }

    Ok(results)
}

/// Search for cards with highlights in the matched text
pub fn search_with_highlights(
    conn: &Connection,
    query: &SearchQuery,
    limit: i32,
) -> DbResult<Vec<SearchResult>> {
    let cards = search_cards(conn, query, limit)?;

    let search_text = query.text.clone().unwrap_or_default().to_lowercase();

    let results = cards
        .into_iter()
        .map(|card| {
            let mut highlights = Vec::new();

            // Generate highlights for matching text
            if !search_text.is_empty() {
                for word in search_text.split_whitespace() {
                    if card.front.to_lowercase().contains(word) {
                        highlights.push(Highlight {
                            field: "front".to_string(),
                            text: extract_highlight(&card.front, word),
                        });
                    }
                    if card.back.to_lowercase().contains(word) {
                        highlights.push(Highlight {
                            field: "back".to_string(),
                            text: extract_highlight(&card.back, word),
                        });
                    }
                }
            }

            SearchResult {
                card,
                highlights,
                rank: 0.0, // TODO: Include actual BM25 rank
            }
        })
        .collect();

    Ok(results)
}

/// Extract a snippet around the matched word
fn extract_highlight(text: &str, word: &str) -> String {
    let lower_text = text.to_lowercase();
    if let Some(pos) = lower_text.find(word) {
        let start = pos.saturating_sub(30);
        let end = (pos + word.len() + 30).min(text.len());

        let mut snippet = String::new();
        if start > 0 {
            snippet.push_str("...");
        }
        snippet.push_str(&text[start..end]);
        if end < text.len() {
            snippet.push_str("...");
        }
        snippet
    } else {
        text.chars().take(60).collect()
    }
}

/// Simple search for cards containing the given text
pub fn simple_search(conn: &Connection, text: &str, limit: i32) -> DbResult<Vec<CardWithContent>> {
    let query = SearchQuery::parse(text);
    search_cards(conn, &query, limit)
}

/// Get cards by tag
pub fn get_cards_by_tag(conn: &Connection, tag: &str, limit: i32) -> DbResult<Vec<CardWithContent>> {
    let mut stmt = conn.prepare(
        r#"SELECT c.id FROM cards c
           JOIN notes n ON n.id = c.note_id
           WHERE n.tags LIKE ?
           ORDER BY c.created_at DESC
           LIMIT ?"#,
    )?;

    let tag_pattern = format!("%\"{}\"%%", tag);
    let card_ids: Vec<i64> = stmt
        .query_map(params![tag_pattern, limit], |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;

    let mut results = Vec::new();
    for card_id in card_ids {
        if let Some(card_with_content) = get_card_with_content(conn, card_id)? {
            results.push(card_with_content);
        }
    }

    Ok(results)
}

// ============================================================================
// Optimized batch search functions
// ============================================================================

/// Optimized search that fetches all card content in a single query
/// This avoids the N+1 problem in the original search functions
pub fn search_cards_optimized(
    conn: &Connection,
    query: &SearchQuery,
    limit: i32,
) -> DbResult<Vec<CardWithContent>> {
    // Build the optimized query with all joins
    let mut sql = String::from(
        r#"SELECT DISTINCT
            c.id, c.note_id, c.deck_id, c.template_index, c.due, c.interval,
            c.ease_factor, c.review_count, c.lapses, c.state, c.created_at, c.modified_at,
            n.fields, n.tags, n.note_type_id,
            nt.name as note_type_name, nt.fields as field_defs, nt.templates,
            d.name as deck_name
        FROM cards c
        JOIN notes n ON n.id = c.note_id
        JOIN note_types nt ON nt.id = n.note_type_id
        JOIN decks d ON d.id = c.deck_id
        "#,
    );

    let mut where_clauses = vec!["1=1".to_string()];
    let mut params_vec: Vec<Box<dyn rusqlite::ToSql>> = Vec::new();

    // Add FTS matching if there's text
    if let Some(text) = &query.text {
        let escaped = escape_fts5_query(text);
        sql.push_str(" JOIN cards_fts ON cards_fts.card_id = c.id AND cards_fts MATCH ?");
        params_vec.push(Box::new(escaped));
    }

    sql.push_str(" WHERE ");

    // Add filter clauses
    if let Some(deck) = &query.deck {
        where_clauses.push("d.name = ?".to_string());
        params_vec.push(Box::new(deck.clone()));
    }

    for tag in &query.tags {
        where_clauses.push("n.tags LIKE ?".to_string());
        params_vec.push(Box::new(format!("%\"{}\"%%", tag)));
    }

    if let Some(state) = &query.state {
        where_clauses.push("c.state = ?".to_string());
        params_vec.push(Box::new(state.as_str().to_string()));
    }

    if let Some(note_type) = &query.note_type {
        where_clauses.push("nt.name = ?".to_string());
        params_vec.push(Box::new(note_type.clone()));
    }

    sql.push_str(&where_clauses.join(" AND "));
    sql.push_str(" ORDER BY c.id LIMIT ?");
    params_vec.push(Box::new(limit));

    let mut stmt = conn.prepare(&sql)?;
    let params_refs: Vec<&dyn rusqlite::ToSql> = params_vec.iter().map(|p| p.as_ref()).collect();

    let cards = stmt
        .query_map(params_refs.as_slice(), |row| {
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

            // Parse note type info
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
            let front = render_template_inline(&template.qfmt, &field_defs, &field_values);
            let back = render_template_inline(&template.afmt, &field_defs, &field_values)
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

/// Render a template by substituting field placeholders (inline version for search)
fn render_template_inline(template: &str, field_defs: &[FieldDefinition], field_values: &[String]) -> String {
    let mut result = template.to_string();

    for (def, value) in field_defs.iter().zip(field_values.iter()) {
        let placeholder = format!("{{{{{}}}}}", def.name);
        result = result.replace(&placeholder, value);
    }

    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_query() {
        let query = SearchQuery::parse("hello deck:Japanese tag:verb is:new");
        assert_eq!(query.text, Some("hello".to_string()));
        assert_eq!(query.deck, Some("Japanese".to_string()));
        assert_eq!(query.tags, vec!["verb".to_string()]);
        assert_eq!(query.state, Some(CardState::New));
    }

    #[test]
    fn test_parse_simple_query() {
        let query = SearchQuery::parse("hello world");
        assert_eq!(query.text, Some("hello world".to_string()));
        assert!(query.deck.is_none());
        assert!(query.tags.is_empty());
    }

    #[test]
    fn test_escape_fts5_query() {
        assert_eq!(escape_fts5_query("hello"), "hello*");
        assert_eq!(escape_fts5_query("hello world"), "hello* world*");
        assert_eq!(escape_fts5_query("test:query"), "testquery*");
    }
}
