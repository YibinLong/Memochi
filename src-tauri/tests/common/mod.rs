// Common test utilities

use memochi_lib::db::defaults::create_default_note_types;
use rusqlite::Connection;
use tempfile::TempDir;
use std::path::PathBuf;

/// Create a test database with migrations applied
pub fn create_test_db() -> (Connection, TempDir) {
    let temp_dir = TempDir::new().expect("Failed to create temp directory");
    let db_path = temp_dir.path().join("test.db");

    let conn = Connection::open(&db_path).expect("Failed to open database");
    conn.execute_batch("PRAGMA foreign_keys = ON;").expect("Failed to enable foreign keys");

    // Run all migrations
    conn.execute_batch(include_str!("../../migrations/001_initial_schema.sql"))
        .expect("Failed to run migration 001");
    conn.execute_batch(include_str!("../../migrations/002_note_types.sql"))
        .expect("Failed to run migration 002");
    conn.execute_batch(include_str!("../../migrations/003_notes_cards.sql"))
        .expect("Failed to run migration 003");
    conn.execute_batch(include_str!("../../migrations/004_fts5.sql"))
        .expect("Failed to run migration 004");
    conn.execute_batch(include_str!("../../migrations/005_media.sql"))
        .expect("Failed to run migration 005");
    conn.execute_batch(include_str!("../../migrations/006_review_log.sql"))
        .expect("Failed to run migration 006");
    conn.execute_batch(include_str!("../../migrations/007_review_log_undo.sql"))
        .expect("Failed to run migration 007");

    // Create default note types
    create_default_note_types(&conn).expect("Failed to create default note types");

    (conn, temp_dir)
}

/// Create an in-memory test database
pub fn create_memory_test_db() -> Connection {
    let conn = Connection::open_in_memory().expect("Failed to open in-memory database");
    conn.execute_batch("PRAGMA foreign_keys = ON;").expect("Failed to enable foreign keys");

    // Run all migrations
    conn.execute_batch(include_str!("../../migrations/001_initial_schema.sql"))
        .expect("Failed to run migration 001");
    conn.execute_batch(include_str!("../../migrations/002_note_types.sql"))
        .expect("Failed to run migration 002");
    conn.execute_batch(include_str!("../../migrations/003_notes_cards.sql"))
        .expect("Failed to run migration 003");
    conn.execute_batch(include_str!("../../migrations/004_fts5.sql"))
        .expect("Failed to run migration 004");
    conn.execute_batch(include_str!("../../migrations/005_media.sql"))
        .expect("Failed to run migration 005");
    conn.execute_batch(include_str!("../../migrations/006_review_log.sql"))
        .expect("Failed to run migration 006");
    conn.execute_batch(include_str!("../../migrations/007_review_log_undo.sql"))
        .expect("Failed to run migration 007");

    // Create default note types
    create_default_note_types(&conn).expect("Failed to create default note types");

    conn
}

/// Get the path to test fixtures
pub fn fixtures_path() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures")
}
