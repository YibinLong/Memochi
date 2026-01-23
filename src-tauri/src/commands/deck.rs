// Deck command handlers

use serde::{Deserialize, Serialize};
use crate::db::{connection::create_connection, models::{Deck, DeckStats}, queries};

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateDeckRequest {
    pub name: String,
    pub description: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateDeckRequest {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RenameDeckRequest {
    pub id: i64,
    pub old_name: String,
    pub new_name: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DeleteDeckRequest {
    pub id: i64,
    pub target_deck_id: Option<i64>,
    pub delete_children: bool,
    pub deck_name: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct BulkMoveCardsRequest {
    pub card_ids: Vec<i64>,
    pub deck_id: i64,
}

#[tauri::command]
pub fn get_decks() -> Result<Vec<Deck>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_all_decks(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_deck(id: i64) -> Result<Option<Deck>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_deck_by_id(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_deck(request: CreateDeckRequest) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::insert_deck(&conn, &request.name, request.description.as_deref())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_deck(request: UpdateDeckRequest) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::update_deck(&conn, request.id, &request.name, request.description.as_deref())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_deck(id: i64) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::delete_deck(&conn, id).map_err(|e| e.to_string())
}

/// Rename a deck and optionally cascade the rename to child decks
#[tauri::command]
pub fn rename_deck(request: RenameDeckRequest) -> Result<i32, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::deck::rename_deck_cascade(&conn, request.id, &request.old_name, &request.new_name)
        .map_err(|e| e.to_string())
}

/// Delete a deck with options for card reassignment and child deck handling
#[tauri::command]
pub fn delete_deck_with_options(request: DeleteDeckRequest) -> Result<(i32, i32), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    if request.delete_children {
        // Delete deck and all children
        let deck_name = request.deck_name.ok_or("deck_name required when delete_children is true")?;
        queries::deck::delete_deck_with_children(&conn, &deck_name, request.target_deck_id)
            .map_err(|e| e.to_string())
    } else {
        // Delete single deck
        let cards_reassigned = queries::deck::delete_deck_with_reassignment(
            &conn,
            request.id,
            request.target_deck_id
        ).map_err(|e| e.to_string())?;
        Ok((1, cards_reassigned))
    }
}

/// Move multiple cards to a different deck
#[tauri::command]
pub fn bulk_move_cards(request: BulkMoveCardsRequest) -> Result<i32, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::deck::bulk_move_cards_to_deck(&conn, &request.card_ids, request.deck_id)
        .map_err(|e| e.to_string())
}

/// Get statistics for a specific deck (uses optimized single query)
#[tauri::command]
pub fn get_deck_stats(deck_id: i64) -> Result<DeckStats, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_deck_stats_optimized(&conn, deck_id).map_err(|e| e.to_string())
}

/// Get statistics for a deck including all its children
#[tauri::command]
pub fn get_deck_stats_recursive(deck_name: String) -> Result<DeckStats, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::deck::get_deck_stats_recursive(&conn, &deck_name).map_err(|e| e.to_string())
}

/// Get child deck names for a parent deck
#[tauri::command]
pub fn get_child_decks(parent_name: String) -> Result<Vec<String>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::deck::get_child_decks(&conn, &parent_name).map_err(|e| e.to_string())
}

/// Get statistics for all decks in a single batch query (optimized)
#[tauri::command]
pub fn get_all_deck_stats() -> Result<Vec<DeckStats>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_all_deck_stats(&conn).map_err(|e| e.to_string())
}
