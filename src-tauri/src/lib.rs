// Memochi - A modern, keyboard-first spaced repetition flashcard app

// Module declarations
pub mod apkg;
pub mod commands;
pub mod db;
pub mod scheduler;

// Re-export commonly used types
pub use db::models::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::deck::get_decks,
            commands::deck::create_deck,
            commands::deck::update_deck,
            commands::deck::delete_deck,
            commands::card::get_cards,
            commands::card::create_card,
            commands::card::update_card,
            commands::card::delete_card,
            commands::review::get_due_cards,
            commands::review::submit_review,
            commands::import_export::import_apkg,
            commands::import_export::export_apkg,
            commands::stats::get_stats,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
