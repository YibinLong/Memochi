// Deck command handlers

use serde::{Deserialize, Serialize};
use crate::db::{connection::create_connection, models::Deck, queries};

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

#[tauri::command]
pub fn get_decks() -> Result<Vec<Deck>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_all_decks(&conn).map_err(|e| e.to_string())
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
