// Performance monitoring commands

use crate::performance;

/// Enable performance logging
#[tauri::command]
pub fn enable_performance_logging() {
    performance::enable_performance_logging();
}

/// Disable performance logging
#[tauri::command]
pub fn disable_performance_logging() {
    performance::disable_performance_logging();
}

/// Check if performance logging is enabled
#[tauri::command]
pub fn is_performance_logging_enabled() -> bool {
    performance::is_performance_logging_enabled()
}

/// Profile app startup - returns timing metrics
#[tauri::command]
pub fn profile_app_status() -> Result<AppPerformanceStatus, String> {
    use crate::db::connection::create_connection;
    use std::time::Instant;

    let mut status = AppPerformanceStatus::default();

    // Profile database connection
    let start = Instant::now();
    let conn = create_connection().map_err(|e| e.to_string())?;
    status.db_connection_ms = start.elapsed().as_millis() as u64;

    // Profile simple query
    let start = Instant::now();
    let _: i32 = conn
        .query_row("SELECT COUNT(*) FROM cards", [], |row| row.get(0))
        .unwrap_or(0);
    status.simple_query_ms = start.elapsed().as_millis() as u64;

    // Profile deck count
    let start = Instant::now();
    let _: i32 = conn
        .query_row("SELECT COUNT(*) FROM decks", [], |row| row.get(0))
        .unwrap_or(0);
    status.deck_count_query_ms = start.elapsed().as_millis() as u64;

    // Get card count for stats
    status.total_cards = conn
        .query_row("SELECT COUNT(*) FROM cards", [], |row| row.get(0))
        .unwrap_or(0);

    status.total_decks = conn
        .query_row("SELECT COUNT(*) FROM decks", [], |row| row.get(0))
        .unwrap_or(0);

    Ok(status)
}

#[derive(Debug, Default, serde::Serialize, serde::Deserialize)]
pub struct AppPerformanceStatus {
    pub db_connection_ms: u64,
    pub simple_query_ms: u64,
    pub deck_count_query_ms: u64,
    pub total_cards: i32,
    pub total_decks: i32,
}

/// Profile card loading performance
#[tauri::command]
pub fn profile_card_load(deck_id: i64, limit: i32) -> Result<CardLoadProfile, String> {
    use crate::db::{connection::create_connection, queries};
    use std::time::Instant;

    let conn = create_connection().map_err(|e| e.to_string())?;

    // Profile basic card load
    let start = Instant::now();
    let cards = queries::get_due_cards(&conn, deck_id, limit).map_err(|e| e.to_string())?;
    let basic_load_ms = start.elapsed().as_millis() as u64;
    let cards_loaded = cards.len();

    // Profile optimized batch load
    let start = Instant::now();
    let cards_with_content = queries::get_due_cards_with_content(&conn, deck_id, limit)
        .map_err(|e| e.to_string())?;
    let batch_load_ms = start.elapsed().as_millis() as u64;
    let content_cards_loaded = cards_with_content.len();

    Ok(CardLoadProfile {
        deck_id,
        limit,
        cards_loaded: cards_loaded as i32,
        basic_load_ms,
        batch_load_ms,
        content_cards_loaded: content_cards_loaded as i32,
    })
}

#[derive(Debug, serde::Serialize, serde::Deserialize)]
pub struct CardLoadProfile {
    pub deck_id: i64,
    pub limit: i32,
    pub cards_loaded: i32,
    pub basic_load_ms: u64,
    pub batch_load_ms: u64,
    pub content_cards_loaded: i32,
}

/// Profile FTS search performance
#[tauri::command]
pub fn profile_fts_search(query: String, limit: i32) -> Result<SearchProfile, String> {
    use crate::db::connection::create_connection;
    use crate::db::search::{SearchQuery, search_cards};
    use std::time::Instant;

    let conn = create_connection().map_err(|e| e.to_string())?;

    // Profile FTS search
    let start = Instant::now();

    // Use raw FTS query for profiling
    let search_pattern = format!("{}*", query.replace('"', "").replace('*', ""));
    let fts_query = "SELECT COUNT(*) FROM cards_fts WHERE cards_fts MATCH ?";

    let match_count: i32 = conn
        .query_row(fts_query, [&search_pattern], |row| row.get(0))
        .unwrap_or(0);

    let fts_match_ms = start.elapsed().as_millis() as u64;

    // Profile full search with content
    let start = Instant::now();
    let parsed_query = SearchQuery::parse(&query);
    let search_results = search_cards(&conn, &parsed_query, limit)
        .map_err(|e| e.to_string())?;
    let full_search_ms = start.elapsed().as_millis() as u64;

    Ok(SearchProfile {
        query,
        limit,
        fts_match_count: match_count,
        fts_match_ms,
        full_results_count: search_results.len() as i32,
        full_search_ms,
    })
}

#[derive(Debug, serde::Serialize, serde::Deserialize)]
pub struct SearchProfile {
    pub query: String,
    pub limit: i32,
    pub fts_match_count: i32,
    pub fts_match_ms: u64,
    pub full_results_count: i32,
    pub full_search_ms: u64,
}
