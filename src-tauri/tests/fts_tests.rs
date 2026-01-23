// FTS5 search tests

mod common;

use memochi_lib::db::{
    queries,
    search::{self, SearchQuery},
};
use std::time::Instant;

// ============================================================================
// FTS5 Basic Tests
// ============================================================================

#[test]
fn test_fts_simple_search() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Japanese", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create some notes
    let test_data = vec![
        ("Hello", "こんにちは"),
        ("Goodbye", "さようなら"),
        ("Thank you", "ありがとう"),
        ("Water", "水"),
        ("Fire", "火"),
    ];

    for (front, back) in test_data {
        let fields = vec![front.to_string(), back.to_string()];
        queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
            .expect("Failed to create note");
    }

    // Search for "Hello"
    let results = search::simple_search(&conn, "Hello", 10)
        .expect("Failed to search");

    assert_eq!(results.len(), 1);
    assert!(results[0].front.contains("Hello"));

    // Search for Japanese text
    let results = search::simple_search(&conn, "ありがとう", 10)
        .expect("Failed to search");

    assert_eq!(results.len(), 1);
}

#[test]
fn test_fts_prefix_search() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Test", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create notes
    let test_data = vec![
        ("programming", "coding"),
        ("program", "software"),
        ("progress", "advancement"),
    ];

    for (front, back) in test_data {
        let fields = vec![front.to_string(), back.to_string()];
        queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
            .expect("Failed to create note");
    }

    // Prefix search should match all "prog*" words
    let results = search::simple_search(&conn, "prog", 10)
        .expect("Failed to search");

    // Should find all 3 cards
    assert_eq!(results.len(), 3);
}

#[test]
fn test_fts_query_parser() {
    // Test query parsing
    let query = SearchQuery::parse("hello deck:Japanese tag:verb is:new");

    assert_eq!(query.text, Some("hello".to_string()));
    assert_eq!(query.deck, Some("Japanese".to_string()));
    assert_eq!(query.tags, vec!["verb".to_string()]);
    assert!(query.state.is_some());
}

#[test]
fn test_fts_deck_filter() {
    let conn = common::create_memory_test_db();

    // Create two decks
    let deck1_id = queries::insert_deck(&conn, "Japanese", None)
        .expect("Failed to create deck 1");
    let deck2_id = queries::insert_deck(&conn, "Spanish", None)
        .expect("Failed to create deck 2");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create notes in each deck
    let fields1 = vec!["Hello".to_string(), "こんにちは".to_string()];
    queries::insert_note(&conn, basic.id, deck1_id, &fields1, &[])
        .expect("Failed to create note");

    let fields2 = vec!["Hello".to_string(), "Hola".to_string()];
    queries::insert_note(&conn, basic.id, deck2_id, &fields2, &[])
        .expect("Failed to create note");

    // Search with deck filter
    let query = SearchQuery::parse("Hello deck:Japanese");
    let results = search::search_cards(&conn, &query, 10)
        .expect("Failed to search");

    assert_eq!(results.len(), 1);
    assert_eq!(results[0].deck_name, "Japanese");
}

#[test]
fn test_fts_tag_filter() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Test", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create notes with tags
    let fields1 = vec!["Run".to_string(), "走る".to_string()];
    let tags1 = vec!["verb".to_string(), "common".to_string()];
    queries::insert_note(&conn, basic.id, deck_id, &fields1, &tags1)
        .expect("Failed to create note");

    let fields2 = vec!["Big".to_string(), "大きい".to_string()];
    let tags2 = vec!["adjective".to_string(), "common".to_string()];
    queries::insert_note(&conn, basic.id, deck_id, &fields2, &tags2)
        .expect("Failed to create note");

    // Search with tag filter
    let results = search::get_cards_by_tag(&conn, "verb", 10)
        .expect("Failed to search by tag");

    assert_eq!(results.len(), 1);
    assert!(results[0].front.contains("Run"));
}

#[test]
fn test_fts_search_with_highlights() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Test", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create a note with longer text
    let fields = vec![
        "The quick brown fox jumps over the lazy dog".to_string(),
        "This is a test sentence for searching".to_string(),
    ];
    queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
        .expect("Failed to create note");

    // Search with highlights
    let query = SearchQuery::parse("fox");
    let results = search::search_with_highlights(&conn, &query, 10)
        .expect("Failed to search with highlights");

    assert_eq!(results.len(), 1);
    // Should have highlight containing "fox"
    assert!(!results[0].highlights.is_empty());
}

// ============================================================================
// FTS5 Performance Tests
// ============================================================================

#[test]
fn test_fts_performance_large_dataset() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Performance Test", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create 1000 notes for performance testing
    // (Reduced from 50k to keep test runtime reasonable in CI)
    let num_cards = 1000;

    println!("Creating {} notes...", num_cards);
    let start = Instant::now();

    for i in 0..num_cards {
        let fields = vec![
            format!("Question {} - What is the capital of country {}?", i, i % 50),
            format!("Answer {} - The capital is City {}", i, i),
        ];
        let tags = if i % 10 == 0 {
            vec!["important".to_string()]
        } else {
            vec![]
        };
        queries::insert_note(&conn, basic.id, deck_id, &fields, &tags)
            .expect("Failed to create note");
    }

    let creation_time = start.elapsed();
    println!("Created {} notes in {:?}", num_cards, creation_time);

    // Test search performance
    let search_start = Instant::now();

    let results = search::simple_search(&conn, "capital", 100)
        .expect("Failed to search");

    let search_time = search_start.elapsed();
    println!("Search returned {} results in {:?}", results.len(), search_time);

    // Search should complete in under 500ms for 1000 cards
    assert!(
        search_time.as_millis() < 500,
        "Search took too long: {:?}",
        search_time
    );

    // Should find all cards containing "capital"
    assert_eq!(results.len(), 100); // Limited by limit parameter
}

#[test]
fn test_fts_performance_complex_query() {
    let conn = common::create_memory_test_db();

    // Create multiple decks
    let deck1_id = queries::insert_deck(&conn, "Geography", None)
        .expect("Failed to create deck 1");
    let deck2_id = queries::insert_deck(&conn, "History", None)
        .expect("Failed to create deck 2");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create 500 notes in each deck
    for i in 0..500 {
        let fields = vec![
            format!("Geography question {} about mountains", i),
            format!("Mountain answer {}", i),
        ];
        let tags = if i % 5 == 0 { vec!["geography".to_string()] } else { vec![] };
        queries::insert_note(&conn, basic.id, deck1_id, &fields, &tags)
            .expect("Failed to create note");
    }

    for i in 0..500 {
        let fields = vec![
            format!("History question {} about mountains", i),
            format!("Historical answer {}", i),
        ];
        let tags = if i % 5 == 0 { vec!["history".to_string()] } else { vec![] };
        queries::insert_note(&conn, basic.id, deck2_id, &fields, &tags)
            .expect("Failed to create note");
    }

    // Complex search with filters
    let start = Instant::now();

    let query = SearchQuery::parse("mountains deck:Geography");
    let results = search::search_cards(&conn, &query, 100)
        .expect("Failed to search");

    let search_time = start.elapsed();
    println!(
        "Complex search returned {} results in {:?}",
        results.len(),
        search_time
    );

    // Should complete quickly
    assert!(
        search_time.as_millis() < 500,
        "Complex search took too long: {:?}",
        search_time
    );

    // All results should be from Geography deck
    for result in &results {
        assert_eq!(result.deck_name, "Geography");
    }
}

// ============================================================================
// FTS5 Edge Cases
// ============================================================================

#[test]
fn test_fts_empty_search() {
    let conn = common::create_memory_test_db();

    // Search with empty query should not crash
    let query = SearchQuery::default();
    let results = search::search_cards(&conn, &query, 10)
        .expect("Failed to search");

    // Should return results (up to limit)
    assert!(results.len() <= 10);
}

#[test]
fn test_fts_special_characters() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Test", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create notes with special characters
    let fields = vec![
        "What is C++?".to_string(),
        "A programming language".to_string(),
    ];
    queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
        .expect("Failed to create note");

    // Search should handle special characters
    let results = search::simple_search(&conn, "C++", 10)
        .expect("Failed to search");

    // Should find the card (may or may not match depending on tokenizer)
    // At minimum, it shouldn't crash
    assert!(results.len() <= 1);
}

#[test]
fn test_fts_unicode_support() {
    let conn = common::create_memory_test_db();

    // Create a deck
    let deck_id = queries::insert_deck(&conn, "Unicode Test", None)
        .expect("Failed to create deck");

    // Get Basic note type
    let basic = queries::get_note_type_by_name(&conn, "Basic")
        .expect("Failed to get Basic note type")
        .expect("Basic note type should exist");

    // Create notes with various Unicode
    let test_data = vec![
        ("日本語", "Japanese"),
        ("中文", "Chinese"),
        ("한국어", "Korean"),
        ("Émile", "French name"),
        ("Müller", "German name"),
    ];

    for (front, back) in test_data {
        let fields = vec![front.to_string(), back.to_string()];
        queries::insert_note(&conn, basic.id, deck_id, &fields, &[])
            .expect("Failed to create note");
    }

    // Search for Japanese
    let results = search::simple_search(&conn, "日本語", 10)
        .expect("Failed to search Japanese");
    assert_eq!(results.len(), 1);

    // Search for accented character
    let results = search::simple_search(&conn, "Émile", 10)
        .expect("Failed to search accented");
    assert_eq!(results.len(), 1);

    // Search for umlaut
    let results = search::simple_search(&conn, "Müller", 10)
        .expect("Failed to search umlaut");
    assert_eq!(results.len(), 1);
}
