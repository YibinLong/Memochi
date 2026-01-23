// Bulk operation queries
// Story 8.5: Bulk Operations

use rusqlite::Connection;
use crate::db::connection::DbResult;

/// Update the state of multiple cards
pub fn bulk_update_card_state(conn: &Connection, card_ids: &[i64], state: &str) -> DbResult<i32> {
    if card_ids.is_empty() {
        return Ok(0);
    }

    let placeholders: Vec<String> = card_ids.iter().map(|_| "?".to_string()).collect();
    let sql = format!(
        "UPDATE cards SET state = ?, modified_at = datetime('now') WHERE id IN ({})",
        placeholders.join(", ")
    );

    let mut params_vec: Vec<Box<dyn rusqlite::ToSql>> = Vec::new();
    params_vec.push(Box::new(state.to_string()));
    for id in card_ids {
        params_vec.push(Box::new(*id));
    }

    let params_refs: Vec<&dyn rusqlite::ToSql> = params_vec.iter().map(|p| p.as_ref()).collect();
    let count = conn.execute(&sql, params_refs.as_slice())?;

    Ok(count as i32)
}

/// Unsuspend cards - set state based on review count (new if never reviewed, review otherwise)
pub fn bulk_unsuspend_cards(conn: &Connection, card_ids: &[i64]) -> DbResult<i32> {
    if card_ids.is_empty() {
        return Ok(0);
    }

    let placeholders: Vec<String> = card_ids.iter().map(|_| "?".to_string()).collect();

    // Set state to 'new' if review_count = 0, otherwise 'review'
    let sql = format!(
        "UPDATE cards SET
            state = CASE WHEN review_count = 0 THEN 'new' ELSE 'review' END,
            modified_at = datetime('now')
         WHERE id IN ({}) AND state = 'suspended'",
        placeholders.join(", ")
    );

    let params_refs: Vec<&dyn rusqlite::ToSql> = card_ids.iter().map(|id| id as &dyn rusqlite::ToSql).collect();
    let count = conn.execute(&sql, params_refs.as_slice())?;

    Ok(count as i32)
}

/// Delete multiple notes (cards are deleted via CASCADE)
pub fn bulk_delete_notes(conn: &Connection, note_ids: &[i64]) -> DbResult<i32> {
    if note_ids.is_empty() {
        return Ok(0);
    }

    let placeholders: Vec<String> = note_ids.iter().map(|_| "?".to_string()).collect();
    let sql = format!("DELETE FROM notes WHERE id IN ({})", placeholders.join(", "));

    let params_refs: Vec<&dyn rusqlite::ToSql> = note_ids.iter().map(|id| id as &dyn rusqlite::ToSql).collect();
    let count = conn.execute(&sql, params_refs.as_slice())?;

    Ok(count as i32)
}

/// Reset cards to new state (clear scheduling data)
pub fn bulk_reset_cards(conn: &Connection, card_ids: &[i64]) -> DbResult<i32> {
    if card_ids.is_empty() {
        return Ok(0);
    }

    let placeholders: Vec<String> = card_ids.iter().map(|_| "?".to_string()).collect();
    let sql = format!(
        "UPDATE cards SET
            state = 'new',
            due = NULL,
            interval = 0,
            ease_factor = 2.5,
            review_count = 0,
            lapses = 0,
            modified_at = datetime('now')
         WHERE id IN ({})",
        placeholders.join(", ")
    );

    let params_refs: Vec<&dyn rusqlite::ToSql> = card_ids.iter().map(|id| id as &dyn rusqlite::ToSql).collect();
    let count = conn.execute(&sql, params_refs.as_slice())?;

    Ok(count as i32)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::connection::create_test_connection;
    use crate::db::migrations::run_migrations;
    use crate::db::queries;

    fn setup_test_db() -> Connection {
        let conn = create_test_connection().unwrap();
        run_migrations(&conn).unwrap();
        conn
    }

    /// Get or create a Basic note type for testing
    fn get_basic_note_type_id(conn: &Connection) -> i64 {
        // Try to get existing Basic note type created by migrations
        if let Ok(Some(nt)) = queries::get_note_type_by_name(conn, "Basic") {
            return nt.id;
        }

        // Create one if it doesn't exist
        let fields = vec![
            crate::db::models::FieldDefinition { name: "Front".to_string(), ord: 0 },
            crate::db::models::FieldDefinition { name: "Back".to_string(), ord: 1 },
        ];
        let templates = vec![
            crate::db::models::CardTemplate {
                name: "Card 1".to_string(),
                qfmt: "{{Front}}".to_string(),
                afmt: "{{Back}}".to_string(),
                ord: 0,
            },
        ];
        queries::insert_note_type(conn, "Test Basic", &fields, &templates, "").unwrap()
    }

    #[test]
    fn test_bulk_update_card_state() {
        let conn = setup_test_db();

        // Create a deck
        let deck_id = queries::insert_deck(&conn, "Test Deck", None).unwrap();

        // Get Basic note type
        let note_type_id = get_basic_note_type_id(&conn);

        // Create some notes and cards
        let note1_id = queries::insert_note(&conn, note_type_id, deck_id, &["Q1".to_string(), "A1".to_string()], &[]).unwrap();
        let note2_id = queries::insert_note(&conn, note_type_id, deck_id, &["Q2".to_string(), "A2".to_string()], &[]).unwrap();

        // Get the cards
        let cards1 = queries::get_cards_by_note(&conn, note1_id).unwrap();
        let cards2 = queries::get_cards_by_note(&conn, note2_id).unwrap();
        let card_ids: Vec<i64> = vec![cards1[0].id, cards2[0].id];

        // Suspend the cards
        let count = bulk_update_card_state(&conn, &card_ids, "suspended").unwrap();
        assert_eq!(count, 2);

        // Verify cards are suspended
        let card1 = queries::get_card_by_id(&conn, cards1[0].id).unwrap().unwrap();
        let card2 = queries::get_card_by_id(&conn, cards2[0].id).unwrap().unwrap();
        assert_eq!(card1.state.as_str(), "suspended");
        assert_eq!(card2.state.as_str(), "suspended");
    }

    #[test]
    fn test_bulk_unsuspend_cards() {
        let conn = setup_test_db();

        // Create a deck
        let deck_id = queries::insert_deck(&conn, "Test Deck", None).unwrap();

        // Get Basic note type
        let note_type_id = get_basic_note_type_id(&conn);

        // Create a note
        let note_id = queries::insert_note(&conn, note_type_id, deck_id, &["Q1".to_string(), "A1".to_string()], &[]).unwrap();
        let cards = queries::get_cards_by_note(&conn, note_id).unwrap();
        let card_id = cards[0].id;

        // Suspend then unsuspend
        bulk_update_card_state(&conn, &[card_id], "suspended").unwrap();
        let count = bulk_unsuspend_cards(&conn, &[card_id]).unwrap();
        assert_eq!(count, 1);

        // Verify card is back to new (since review_count = 0)
        let card = queries::get_card_by_id(&conn, card_id).unwrap().unwrap();
        assert_eq!(card.state.as_str(), "new");
    }

    #[test]
    fn test_bulk_delete_notes() {
        let conn = setup_test_db();

        // Create a deck
        let deck_id = queries::insert_deck(&conn, "Test Deck", None).unwrap();

        // Get Basic note type
        let note_type_id = get_basic_note_type_id(&conn);

        // Create notes
        let note1_id = queries::insert_note(&conn, note_type_id, deck_id, &["Q1".to_string(), "A1".to_string()], &[]).unwrap();
        let note2_id = queries::insert_note(&conn, note_type_id, deck_id, &["Q2".to_string(), "A2".to_string()], &[]).unwrap();

        // Delete notes
        let count = bulk_delete_notes(&conn, &[note1_id, note2_id]).unwrap();
        assert_eq!(count, 2);

        // Verify notes are deleted
        assert!(queries::get_note_by_id(&conn, note1_id).unwrap().is_none());
        assert!(queries::get_note_by_id(&conn, note2_id).unwrap().is_none());
    }

    #[test]
    fn test_bulk_reset_cards() {
        let conn = setup_test_db();

        // Create a deck
        let deck_id = queries::insert_deck(&conn, "Test Deck", None).unwrap();

        // Get Basic note type
        let note_type_id = get_basic_note_type_id(&conn);

        // Create a note
        let note_id = queries::insert_note(&conn, note_type_id, deck_id, &["Q1".to_string(), "A1".to_string()], &[]).unwrap();
        let cards = queries::get_cards_by_note(&conn, note_id).unwrap();
        let card_id = cards[0].id;

        // Modify the card to simulate it being reviewed
        conn.execute(
            "UPDATE cards SET state = 'review', interval = 10, ease_factor = 2.3, review_count = 5 WHERE id = ?",
            [card_id],
        ).unwrap();

        // Reset the card
        let count = bulk_reset_cards(&conn, &[card_id]).unwrap();
        assert_eq!(count, 1);

        // Verify card is reset
        let card = queries::get_card_by_id(&conn, card_id).unwrap().unwrap();
        assert_eq!(card.state.as_str(), "new");
        assert_eq!(card.interval, 0);
        assert_eq!(card.ease_factor, 2.5);
        assert_eq!(card.review_count, 0);
    }

    #[test]
    fn test_bulk_operations_empty_array() {
        let conn = setup_test_db();

        // All bulk operations should handle empty arrays gracefully
        assert_eq!(bulk_update_card_state(&conn, &[], "suspended").unwrap(), 0);
        assert_eq!(bulk_unsuspend_cards(&conn, &[]).unwrap(), 0);
        assert_eq!(bulk_delete_notes(&conn, &[]).unwrap(), 0);
        assert_eq!(bulk_reset_cards(&conn, &[]).unwrap(), 0);
    }
}
