// Note command handlers

use serde::{Deserialize, Serialize};
use crate::db::{
    connection::create_connection,
    models::{Card, CardWithContent, Note},
    queries,
};

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateNoteRequest {
    pub note_type_id: i64,
    pub deck_id: i64,
    pub fields: Vec<String>,
    pub tags: Option<Vec<String>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateNoteRequest {
    pub id: i64,
    pub fields: Vec<String>,
    pub tags: Option<Vec<String>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateNoteResponse {
    pub note_id: i64,
    pub cards: Vec<Card>,
}

#[tauri::command]
pub fn get_note(id: i64) -> Result<Option<Note>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_note_by_id(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_notes_by_deck(deck_id: i64) -> Result<Vec<Note>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_notes_by_deck(&conn, deck_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_note(request: CreateNoteRequest) -> Result<CreateNoteResponse, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let tags = request.tags.unwrap_or_default();

    let note_id = queries::insert_note(
        &conn,
        request.note_type_id,
        request.deck_id,
        &request.fields,
        &tags,
    )
    .map_err(|e| e.to_string())?;

    // Get the generated cards
    let cards = queries::get_cards_by_note(&conn, note_id).map_err(|e| e.to_string())?;

    Ok(CreateNoteResponse { note_id, cards })
}

#[tauri::command]
pub fn update_note(request: UpdateNoteRequest) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let tags = request.tags.unwrap_or_default();
    queries::update_note(&conn, request.id, &request.fields, &tags)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_note(id: i64) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::delete_note(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_card_with_content(card_id: i64) -> Result<Option<CardWithContent>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_card_with_content(&conn, card_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_cards_by_note(note_id: i64) -> Result<Vec<Card>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_cards_by_note(&conn, note_id).map_err(|e| e.to_string())
}
