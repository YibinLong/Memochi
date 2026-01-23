// APKG Import/Export Integration Tests

mod common;

use chrono::Utc;
use memochi_lib::{
    apkg::{
        exporter::{export_apkg_full, ExportData, ExportOptions},
        parser::{import_to_memochi, parse_apkg_full},
    },
    db::models::{Card, CardState, CardTemplate, Deck, FieldDefinition, Note, NoteType},
};
use tempfile::tempdir;

use common::create_memory_test_db;

// ============================================================================
// Export Tests
// ============================================================================

#[test]
fn test_export_basic_deck() {
    let now = Utc::now();

    let data = ExportData {
        note_types: vec![NoteType {
            id: 1,
            name: "Basic".to_string(),
            fields: vec![
                FieldDefinition {
                    name: "Front".to_string(),
                    ord: 0,
                },
                FieldDefinition {
                    name: "Back".to_string(),
                    ord: 1,
                },
            ],
            templates: vec![CardTemplate {
                name: "Card 1".to_string(),
                qfmt: "{{Front}}".to_string(),
                afmt: "{{FrontSide}}<hr>{{Back}}".to_string(),
                ord: 0,
            }],
            css: ".card { font-family: arial; font-size: 20px; }".to_string(),
            created_at: now,
            modified_at: now,
        }],
        decks: vec![Deck {
            id: 1,
            name: "Test Deck".to_string(),
            description: Some("A test deck".to_string()),
            settings: Default::default(),
            created_at: now,
            updated_at: now,
        }],
        notes: vec![
            Note {
                id: 1,
                note_type_id: 1,
                fields: vec!["What is 2+2?".to_string(), "4".to_string()],
                tags: vec!["math".to_string()],
                created_at: now,
                modified_at: now,
            },
            Note {
                id: 2,
                note_type_id: 1,
                fields: vec!["Capital of France?".to_string(), "Paris".to_string()],
                tags: vec!["geography".to_string()],
                created_at: now,
                modified_at: now,
            },
        ],
        cards: vec![
            Card {
                id: 1,
                note_id: 1,
                deck_id: 1,
                template_index: 0,
                due: Some(now),
                interval: 5,
                ease_factor: 2.5,
                review_count: 3,
                lapses: 0,
                state: CardState::Review,
                created_at: now,
                modified_at: now,
            },
            Card {
                id: 2,
                note_id: 2,
                deck_id: 1,
                template_index: 0,
                due: None,
                interval: 0,
                ease_factor: 2.5,
                review_count: 0,
                lapses: 0,
                state: CardState::New,
                created_at: now,
                modified_at: now,
            },
        ],
        reviews: Vec::new(),
        media: Vec::new(),
    };

    let dir = tempdir().unwrap();
    let path = dir.path().join("test_deck.apkg");

    let options = ExportOptions {
        include_scheduling: true,
        include_reviews: false,
        include_media: false,
        deck_ids: None,
    };

    let result = export_apkg_full(&path, &data, &options);
    assert!(result.is_ok(), "Export failed: {:?}", result.err());

    let stats = result.unwrap();
    assert_eq!(stats.decks_exported, 1);
    assert_eq!(stats.note_types_exported, 1);
    assert_eq!(stats.notes_exported, 2);
    assert_eq!(stats.cards_exported, 2);
    assert!(stats.file_size_bytes > 0);
}

#[test]
fn test_export_without_scheduling() {
    let now = Utc::now();

    let data = ExportData {
        note_types: vec![NoteType {
            id: 1,
            name: "Basic".to_string(),
            fields: vec![
                FieldDefinition {
                    name: "Front".to_string(),
                    ord: 0,
                },
                FieldDefinition {
                    name: "Back".to_string(),
                    ord: 1,
                },
            ],
            templates: vec![CardTemplate {
                name: "Card 1".to_string(),
                qfmt: "{{Front}}".to_string(),
                afmt: "{{Back}}".to_string(),
                ord: 0,
            }],
            css: String::new(),
            created_at: now,
            modified_at: now,
        }],
        decks: vec![Deck {
            id: 1,
            name: "Test".to_string(),
            description: None,
            settings: Default::default(),
            created_at: now,
            updated_at: now,
        }],
        notes: vec![Note {
            id: 1,
            note_type_id: 1,
            fields: vec!["Q".to_string(), "A".to_string()],
            tags: Vec::new(),
            created_at: now,
            modified_at: now,
        }],
        cards: vec![Card {
            id: 1,
            note_id: 1,
            deck_id: 1,
            template_index: 0,
            due: Some(now),
            interval: 10,
            ease_factor: 2.8,
            review_count: 5,
            lapses: 2,
            state: CardState::Review,
            created_at: now,
            modified_at: now,
        }],
        reviews: Vec::new(),
        media: Vec::new(),
    };

    let dir = tempdir().unwrap();
    let path = dir.path().join("no_scheduling.apkg");

    let options = ExportOptions {
        include_scheduling: false,
        include_reviews: false,
        include_media: false,
        deck_ids: None,
    };

    let result = export_apkg_full(&path, &data, &options);
    assert!(result.is_ok(), "Export failed: {:?}", result.err());

    // Verify export succeeds (the exported cards would be new cards)
    assert!(path.exists());
}

// ============================================================================
// Round-Trip Tests
// ============================================================================

#[test]
fn test_export_import_roundtrip() {
    let now = Utc::now();
    let dir = tempdir().unwrap();
    let apkg_path = dir.path().join("roundtrip.apkg");

    // Create export data
    let export_data = ExportData {
        note_types: vec![NoteType {
            id: 1,
            name: "RoundTrip Basic".to_string(),
            fields: vec![
                FieldDefinition {
                    name: "Question".to_string(),
                    ord: 0,
                },
                FieldDefinition {
                    name: "Answer".to_string(),
                    ord: 1,
                },
            ],
            templates: vec![CardTemplate {
                name: "Forward".to_string(),
                qfmt: "{{Question}}".to_string(),
                afmt: "{{FrontSide}}<hr>{{Answer}}".to_string(),
                ord: 0,
            }],
            css: ".card { text-align: center; }".to_string(),
            created_at: now,
            modified_at: now,
        }],
        decks: vec![Deck {
            id: 1,
            name: "RoundTrip Test".to_string(),
            description: Some("Testing round-trip".to_string()),
            settings: Default::default(),
            created_at: now,
            updated_at: now,
        }],
        notes: vec![
            Note {
                id: 1,
                note_type_id: 1,
                fields: vec!["What color is the sky?".to_string(), "Blue".to_string()],
                tags: vec!["science".to_string(), "nature".to_string()],
                created_at: now,
                modified_at: now,
            },
            Note {
                id: 2,
                note_type_id: 1,
                fields: vec!["What is H2O?".to_string(), "Water".to_string()],
                tags: vec!["science".to_string(), "chemistry".to_string()],
                created_at: now,
                modified_at: now,
            },
        ],
        cards: vec![
            Card {
                id: 1,
                note_id: 1,
                deck_id: 1,
                template_index: 0,
                due: None,
                interval: 0,
                ease_factor: 2.5,
                review_count: 0,
                lapses: 0,
                state: CardState::New,
                created_at: now,
                modified_at: now,
            },
            Card {
                id: 2,
                note_id: 2,
                deck_id: 1,
                template_index: 0,
                due: None,
                interval: 0,
                ease_factor: 2.5,
                review_count: 0,
                lapses: 0,
                state: CardState::New,
                created_at: now,
                modified_at: now,
            },
        ],
        reviews: Vec::new(),
        media: Vec::new(),
    };

    // Export
    let export_options = ExportOptions {
        include_scheduling: true,
        include_reviews: false,
        include_media: false,
        deck_ids: None,
    };

    let export_result = export_apkg_full(&apkg_path, &export_data, &export_options);
    assert!(export_result.is_ok(), "Export failed: {:?}", export_result.err());

    let export_stats = export_result.unwrap();
    assert_eq!(export_stats.notes_exported, 2);
    assert_eq!(export_stats.cards_exported, 2);

    // Parse the exported file
    let parsed = parse_apkg_full(&apkg_path);
    assert!(parsed.is_ok(), "Parse failed: {:?}", parsed.err());

    let parsed_data = parsed.unwrap();

    // Verify parsed data
    assert_eq!(parsed_data.decks.len(), 2); // Includes default deck
    assert_eq!(parsed_data.models.len(), 1);
    assert_eq!(parsed_data.notes.len(), 2);
    assert_eq!(parsed_data.cards.len(), 2);

    // Find our deck (not the default)
    let our_deck = parsed_data
        .decks
        .iter()
        .find(|d| d.name.contains("RoundTrip"))
        .expect("Our deck not found");
    assert_eq!(our_deck.name, "RoundTrip Test");

    // Verify note type
    let note_type = &parsed_data.models[0];
    assert_eq!(note_type.name, "RoundTrip Basic");
    assert_eq!(note_type.flds.len(), 2);
    assert_eq!(note_type.tmpls.len(), 1);

    // Import into a fresh database
    let conn = create_memory_test_db();
    let import_result = import_to_memochi(&conn, &parsed_data);
    assert!(import_result.is_ok(), "Import failed: {:?}", import_result.err());

    let (import_stats, _) = import_result.unwrap();
    assert_eq!(import_stats.notes_imported, 2);
    assert_eq!(import_stats.cards_imported, 2);
}

// ============================================================================
// Multiple Note Types Test
// ============================================================================

#[test]
fn test_export_multiple_note_types() {
    let now = Utc::now();

    let data = ExportData {
        note_types: vec![
            NoteType {
                id: 1,
                name: "Basic".to_string(),
                fields: vec![
                    FieldDefinition {
                        name: "Front".to_string(),
                        ord: 0,
                    },
                    FieldDefinition {
                        name: "Back".to_string(),
                        ord: 1,
                    },
                ],
                templates: vec![CardTemplate {
                    name: "Card 1".to_string(),
                    qfmt: "{{Front}}".to_string(),
                    afmt: "{{Back}}".to_string(),
                    ord: 0,
                }],
                css: String::new(),
                created_at: now,
                modified_at: now,
            },
            NoteType {
                id: 2,
                name: "Basic (and reversed)".to_string(),
                fields: vec![
                    FieldDefinition {
                        name: "Front".to_string(),
                        ord: 0,
                    },
                    FieldDefinition {
                        name: "Back".to_string(),
                        ord: 1,
                    },
                ],
                templates: vec![
                    CardTemplate {
                        name: "Forward".to_string(),
                        qfmt: "{{Front}}".to_string(),
                        afmt: "{{Back}}".to_string(),
                        ord: 0,
                    },
                    CardTemplate {
                        name: "Reverse".to_string(),
                        qfmt: "{{Back}}".to_string(),
                        afmt: "{{Front}}".to_string(),
                        ord: 1,
                    },
                ],
                css: String::new(),
                created_at: now,
                modified_at: now,
            },
        ],
        decks: vec![Deck {
            id: 1,
            name: "Multi Type Deck".to_string(),
            description: None,
            settings: Default::default(),
            created_at: now,
            updated_at: now,
        }],
        notes: vec![
            Note {
                id: 1,
                note_type_id: 1,
                fields: vec!["Basic Q".to_string(), "Basic A".to_string()],
                tags: Vec::new(),
                created_at: now,
                modified_at: now,
            },
            Note {
                id: 2,
                note_type_id: 2,
                fields: vec!["Reversed Q".to_string(), "Reversed A".to_string()],
                tags: Vec::new(),
                created_at: now,
                modified_at: now,
            },
        ],
        cards: vec![
            Card {
                id: 1,
                note_id: 1,
                deck_id: 1,
                template_index: 0,
                due: None,
                interval: 0,
                ease_factor: 2.5,
                review_count: 0,
                lapses: 0,
                state: CardState::New,
                created_at: now,
                modified_at: now,
            },
            Card {
                id: 2,
                note_id: 2,
                deck_id: 1,
                template_index: 0,
                due: None,
                interval: 0,
                ease_factor: 2.5,
                review_count: 0,
                lapses: 0,
                state: CardState::New,
                created_at: now,
                modified_at: now,
            },
            Card {
                id: 3,
                note_id: 2,
                deck_id: 1,
                template_index: 1,
                due: None,
                interval: 0,
                ease_factor: 2.5,
                review_count: 0,
                lapses: 0,
                state: CardState::New,
                created_at: now,
                modified_at: now,
            },
        ],
        reviews: Vec::new(),
        media: Vec::new(),
    };

    let dir = tempdir().unwrap();
    let path = dir.path().join("multi_type.apkg");

    let options = ExportOptions::default();

    let result = export_apkg_full(&path, &data, &options);
    assert!(result.is_ok());

    let stats = result.unwrap();
    assert_eq!(stats.note_types_exported, 2);
    assert_eq!(stats.notes_exported, 2);
    assert_eq!(stats.cards_exported, 3);
}

// ============================================================================
// Tags Test
// ============================================================================

#[test]
fn test_export_import_tags() {
    let now = Utc::now();
    let dir = tempdir().unwrap();
    let path = dir.path().join("tags.apkg");

    let data = ExportData {
        note_types: vec![NoteType {
            id: 1,
            name: "Basic".to_string(),
            fields: vec![
                FieldDefinition {
                    name: "Front".to_string(),
                    ord: 0,
                },
                FieldDefinition {
                    name: "Back".to_string(),
                    ord: 1,
                },
            ],
            templates: vec![CardTemplate {
                name: "Card".to_string(),
                qfmt: "{{Front}}".to_string(),
                afmt: "{{Back}}".to_string(),
                ord: 0,
            }],
            css: String::new(),
            created_at: now,
            modified_at: now,
        }],
        decks: vec![Deck {
            id: 1,
            name: "Tags Test".to_string(),
            description: None,
            settings: Default::default(),
            created_at: now,
            updated_at: now,
        }],
        notes: vec![Note {
            id: 1,
            note_type_id: 1,
            fields: vec!["Tagged note".to_string(), "Answer".to_string()],
            tags: vec![
                "tag1".to_string(),
                "nested::tag".to_string(),
                "special-chars_123".to_string(),
            ],
            created_at: now,
            modified_at: now,
        }],
        cards: vec![Card {
            id: 1,
            note_id: 1,
            deck_id: 1,
            template_index: 0,
            due: None,
            interval: 0,
            ease_factor: 2.5,
            review_count: 0,
            lapses: 0,
            state: CardState::New,
            created_at: now,
            modified_at: now,
        }],
        reviews: Vec::new(),
        media: Vec::new(),
    };

    let options = ExportOptions::default();
    let export_result = export_apkg_full(&path, &data, &options);
    assert!(export_result.is_ok());

    // Parse and verify tags
    let parsed = parse_apkg_full(&path).unwrap();
    assert_eq!(parsed.notes.len(), 1);

    // Verify tags are preserved (Anki uses space-separated format)
    let note = &parsed.notes[0];
    let tags: Vec<&str> = note.tags.split_whitespace().collect();
    assert!(tags.contains(&"tag1"));
    assert!(tags.contains(&"nested::tag"));
    assert!(tags.contains(&"special-chars_123"));
}

// ============================================================================
// Field Content Tests
// ============================================================================

#[test]
fn test_export_html_content() {
    let now = Utc::now();
    let dir = tempdir().unwrap();
    let path = dir.path().join("html_content.apkg");

    let data = ExportData {
        note_types: vec![NoteType {
            id: 1,
            name: "Basic".to_string(),
            fields: vec![
                FieldDefinition {
                    name: "Front".to_string(),
                    ord: 0,
                },
                FieldDefinition {
                    name: "Back".to_string(),
                    ord: 1,
                },
            ],
            templates: vec![CardTemplate {
                name: "Card".to_string(),
                qfmt: "{{Front}}".to_string(),
                afmt: "{{Back}}".to_string(),
                ord: 0,
            }],
            css: String::new(),
            created_at: now,
            modified_at: now,
        }],
        decks: vec![Deck {
            id: 1,
            name: "HTML Test".to_string(),
            description: None,
            settings: Default::default(),
            created_at: now,
            updated_at: now,
        }],
        notes: vec![Note {
            id: 1,
            note_type_id: 1,
            fields: vec![
                "<b>Bold</b> and <i>italic</i>".to_string(),
                "<ul><li>Item 1</li><li>Item 2</li></ul>".to_string(),
            ],
            tags: Vec::new(),
            created_at: now,
            modified_at: now,
        }],
        cards: vec![Card {
            id: 1,
            note_id: 1,
            deck_id: 1,
            template_index: 0,
            due: None,
            interval: 0,
            ease_factor: 2.5,
            review_count: 0,
            lapses: 0,
            state: CardState::New,
            created_at: now,
            modified_at: now,
        }],
        reviews: Vec::new(),
        media: Vec::new(),
    };

    let options = ExportOptions::default();
    let export_result = export_apkg_full(&path, &data, &options);
    assert!(export_result.is_ok());

    // Verify HTML is preserved
    let parsed = parse_apkg_full(&path).unwrap();
    let fields: Vec<&str> = parsed.notes[0].flds.split('\x1f').collect();
    assert!(fields[0].contains("<b>Bold</b>"));
    assert!(fields[1].contains("<li>Item 1</li>"));
}

// ============================================================================
// Error Handling Tests
// ============================================================================

#[test]
fn test_parse_nonexistent_file() {
    let result = parse_apkg_full("/nonexistent/path/file.apkg");
    assert!(result.is_err());
}

#[test]
fn test_export_to_invalid_path() {
    let data = ExportData {
        note_types: Vec::new(),
        decks: Vec::new(),
        notes: Vec::new(),
        cards: Vec::new(),
        reviews: Vec::new(),
        media: Vec::new(),
    };

    let options = ExportOptions::default();
    let result = export_apkg_full("/nonexistent/directory/test.apkg", &data, &options);
    assert!(result.is_err());
}
