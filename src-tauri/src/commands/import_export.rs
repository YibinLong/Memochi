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

    // Get or create Basic note type (id=1 from migrations)
    let basic_note_type_id = 1i64;

    // Import decks and cards
    for deck in &apkg_data.decks {
        let deck_id = queries::insert_deck(&conn, &deck.name, None)
            .map_err(|e| e.to_string())?;
        decks_imported += 1;

        for card in apkg_data.cards.iter().filter(|c| c.deck_id == deck.id) {
            // Create a note with front/back as fields
            let fields = vec![card.front.clone(), card.back.clone()];
            let tags: Vec<String> = vec![];

            queries::insert_note(&conn, basic_note_type_id, deck_id, &fields, &tags)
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

    // Get cards with content
    let cards = queries::get_cards_by_deck(&conn, request.deck_id)
        .map_err(|e| e.to_string())?;

    let mut card_data: Vec<(String, String)> = Vec::new();
    for card in cards {
        if let Some(card_with_content) = queries::get_card_with_content(&conn, card.id)
            .map_err(|e| e.to_string())?
        {
            card_data.push((card_with_content.front, card_with_content.back));
        }
    }

    apkg_export(&request.path, &deck.name, &card_data)
        .map_err(|e| e.to_string())?;

    Ok(())
}
