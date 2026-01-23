// Bulk operation command handlers
// Story 8.5: Bulk Operations
// Story 12.2: Data Safety - Includes automatic backup before destructive operations

use serde::{Deserialize, Serialize};
use crate::db::{
    backup::{create_backup, BackupType},
    connection::create_connection,
    queries,
};

/// Request to update state of multiple cards
#[derive(Debug, Serialize, Deserialize)]
pub struct BulkUpdateStateRequest {
    pub card_ids: Vec<i64>,
    pub state: String, // "new", "learning", "review", "suspended"
}

/// Request to delete multiple notes (and their cards)
#[derive(Debug, Serialize, Deserialize)]
pub struct BulkDeleteNotesRequest {
    pub note_ids: Vec<i64>,
}

/// Bulk suspend cards
#[tauri::command]
pub fn bulk_suspend_cards(card_ids: Vec<i64>) -> Result<i32, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::bulk::bulk_update_card_state(&conn, &card_ids, "suspended")
        .map_err(|e| e.to_string())
}

/// Bulk unsuspend cards (set to their previous state based on review count)
#[tauri::command]
pub fn bulk_unsuspend_cards(card_ids: Vec<i64>) -> Result<i32, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::bulk::bulk_unsuspend_cards(&conn, &card_ids)
        .map_err(|e| e.to_string())
}

/// Bulk delete notes (and all their associated cards)
/// Creates automatic backup before destructive operation
#[tauri::command]
pub fn bulk_delete_notes(note_ids: Vec<i64>) -> Result<i32, String> {
    // Create automatic backup before bulk delete (destructive operation)
    if !note_ids.is_empty() {
        if let Err(e) = create_backup(BackupType::AutoBeforeBulkDelete) {
            eprintln!(
                "[BACKUP] Warning: Failed to create automatic backup before bulk delete: {}",
                e
            );
            // Continue with deletion even if backup fails
        } else {
            eprintln!("[BACKUP] Created automatic backup before bulk delete of {} notes", note_ids.len());
        }
    }

    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::bulk::bulk_delete_notes(&conn, &note_ids)
        .map_err(|e| e.to_string())
}

/// Bulk reset cards to new state (clears scheduling data)
#[tauri::command]
pub fn bulk_reset_cards(card_ids: Vec<i64>) -> Result<i32, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::bulk::bulk_reset_cards(&conn, &card_ids)
        .map_err(|e| e.to_string())
}
