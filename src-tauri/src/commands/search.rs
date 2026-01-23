// Search command handlers

use serde::{Deserialize, Serialize};
use crate::db::{
    connection::create_connection,
    models::{CardWithContent, SearchResult},
    search::{self, SearchQuery},
};

#[derive(Debug, Serialize, Deserialize)]
pub struct SearchRequest {
    pub query: String,
    pub limit: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SearchResponse {
    pub results: Vec<CardWithContent>,
    pub total: i32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SearchWithHighlightsResponse {
    pub results: Vec<SearchResult>,
    pub total: i32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AdvancedSearchRequest {
    pub text: Option<String>,
    pub deck: Option<String>,
    pub tags: Option<Vec<String>>,
    pub state: Option<String>,
    pub note_type: Option<String>,
    pub limit: Option<i32>,
}

#[tauri::command]
pub fn search_cards(request: SearchRequest) -> Result<SearchResponse, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let limit = request.limit.unwrap_or(100);

    // Use optimized batch search to avoid N+1 queries
    let query = SearchQuery::parse(&request.query);
    let results = search::search_cards_optimized(&conn, &query, limit)
        .map_err(|e| e.to_string())?;

    let total = results.len() as i32;
    Ok(SearchResponse { results, total })
}

#[tauri::command]
pub fn search_cards_with_highlights(request: SearchRequest) -> Result<SearchWithHighlightsResponse, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let limit = request.limit.unwrap_or(100);

    let query = SearchQuery::parse(&request.query);
    let results = search::search_with_highlights(&conn, &query, limit)
        .map_err(|e| e.to_string())?;

    let total = results.len() as i32;
    Ok(SearchWithHighlightsResponse { results, total })
}

#[tauri::command]
pub fn advanced_search(request: AdvancedSearchRequest) -> Result<SearchResponse, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let limit = request.limit.unwrap_or(100);

    let query = SearchQuery {
        text: request.text,
        deck: request.deck,
        tags: request.tags.unwrap_or_default(),
        state: request.state.and_then(|s| match s.as_str() {
            "new" => Some(crate::db::models::CardState::New),
            "learning" => Some(crate::db::models::CardState::Learning),
            "review" => Some(crate::db::models::CardState::Review),
            "suspended" => Some(crate::db::models::CardState::Suspended),
            _ => None,
        }),
        note_type: request.note_type,
        limit: Some(limit),
    };

    // Use optimized batch search to avoid N+1 queries
    let results = search::search_cards_optimized(&conn, &query, limit)
        .map_err(|e| e.to_string())?;

    let total = results.len() as i32;
    Ok(SearchResponse { results, total })
}

#[tauri::command]
pub fn get_cards_by_tag(tag: String, limit: Option<i32>) -> Result<SearchResponse, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let limit = limit.unwrap_or(100);

    let results = search::get_cards_by_tag(&conn, &tag, limit)
        .map_err(|e| e.to_string())?;

    let total = results.len() as i32;
    Ok(SearchResponse { results, total })
}
