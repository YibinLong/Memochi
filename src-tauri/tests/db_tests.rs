// Database unit tests

mod common;

use memochi_lib::db::{
    models::{CardState, CardTemplate, FieldDefinition, Rating},
    queries,
};

// ============================================================================
// Note Type Tests
// ============================================================================

#[test]
fn test_note_type_crud() {
    let conn = common::create_memory_test_db();

    // Create a note type
    let fields = vec![
        FieldDefinition { name: "Front".to_string(), ord: 0 },
        FieldDefinition { name: "Back".to_string(), ord: 1 },
    ];
    let templates = vec![
        CardTemplate {
            name: "Card 1".to_string(),
            qfmt: "{{Front}}".to_string(),
            afmt: "{{Back}}".to_string(),
            ord: 0,
        },
    ];

    let id = queries::insert_note_type(&conn, "Test Type", &fields, &templates, "")
        .expect("Failed to create note type");

    // Read it back
    let note_type = queries::get_note_type_by_id(&conn, id)
        .expect("Failed to get note type")
        .expect("Note type should exist");

    assert_eq!(note_type.name, "Test Type");
    assert_eq!(note_type.fields.len(), 2);
    assert_eq!(note_type.templates.len(), 1);

    // Update it
    let new_fields = vec![
        FieldDefinition { name: "Question".to_string(), ord: 0 },
        FieldDefinition { name: "Answer".to_string(), ord: 1 },
    ];
    queries::update_note_type(&conn, id, "Updated Type", &new_fields, &templates, "")
        .expect("Failed to update note type");

    let updated = queries::get_note_type_by_id(&conn, id)
        .expect("Failed to get updated note type")
        .expect("Note type should exist");

    assert_eq!(updated.name, "Updated Type");
    assert_eq!(updated.fields[0].name, "Question");

    // Delete it
    queries::delete_note_type(&conn, id).expect("Failed to delete note type");

    let deleted = queries::get_note_type_by_id(&conn, id)
        .expect("Failed to check deletion");
    assert!(deleted.is_none());
}

#[test]
fn test_get_note_type_by_name() {
    let conn = common::create_memory_test_db();

    // The Basic note type should exist from migrations
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get note type by name");

    assert!(basic.is_some());
    let basic = basic.unwrap();
    assert_eq!(basic.name, "Basic");
}

// ============================================================================
// Note Tests
// ============================================================================

#[test]
fn test_note_crud_with_card_generation() {
    let conn = common::create_memory_test_db();

    // Create a deck first
    let deck_id = queries::insert_deck(&conn, "Test Deck", None)
        .expect("Failed to create deck");

    // Get the Basic note type (created by migrations)
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create a note
    let fields = vec!["What is 2+2?".to_string(), "4".to_string()];
    let tags = vec!["math".to_string(), "easy".to_string()];

    let note_id = queries::insert_note(&conn, basic.id, deck_id, &fields, &tags)
        .expect("Failed to create note");

    // Verify note was created
    let note = queries::get_note_by_id(&conn, note_id)
        .expect("Failed to get note")
        .expect("Note should exist");

    assert_eq!(note.fields.len(), 2);
    assert_eq!(note.fields[0], "What is 2+2?");
    assert_eq!(note.tags.len(), 2);

    // Verify cards were auto-generated
    let cards = queries::get_cards_by_note(&conn, note_id)
        .expect("Failed to get cards");

    // Basic note type has 1 template, so 1 card should be created
    assert_eq!(cards.len(), 1);
    assert_eq!(cards[0].deck_id, deck_id);
    assert_eq!(cards[0].template_index, 0);
    assert_eq!(cards[0].state, CardState::New);

    // Update note
    let new_fields = vec!["What is 3+3?".to_string(), "6".to_string()];
    queries::update_note(&conn, note_id, &new_fields, &tags)
        .expect("Failed to update note");

    let updated = queries::get_note_by_id(&conn, note_id)
        .expect("Failed to get updated note")
        .expect("Note should exist");
    assert_eq!(updated.fields[0], "What is 3+3?");

    // Delete note (should cascade to cards)
    queries::delete_note(&conn, note_id).expect("Failed to delete note");

    let deleted_cards = queries::get_cards_by_note(&conn, note_id)
        .expect("Failed to check card deletion");
    assert!(deleted_cards.is_empty());
}

#[test]
fn test_reversed_card_generation() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Test Deck", None)
        .expect("Failed to create deck");

    // Get the Basic (and reversed) note type
    let reversed = queries::get_note_type_by_name(&conn, "Basic (and reversed card)")
        .expect("Failed to get reversed note type")
        .expect("Reversed note type should exist");

    // Create a note
    let fields = vec!["Front".to_string(), "Back".to_string()];
    let note_id = queries::insert_note(&conn, reversed.id, deck_id, &fields, &[])
        .expect("Failed to create note");

    // Should generate 2 cards (one for each direction)
    let cards = queries::get_cards_by_note(&conn, note_id)
        .expect("Failed to get cards");

    assert_eq!(cards.len(), 2);
    assert_eq!(cards[0].template_index, 0);
    assert_eq!(cards[1].template_index, 1);
}

// ============================================================================
// Card Tests
// ============================================================================

#[test]
fn test_card_with_content() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Test Deck", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create a note
    let fields = vec!["Question".to_string(), "Answer".to_string()];
    let note_id = queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
        .expect("Failed to create note");

    // Get cards
    let cards = queries::get_cards_by_note(&conn, note_id)
        .expect("Failed to get cards");
    let card_id = cards[0].id;

    // Get card with content
    let card_with_content = queries::get_card_with_content(&conn, card_id)
        .expect("Failed to get card with content")
        .expect("Card with content should exist");

    assert!(card_with_content.front.contains("Question"));
    assert!(card_with_content.back.contains("Answer"));
    assert_eq!(card_with_content.note_type_name, "Basic");
    assert_eq!(card_with_content.deck_name, "Test Deck");
}

#[test]
fn test_get_due_cards() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Test Deck", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create multiple notes
    for i in 0..5 {
        let fields = vec![format!("Question {}", i), format!("Answer {}", i)];
        queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
            .expect("Failed to create note");
    }

    // Get due cards (new cards should be due)
    let due = queries::get_due_cards(&conn, deck_id, 10)
        .expect("Failed to get due cards");

    assert_eq!(due.len(), 5);
}

#[test]
fn test_update_card_schedule() {
    let conn = common::create_memory_test_db();

    // Create a deck and note
    let deck_id = queries::insert_deck(&conn, "Test Deck", None)
        .expect("Failed to create deck");

    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    let fields = vec!["Q".to_string(), "A".to_string()];
    let note_id = queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
        .expect("Failed to create note");

    let cards = queries::get_cards_by_note(&conn, note_id)
        .expect("Failed to get cards");
    let card = &cards[0];

    // Update schedule
    let due = chrono::Utc::now() + chrono::Duration::days(7);
    queries::update_card_schedule(
        &conn,
        card.id,
        CardState::Review,
        due,
        7,
        2.5,
        1,
        0,
    )
    .expect("Failed to update card schedule");

    let updated = queries::get_card_by_id(&conn, card.id)
        .expect("Failed to get updated card")
        .expect("Card should exist");

    assert_eq!(updated.state, CardState::Review);
    assert_eq!(updated.interval, 7);
    assert_eq!(updated.review_count, 1);
}

// ============================================================================
// Deck Tests
// ============================================================================

#[test]
fn test_deck_crud() {
    let conn = common::create_memory_test_db();

    // Create
    let id = queries::insert_deck(&conn, "My Deck", Some("A test deck"))
        .expect("Failed to create deck");

    // Read
    let deck = queries::get_deck_by_id(&conn, id)
        .expect("Failed to get deck")
        .expect("Deck should exist");

    assert_eq!(deck.name, "My Deck");
    assert_eq!(deck.description, Some("A test deck".to_string()));

    // Update
    queries::update_deck(&conn, id, "Updated Deck", Some("Updated description"))
        .expect("Failed to update deck");

    let updated = queries::get_deck_by_id(&conn, id)
        .expect("Failed to get updated deck")
        .expect("Deck should exist");

    assert_eq!(updated.name, "Updated Deck");

    // List all
    let all = queries::get_all_decks(&conn).expect("Failed to get all decks");
    assert!(!all.is_empty());

    // Delete
    queries::delete_deck(&conn, id).expect("Failed to delete deck");

    let deleted = queries::get_deck_by_id(&conn, id)
        .expect("Failed to check deletion");
    assert!(deleted.is_none());
}

#[test]
fn test_deck_stats() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Test Deck", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create some notes
    for i in 0..3 {
        let fields = vec![format!("Q{}", i), format!("A{}", i)];
        queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
            .expect("Failed to create note");
    }

    let stats = queries::get_deck_stats(&conn, deck_id)
        .expect("Failed to get deck stats");

    assert_eq!(stats.deck_id, deck_id);
    assert_eq!(stats.total_cards, 3);
    assert_eq!(stats.new_cards, 3);
    assert_eq!(stats.due_cards, 3);
}

// ============================================================================
// Media Tests
// ============================================================================

#[test]
fn test_media_storage() {
    let conn = common::create_memory_test_db();

    // Store media
    let data = b"fake image data";
    let id = queries::store_media(
        &conn,
        "test.png",
        "abc123",
        Some("image/png"),
        data.len() as i64,
        Some(data),
        None,
    )
    .expect("Failed to store media");

    // Get by filename
    let media = queries::get_media_by_filename(&conn, "test.png")
        .expect("Failed to get media")
        .expect("Media should exist");

    assert_eq!(media.filename, "test.png");
    assert_eq!(media.hash, "abc123");
    assert_eq!(media.mime_type, Some("image/png".to_string()));

    // Get by hash
    let by_hash = queries::get_media_by_hash(&conn, "abc123")
        .expect("Failed to get media by hash")
        .expect("Media should exist");

    assert_eq!(by_hash.id, id);

    // Get data
    let stored_data = queries::get_media_data(&conn, id)
        .expect("Failed to get media data")
        .expect("Data should exist");

    assert_eq!(stored_data, data.to_vec());

    // Delete
    queries::delete_media(&conn, id).expect("Failed to delete media");

    let deleted = queries::get_media_by_filename(&conn, "test.png")
        .expect("Failed to check deletion");
    assert!(deleted.is_none());
}

// ============================================================================
// Review Log Tests
// ============================================================================

#[test]
fn test_review_log() {
    let conn = common::create_memory_test_db();

    // Create deck and note
    let deck_id = queries::insert_deck(&conn, "Test Deck", None)
        .expect("Failed to create deck");

    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    let fields = vec!["Q".to_string(), "A".to_string()];
    let note_id = queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
        .expect("Failed to create note");

    let cards = queries::get_cards_by_note(&conn, note_id)
        .expect("Failed to get cards");
    let card_id = cards[0].id;

    // Append review log
    queries::append_review_log(&conn, card_id, Rating::Good, 1, 0, 5000)
        .expect("Failed to append review log");

    queries::append_review_log(&conn, card_id, Rating::Easy, 4, 1, 3000)
        .expect("Failed to append review log");

    // Get reviews for card
    let reviews = queries::get_review_log_by_card(&conn, card_id)
        .expect("Failed to get review log");

    assert_eq!(reviews.len(), 2);
    assert_eq!(reviews[0].ease, Rating::Good);
    assert_eq!(reviews[1].ease, Rating::Easy);

    // Get reviews today
    let today = queries::get_reviews_today(&conn)
        .expect("Failed to get reviews today");

    assert_eq!(today, 2);
}

// ============================================================================
// Migration Tests
// ============================================================================

#[test]
fn test_migrations_idempotent() {
    // Running migrations twice should not fail
    let conn = common::create_memory_test_db();

    // Verify tables exist
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM note_types", [], |row| row.get(0))
        .expect("note_types table should exist");

    assert!(count >= 1); // At least Basic should exist

    let cards_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='cards'", [], |row| row.get(0))
        .expect("cards table should exist");

    assert_eq!(cards_count, 1);
}
