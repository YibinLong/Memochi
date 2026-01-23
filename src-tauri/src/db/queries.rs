// Database queries

use chrono::Utc;
use rusqlite::{params, Connection};

use super::connection::DbResult;
use super::models::{Card, CardState, Deck, DeckStats, Rating, Review};

// ============================================================================
// Deck queries
// ============================================================================

pub fn get_all_decks(conn: &Connection) -> DbResult<Vec<Deck>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, created_at, updated_at FROM decks ORDER BY name",
    )?;

    let decks = stmt
        .query_map([], |row| {
            Ok(Deck {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                created_at: row.get(3)?,
                updated_at: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(decks)
}

pub fn get_deck_by_id(conn: &Connection, id: i64) -> DbResult<Option<Deck>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, created_at, updated_at FROM decks WHERE id = ?",
    )?;

    let deck = stmt
        .query_row([id], |row| {
            Ok(Deck {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                created_at: row.get(3)?,
                updated_at: row.get(4)?,
            })
        })
        .ok();

    Ok(deck)
}

pub fn insert_deck(conn: &Connection, name: &str, description: Option<&str>) -> DbResult<i64> {
    let now = Utc::now();
    conn.execute(
        "INSERT INTO decks (name, description, created_at, updated_at) VALUES (?, ?, ?, ?)",
        params![name, description, now, now],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn update_deck(
    conn: &Connection,
    id: i64,
    name: &str,
    description: Option<&str>,
) -> DbResult<()> {
    let now = Utc::now();
    conn.execute(
        "UPDATE decks SET name = ?, description = ?, updated_at = ? WHERE id = ?",
        params![name, description, now, id],
    )?;
    Ok(())
}

pub fn delete_deck(conn: &Connection, id: i64) -> DbResult<()> {
    conn.execute("DELETE FROM decks WHERE id = ?", [id])?;
    Ok(())
}

// ============================================================================
// Card queries
// ============================================================================

pub fn get_card_by_id(conn: &Connection, id: i64) -> DbResult<Option<Card>> {
    let mut stmt = conn.prepare(
        "SELECT id, deck_id, front, back, state, due, interval, ease_factor, review_count, created_at, updated_at
         FROM cards WHERE id = ?",
    )?;

    let card = stmt
        .query_row([id], |row| {
            Ok(Card {
                id: row.get(0)?,
                deck_id: row.get(1)?,
                front: row.get(2)?,
                back: row.get(3)?,
                state: parse_card_state(row.get::<_, String>(4)?),
                due: row.get(5)?,
                interval: row.get(6)?,
                ease_factor: row.get(7)?,
                review_count: row.get(8)?,
                created_at: row.get(9)?,
                updated_at: row.get(10)?,
            })
        })
        .ok();

    Ok(card)
}

pub fn get_cards_by_deck(conn: &Connection, deck_id: i64) -> DbResult<Vec<Card>> {
    let mut stmt = conn.prepare(
        "SELECT id, deck_id, front, back, state, due, interval, ease_factor, review_count, created_at, updated_at
         FROM cards WHERE deck_id = ? ORDER BY created_at",
    )?;

    let cards = stmt
        .query_map([deck_id], |row| {
            Ok(Card {
                id: row.get(0)?,
                deck_id: row.get(1)?,
                front: row.get(2)?,
                back: row.get(3)?,
                state: parse_card_state(row.get::<_, String>(4)?),
                due: row.get(5)?,
                interval: row.get(6)?,
                ease_factor: row.get(7)?,
                review_count: row.get(8)?,
                created_at: row.get(9)?,
                updated_at: row.get(10)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(cards)
}

pub fn get_due_cards(conn: &Connection, deck_id: i64, limit: i32) -> DbResult<Vec<Card>> {
    let now = Utc::now();
    let mut stmt = conn.prepare(
        "SELECT id, deck_id, front, back, state, due, interval, ease_factor, review_count, created_at, updated_at
         FROM cards
         WHERE deck_id = ? AND (due IS NULL OR due <= ?) AND state != 'suspended'
         ORDER BY
           CASE state WHEN 'new' THEN 0 WHEN 'learning' THEN 1 ELSE 2 END,
           due
         LIMIT ?",
    )?;

    let cards = stmt
        .query_map(params![deck_id, now, limit], |row| {
            Ok(Card {
                id: row.get(0)?,
                deck_id: row.get(1)?,
                front: row.get(2)?,
                back: row.get(3)?,
                state: parse_card_state(row.get::<_, String>(4)?),
                due: row.get(5)?,
                interval: row.get(6)?,
                ease_factor: row.get(7)?,
                review_count: row.get(8)?,
                created_at: row.get(9)?,
                updated_at: row.get(10)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(cards)
}

pub fn insert_card(
    conn: &Connection,
    deck_id: i64,
    front: &str,
    back: &str,
) -> DbResult<i64> {
    let now = Utc::now();
    conn.execute(
        "INSERT INTO cards (deck_id, front, back, state, interval, ease_factor, review_count, created_at, updated_at)
         VALUES (?, ?, ?, 'new', 0, 2.5, 0, ?, ?)",
        params![deck_id, front, back, now, now],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn update_card(
    conn: &Connection,
    id: i64,
    front: &str,
    back: &str,
) -> DbResult<()> {
    let now = Utc::now();
    conn.execute(
        "UPDATE cards SET front = ?, back = ?, updated_at = ? WHERE id = ?",
        params![front, back, now, id],
    )?;
    Ok(())
}

pub fn update_card_schedule(
    conn: &Connection,
    id: i64,
    state: CardState,
    due: chrono::DateTime<Utc>,
    interval: i32,
    ease_factor: f64,
    review_count: i32,
) -> DbResult<()> {
    let now = Utc::now();
    let state_str = card_state_to_string(state);
    conn.execute(
        "UPDATE cards SET state = ?, due = ?, interval = ?, ease_factor = ?, review_count = ?, updated_at = ? WHERE id = ?",
        params![state_str, due, interval, ease_factor, review_count, now, id],
    )?;
    Ok(())
}

pub fn delete_card(conn: &Connection, id: i64) -> DbResult<()> {
    conn.execute("DELETE FROM cards WHERE id = ?", [id])?;
    Ok(())
}

// ============================================================================
// Review queries
// ============================================================================

pub fn insert_review(
    conn: &Connection,
    card_id: i64,
    rating: Rating,
    interval: i32,
    ease_factor: f64,
) -> DbResult<i64> {
    let now = Utc::now();
    conn.execute(
        "INSERT INTO reviews (card_id, rating, interval, ease_factor, reviewed_at)
         VALUES (?, ?, ?, ?, ?)",
        params![card_id, rating.as_i32(), interval, ease_factor, now],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn get_reviews_today(conn: &Connection) -> DbResult<i32> {
    let today = Utc::now().date_naive();
    let count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM reviews WHERE date(reviewed_at) = ?",
        [today.to_string()],
        |row| row.get(0),
    )?;
    Ok(count)
}

// ============================================================================
// Stats queries
// ============================================================================

pub fn get_deck_stats(conn: &Connection, deck_id: i64) -> DbResult<DeckStats> {
    let now = Utc::now();

    let total: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ?",
        [deck_id],
        |row| row.get(0),
    )?;

    let new: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ? AND state = 'new'",
        [deck_id],
        |row| row.get(0),
    )?;

    let learning: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ? AND state = 'learning'",
        [deck_id],
        |row| row.get(0),
    )?;

    let review: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ? AND state = 'review'",
        [deck_id],
        |row| row.get(0),
    )?;

    let due: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE deck_id = ? AND (due IS NULL OR due <= ?) AND state != 'suspended'",
        params![deck_id, now],
        |row| row.get(0),
    )?;

    Ok(DeckStats {
        deck_id,
        total_cards: total,
        new_cards: new,
        learning_cards: learning,
        review_cards: review,
        due_cards: due,
    })
}

// ============================================================================
// Helper functions
// ============================================================================

fn parse_card_state(s: String) -> CardState {
    match s.as_str() {
        "new" => CardState::New,
        "learning" => CardState::Learning,
        "review" => CardState::Review,
        "suspended" => CardState::Suspended,
        _ => CardState::New,
    }
}

fn card_state_to_string(state: CardState) -> &'static str {
    match state {
        CardState::New => "new",
        CardState::Learning => "learning",
        CardState::Review => "review",
        CardState::Suspended => "suspended",
    }
}
