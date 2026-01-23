// Common test utilities

use rusqlite::Connection;
use tempfile::TempDir;
use std::path::PathBuf;

/// Create a test database with migrations applied
pub fn create_test_db() -> (Connection, TempDir) {
    let temp_dir = TempDir::new().expect("Failed to create temp directory");
    let db_path = temp_dir.path().join("test.db");

    let conn = Connection::open(&db_path).expect("Failed to open database");
    conn.execute_batch("PRAGMA foreign_keys = ON;").expect("Failed to enable foreign keys");

    // Run migrations manually for tests
    conn.execute_batch(include_str!("../../migrations/001_initial_schema.sql"))
        .expect("Failed to run migrations");

    (conn, temp_dir)
}

/// Get the path to test fixtures
pub fn fixtures_path() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures")
}
