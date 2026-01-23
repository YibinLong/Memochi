// Card command handlers

use serde::{Deserialize, Serialize};
use crate::db::{connection::create_connection, models::Card, queries};

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateCardRequest {
    pub deck_id: i64,
    pub front: String,
    pub back: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateCardRequest {
    pub id: i64,
    pub front: String,
    pub back: String,
}

#[tauri::command]
pub fn get_cards(deck_id: i64) -> Result<Vec<Card>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_cards_by_deck(&conn, deck_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_card(request: CreateCardRequest) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::insert_card(&conn, request.deck_id, &request.front, &request.back)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_card(request: UpdateCardRequest) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::update_card(&conn, request.id, &request.front, &request.back)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_card(id: i64) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::delete_card(&conn, id).map_err(|e| e.to_string())
}
