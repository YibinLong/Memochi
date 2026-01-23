// Memochi - A modern, keyboard-first spaced repetition flashcard app

// Module declarations
pub mod apkg;
pub mod commands;
pub mod csv_import;
pub mod db;
pub mod scheduler;
pub mod template;

// Re-export commonly used types
pub use db::models::*;

use db::{connection::create_connection, defaults::create_default_note_types, migrations::run_migrations};

/// Initialize the database (run migrations and create defaults)
fn initialize_database() -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    run_migrations(&conn).map_err(|e| e.to_string())?;
    create_default_note_types(&conn).map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Initialize database before starting the app
    if let Err(e) = initialize_database() {
        eprintln!("Failed to initialize database: {}", e);
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            // Deck commands
            commands::deck::get_decks,
            commands::deck::get_deck,
            commands::deck::create_deck,
            commands::deck::update_deck,
            commands::deck::delete_deck,
            commands::deck::rename_deck,
            commands::deck::delete_deck_with_options,
            commands::deck::bulk_move_cards,
            commands::deck::get_deck_stats,
            commands::deck::get_deck_stats_recursive,
            commands::deck::get_child_decks,

            // Card commands
            commands::card::get_cards,
            commands::card::get_card,
            commands::card::create_card,
            commands::card::update_card,
            commands::card::move_card,
            commands::card::delete_card,

            // Note commands
            commands::note::get_note,
            commands::note::get_notes_by_deck,
            commands::note::create_note,
            commands::note::update_note,
            commands::note::delete_note,
            commands::note::get_card_with_content,
            commands::note::get_cards_by_note,

            // Note type commands
            commands::note_type::get_note_types,
            commands::note_type::get_note_type,
            commands::note_type::create_note_type,
            commands::note_type::update_note_type,
            commands::note_type::delete_note_type,

            // Review commands
            commands::review::get_due_cards,
            commands::review::submit_review,
            commands::review::preview_review_intervals,
            commands::review::undo_review,

            // Search commands
            commands::search::search_cards,
            commands::search::search_cards_with_highlights,
            commands::search::advanced_search,
            commands::search::get_cards_by_tag,

            // Media commands
            commands::media::get_media,
            commands::media::get_media_data,
            commands::media::store_media,
            commands::media::store_media_from_path,
            commands::media::delete_media,
            commands::media::cleanup_unused_media,

            // Import/Export commands
            commands::import_export::import_apkg,
            commands::import_export::export_apkg,
            commands::import_export::import_apkg_legacy,
            commands::import_export::export_apkg_legacy,
            commands::import_export::backup_database,
            commands::import_export::list_backups,
            commands::import_export::restore_backup,
            commands::import_export::preview_csv,
            commands::import_export::import_csv,

            // Stats commands
            commands::stats::get_stats,
            commands::stats::get_daily_review_stats,
            commands::stats::get_time_spent_per_day,
            commands::stats::get_card_state_distribution,
            commands::stats::get_review_forecast,
            commands::stats::get_retention_stats,
            commands::stats::get_answer_accuracy,
            commands::stats::get_study_streak,
            commands::stats::get_interval_distribution,
            commands::stats::get_average_time_per_card,
            commands::stats::get_total_time_studied,
            commands::stats::get_comprehensive_stats,
            commands::stats::check_milestone,
            commands::stats::get_achieved_milestones,
            commands::stats::get_next_milestone,

            // Tag commands
            commands::tag::get_all_tags,
            commands::tag::rename_tag,
            commands::tag::delete_tag,
            commands::tag::merge_tags,
            commands::tag::bulk_update_tags,

            // Bulk operation commands
            commands::bulk::bulk_suspend_cards,
            commands::bulk::bulk_unsuspend_cards,
            commands::bulk::bulk_delete_notes,
            commands::bulk::bulk_reset_cards,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
