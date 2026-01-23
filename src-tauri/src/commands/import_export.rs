// Import/Export command handlers

use serde::{Deserialize, Serialize};
use crate::apkg::{export_apkg as apkg_export, parse_apkg};
use crate::db::{connection::create_connection, queries};

#[derive(Debug, Serialize, Deserialize)]
pub struct ImportResult {
    pub decks_imported: i32,
    pub cards_imported: i32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExportRequest {
    pub deck_id: i64,
    pub path: String,
}

#[tauri::command]
pub fn import_apkg(path: String) -> Result<ImportResult, String> {
    let apkg_data = parse_apkg(&path).map_err(|e| e.to_string())?;
    let conn = create_connection().map_err(|e| e.to_string())?;

    let mut decks_imported = 0;
    let mut cards_imported = 0;

    // Import decks and cards
    for deck in &apkg_data.decks {
        let deck_id = queries::insert_deck(&conn, &deck.name, None)
            .map_err(|e| e.to_string())?;
        decks_imported += 1;

        for card in apkg_data.cards.iter().filter(|c| c.deck_id == deck.id) {
            queries::insert_card(&conn, deck_id, &card.front, &card.back)
                .map_err(|e| e.to_string())?;
            cards_imported += 1;
        }
    }

    Ok(ImportResult {
        decks_imported,
        cards_imported,
    })
}

#[tauri::command]
pub fn export_apkg(request: ExportRequest) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    // Get deck
    let deck = queries::get_deck_by_id(&conn, request.deck_id)
        .map_err(|e| e.to_string())?
        .ok_or("Deck not found")?;

    // Get cards
    let cards = queries::get_cards_by_deck(&conn, request.deck_id)
        .map_err(|e| e.to_string())?;

    let card_data: Vec<(String, String)> = cards
        .into_iter()
        .map(|c| (c.front, c.back))
        .collect();

    apkg_export(&request.path, &deck.name, &card_data)
        .map_err(|e| e.to_string())?;

    Ok(())
}
