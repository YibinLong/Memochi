// Card command handlers

use serde::{Deserialize, Serialize};
use crate::db::{connection::create_connection, models::Card, queries};

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateCardRequest {
    pub deck_id: i64,
    pub front: String,
    pub back: String,
    pub note_type_id: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateCardFieldsRequest {
    pub id: i64,
    pub fields: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct MoveCardRequest {
    pub card_id: i64,
    pub deck_id: i64,
}

#[tauri::command]
pub fn get_cards(deck_id: i64) -> Result<Vec<Card>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_cards_by_deck(&conn, deck_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_card(id: i64) -> Result<Option<Card>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_card_by_id(&conn, id).map_err(|e| e.to_string())
}

/// Create a card using the simple front/back API (creates a Basic note type card)
#[tauri::command]
pub fn create_card(request: CreateCardRequest) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    // Use specified note type or default to Basic (id=1)
    let note_type_id = request.note_type_id.unwrap_or(1);

    // Create a note with the front/back as fields
    let fields = vec![request.front, request.back];
    let tags: Vec<String> = vec![];

    let note_id = queries::insert_note(&conn, note_type_id, request.deck_id, &fields, &tags)
        .map_err(|e| e.to_string())?;

    // Return the first card ID created for this note
    let cards = queries::get_cards_by_note(&conn, note_id).map_err(|e| e.to_string())?;

    cards.first().map(|c| c.id).ok_or_else(|| "Failed to create card".to_string())
}

/// Update a card's note fields
#[tauri::command]
pub fn update_card(request: UpdateCardFieldsRequest) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    // Get the card to find its note
    let card = queries::get_card_by_id(&conn, request.id)
        .map_err(|e| e.to_string())?
        .ok_or("Card not found")?;

    // Get the current note
    let note = queries::get_note_by_id(&conn, card.note_id)
        .map_err(|e| e.to_string())?
        .ok_or("Note not found")?;

    // Update the note with new fields
    queries::update_note(&conn, card.note_id, &request.fields, &note.tags)
        .map_err(|e| e.to_string())
}

/// Move a card to a different deck
#[tauri::command]
pub fn move_card(request: MoveCardRequest) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::move_card_to_deck(&conn, request.card_id, request.deck_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_card(id: i64) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::delete_card(&conn, id).map_err(|e| e.to_string())
}
