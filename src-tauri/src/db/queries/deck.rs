// Deck-specific database queries

use chrono::Utc;
use rusqlite::{params, Connection};

use crate::db::connection::DbResult;
use crate::db::models::DeckStats;

/// Rename a deck and all its child decks (using :: separator convention)
/// Returns the number of decks updated
pub fn rename_deck_cascade(
    conn: &Connection,
    id: i64,
    old_name: &str,
    new_name: &str,
) -> DbResult<i32> {
    let now = Utc::now();

    // Update the deck itself
    conn.execute(
        "UPDATE decks SET name = ?, updated_at = ? WHERE id = ?",
        params![new_name, now, id],
    )?;

    // Update all child decks
    // Child decks have names that start with "old_name::"
    let old_prefix = format!("{}::", old_name);
    let new_prefix = format!("{}::", new_name);

    let count = conn.execute(
        "UPDATE decks SET name = ? || substr(name, ?), updated_at = ? WHERE name LIKE ?",
        params![new_prefix, old_prefix.len() + 1, now, format!("{}%", old_prefix)],
    )?;

    Ok(count as i32 + 1) // +1 for the main deck
}

/// Delete a deck and optionally reassign its cards to another deck
/// If target_deck_id is None, cards are also deleted (cascade)
/// Returns the number of cards reassigned (0 if deleted)
pub fn delete_deck_with_reassignment(
    conn: &Connection,
    id: i64,
    target_deck_id: Option<i64>,
) -> DbResult<i32> {
    let cards_reassigned = if let Some(target_id) = target_deck_id {
        // Move all cards from this deck to the target deck
        let count = conn.execute(
            "UPDATE cards SET deck_id = ?, modified_at = datetime('now') WHERE deck_id = ?",
            params![target_id, id],
        )?;
        count as i32
    } else {
        0
    };

    // Delete the deck (cards will cascade delete if not reassigned)
    conn.execute("DELETE FROM decks WHERE id = ?", [id])?;

    Ok(cards_reassigned)
}

/// Helper function to get deck IDs matching name or children
fn get_deck_ids_with_children(conn: &Connection, deck_name: &str) -> DbResult<Vec<i64>> {
    let like_pattern = format!("{}::%", deck_name);
    let mut stmt = conn.prepare(
        "SELECT id FROM decks WHERE name = ? OR name LIKE ?"
    )?;
    let rows = stmt.query_map(params![deck_name, like_pattern], |row| row.get(0))?;
    let result: Vec<i64> = rows.collect::<Result<Vec<_>, _>>()?;
    Ok(result)
}

/// Delete a deck and all its child decks, optionally reassigning all cards
/// Returns (decks_deleted, cards_reassigned)
pub fn delete_deck_with_children(
    conn: &Connection,
    deck_name: &str,
    target_deck_id: Option<i64>,
) -> DbResult<(i32, i32)> {
    // Find all decks that are this deck or children
    let deck_ids = get_deck_ids_with_children(conn, deck_name)?;

    let mut cards_reassigned = 0;

    if let Some(target_id) = target_deck_id {
        // Move all cards from these decks to the target deck
        for deck_id in &deck_ids {
            let count = conn.execute(
                "UPDATE cards SET deck_id = ?, modified_at = datetime('now') WHERE deck_id = ?",
                params![target_id, deck_id],
            )?;
            cards_reassigned += count as i32;
        }
    }

    // Delete all the decks (cards will cascade delete if not reassigned)
    for deck_id in &deck_ids {
        conn.execute("DELETE FROM decks WHERE id = ?", [deck_id])?;
    }

    Ok((deck_ids.len() as i32, cards_reassigned))
}

/// Move multiple cards to a different deck
/// Returns the number of cards moved
pub fn bulk_move_cards_to_deck(
    conn: &Connection,
    card_ids: &[i64],
    deck_id: i64,
) -> DbResult<i32> {
    if card_ids.is_empty() {
        return Ok(0);
    }

    let now = Utc::now();
    let mut count = 0;

    for card_id in card_ids {
        let updated = conn.execute(
            "UPDATE cards SET deck_id = ?, modified_at = ? WHERE id = ?",
            params![deck_id, now, card_id],
        )?;
        count += updated;
    }

    Ok(count as i32)
}

/// Get statistics for a specific deck including child decks
pub fn get_deck_stats_recursive(conn: &Connection, deck_name: &str) -> DbResult<DeckStats> {
    let now = Utc::now();

    // Find all deck IDs (this deck + children)
    let deck_ids = get_deck_ids_with_children(conn, deck_name)?;

    if deck_ids.is_empty() {
        return Ok(DeckStats {
            deck_id: 0,
            total_cards: 0,
            new_cards: 0,
            learning_cards: 0,
            review_cards: 0,
            due_cards: 0,
        });
    }

    // Get the main deck's ID for the response
    let main_deck_id: i64 = conn.query_row(
        "SELECT id FROM decks WHERE name = ?",
        [deck_name],
        |row| row.get(0),
    )?;

    // Build a placeholder string for IN clause
    let placeholders: Vec<String> = deck_ids.iter().map(|_| "?".to_string()).collect();
    let in_clause = placeholders.join(",");

    let total: i32 = {
        let sql = format!("SELECT COUNT(*) FROM cards WHERE deck_id IN ({})", in_clause);
        let mut stmt = conn.prepare(&sql)?;
        stmt.query_row(rusqlite::params_from_iter(deck_ids.iter()), |row| row.get(0))?
    };

    let new: i32 = {
        let sql = format!("SELECT COUNT(*) FROM cards WHERE deck_id IN ({}) AND state = 'new'", in_clause);
        let mut stmt = conn.prepare(&sql)?;
        stmt.query_row(rusqlite::params_from_iter(deck_ids.iter()), |row| row.get(0))?
    };

    let learning: i32 = {
        let sql = format!("SELECT COUNT(*) FROM cards WHERE deck_id IN ({}) AND state = 'learning'", in_clause);
        let mut stmt = conn.prepare(&sql)?;
        stmt.query_row(rusqlite::params_from_iter(deck_ids.iter()), |row| row.get(0))?
    };

    let review: i32 = {
        let sql = format!("SELECT COUNT(*) FROM cards WHERE deck_id IN ({}) AND state = 'review'", in_clause);
        let mut stmt = conn.prepare(&sql)?;
        stmt.query_row(rusqlite::params_from_iter(deck_ids.iter()), |row| row.get(0))?
    };

    // For due cards, we need deck_ids + the timestamp
    let due: i32 = {
        let mut params: Vec<String> = deck_ids.iter().map(|id| id.to_string()).collect();
        params.push(now.to_rfc3339());
        let sql = format!(
            "SELECT COUNT(*) FROM cards WHERE deck_id IN ({}) AND (due IS NULL OR due <= ?) AND state != 'suspended'",
            in_clause
        );
        let mut stmt = conn.prepare(&sql)?;
        // Need to include the timestamp as the last parameter
        let param_refs: Vec<&dyn rusqlite::ToSql> = deck_ids.iter()
            .map(|id| id as &dyn rusqlite::ToSql)
            .chain(std::iter::once(&now as &dyn rusqlite::ToSql))
            .collect();
        stmt.query_row(param_refs.as_slice(), |row| row.get(0))?
    };

    Ok(DeckStats {
        deck_id: main_deck_id,
        total_cards: total,
        new_cards: new,
        learning_cards: learning,
        review_cards: review,
        due_cards: due,
    })
}

/// Get all child deck names for a parent deck
pub fn get_child_decks(conn: &Connection, parent_name: &str) -> DbResult<Vec<String>> {
    let like_pattern = format!("{}::%", parent_name);
    let mut stmt = conn.prepare(
        "SELECT name FROM decks WHERE name LIKE ? ORDER BY name"
    )?;

    let rows = stmt.query_map([like_pattern], |row| row.get(0))?;
    let names: Vec<String> = rows.collect::<Result<Vec<_>, _>>()?;
    Ok(names)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;
    use crate::db::defaults::create_default_note_types;
    use crate::db::queries;

    fn setup_test_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        create_default_note_types(&conn).unwrap();
        conn
    }

    fn setup_test_decks(conn: &Connection) {
        // Create parent deck
        queries::insert_deck(conn, "Languages", Some("Language learning")).unwrap();
        // Create child decks
        queries::insert_deck(conn, "Languages::Japanese", Some("Japanese")).unwrap();
        queries::insert_deck(conn, "Languages::Japanese::Vocab", Some("Vocab")).unwrap();
        queries::insert_deck(conn, "Languages::Japanese::Grammar", Some("Grammar")).unwrap();
        queries::insert_deck(conn, "Languages::Spanish", Some("Spanish")).unwrap();
        // Create unrelated deck
        queries::insert_deck(conn, "Math", Some("Math")).unwrap();
    }

    #[test]
    fn test_rename_deck_cascade() {
        let conn = setup_test_db();
        setup_test_decks(&conn);

        // Get the parent deck id
        let decks = queries::get_all_decks(&conn).unwrap();
        let languages_deck = decks.iter().find(|d| d.name == "Languages").unwrap();

        // Rename "Languages" to "Lang"
        let count = rename_deck_cascade(&conn, languages_deck.id, "Languages", "Lang").unwrap();

        // Should have renamed 5 decks (Languages + 4 children)
        assert_eq!(count, 5);

        // Verify the renames
        let decks = queries::get_all_decks(&conn).unwrap();
        let names: Vec<&str> = decks.iter().map(|d| d.name.as_str()).collect();

        assert!(names.contains(&"Lang"));
        assert!(names.contains(&"Lang::Japanese"));
        assert!(names.contains(&"Lang::Japanese::Vocab"));
        assert!(names.contains(&"Lang::Japanese::Grammar"));
        assert!(names.contains(&"Lang::Spanish"));
        assert!(names.contains(&"Math")); // Unchanged

        assert!(!names.contains(&"Languages"));
        assert!(!names.contains(&"Languages::Japanese"));
    }

    #[test]
    fn test_delete_deck_with_reassignment() {
        let conn = setup_test_db();
        setup_test_decks(&conn);

        let decks = queries::get_all_decks(&conn).unwrap();
        let vocab_deck = decks.iter().find(|d| d.name == "Languages::Japanese::Vocab").unwrap();
        let grammar_deck = decks.iter().find(|d| d.name == "Languages::Japanese::Grammar").unwrap();

        // Create some cards in the vocab deck
        let note_types = queries::get_all_note_types(&conn).unwrap();
        let basic_type = note_types.iter().find(|nt| nt.name == "Basic").unwrap();

        queries::insert_note(
            &conn,
            basic_type.id,
            vocab_deck.id,
            &["Front".to_string(), "Back".to_string()],
            &[],
        ).unwrap();
        queries::insert_note(
            &conn,
            basic_type.id,
            vocab_deck.id,
            &["Front2".to_string(), "Back2".to_string()],
            &[],
        ).unwrap();

        // Verify cards exist
        let cards_before = queries::get_cards_by_deck(&conn, vocab_deck.id).unwrap();
        assert_eq!(cards_before.len(), 2);

        // Delete vocab deck, reassigning cards to grammar deck
        let count = delete_deck_with_reassignment(&conn, vocab_deck.id, Some(grammar_deck.id)).unwrap();
        assert_eq!(count, 2);

        // Verify vocab deck is deleted
        let deck = queries::get_deck_by_id(&conn, vocab_deck.id).unwrap();
        assert!(deck.is_none());

        // Verify cards moved to grammar deck
        let grammar_cards = queries::get_cards_by_deck(&conn, grammar_deck.id).unwrap();
        assert_eq!(grammar_cards.len(), 2);
    }

    #[test]
    fn test_bulk_move_cards() {
        let conn = setup_test_db();
        setup_test_decks(&conn);

        let decks = queries::get_all_decks(&conn).unwrap();
        let vocab_deck = decks.iter().find(|d| d.name == "Languages::Japanese::Vocab").unwrap();
        let grammar_deck = decks.iter().find(|d| d.name == "Languages::Japanese::Grammar").unwrap();

        // Create cards
        let note_types = queries::get_all_note_types(&conn).unwrap();
        let basic_type = note_types.iter().find(|nt| nt.name == "Basic").unwrap();

        queries::insert_note(
            &conn,
            basic_type.id,
            vocab_deck.id,
            &["A".to_string(), "1".to_string()],
            &[],
        ).unwrap();
        queries::insert_note(
            &conn,
            basic_type.id,
            vocab_deck.id,
            &["B".to_string(), "2".to_string()],
            &[],
        ).unwrap();
        queries::insert_note(
            &conn,
            basic_type.id,
            vocab_deck.id,
            &["C".to_string(), "3".to_string()],
            &[],
        ).unwrap();

        let cards = queries::get_cards_by_deck(&conn, vocab_deck.id).unwrap();
        let card_ids: Vec<i64> = cards.iter().take(2).map(|c| c.id).collect();

        // Move first two cards to grammar deck
        let count = bulk_move_cards_to_deck(&conn, &card_ids, grammar_deck.id).unwrap();
        assert_eq!(count, 2);

        // Verify moves
        let vocab_cards = queries::get_cards_by_deck(&conn, vocab_deck.id).unwrap();
        let grammar_cards = queries::get_cards_by_deck(&conn, grammar_deck.id).unwrap();

        assert_eq!(vocab_cards.len(), 1);
        assert_eq!(grammar_cards.len(), 2);
    }

    #[test]
    fn test_get_child_decks() {
        let conn = setup_test_db();
        setup_test_decks(&conn);

        let children = get_child_decks(&conn, "Languages::Japanese").unwrap();
        assert_eq!(children.len(), 2);
        assert!(children.contains(&"Languages::Japanese::Vocab".to_string()));
        assert!(children.contains(&"Languages::Japanese::Grammar".to_string()));

        let no_children = get_child_decks(&conn, "Math").unwrap();
        assert!(no_children.is_empty());
    }
}
