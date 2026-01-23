// Statistics command handlers

use crate::db::{
    connection::create_connection,
    models::Stats,
    queries,
};

#[tauri::command]
pub fn get_stats() -> Result<Stats, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    let decks = queries::get_all_decks(&conn).map_err(|e| e.to_string())?;
    let total_decks = decks.len() as i32;

    let mut deck_stats = Vec::new();
    let mut total_cards = 0;

    for deck in &decks {
        let stats = queries::get_deck_stats(&conn, deck.id).map_err(|e| e.to_string())?;
        total_cards += stats.total_cards;
        deck_stats.push(stats);
    }

    let cards_reviewed_today = queries::get_reviews_today(&conn).map_err(|e| e.to_string())?;

    // TODO: Calculate streaks from review history
    let current_streak = 0;
    let longest_streak = 0;

    Ok(Stats {
        total_decks,
        total_cards,
        cards_reviewed_today,
        current_streak,
        longest_streak,
        deck_stats,
    })
}
