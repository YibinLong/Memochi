// Database connection management

use rusqlite::Connection;
use std::path::PathBuf;
use thiserror::Error;

#[derive(Error, Debug)]
pub enum DbError {
    #[error("Database error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Database not initialized")]
    NotInitialized,
}

pub type DbResult<T> = Result<T, DbError>;

/// Get the default database path
pub fn get_db_path() -> PathBuf {
    // Check environment variable first
    if let Ok(path) = std::env::var("MEMOCHI_DB_PATH") {
        return PathBuf::from(path);
    }

    // Use platform-specific data directory
    let data_dir = dirs::data_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("memochi");

    std::fs::create_dir_all(&data_dir).ok();
    data_dir.join("memochi.db")
}

/// Get the database path with Result type (for error handling)
pub fn get_database_path() -> DbResult<PathBuf> {
    Ok(get_db_path())
}

/// Create a new database connection
pub fn create_connection() -> DbResult<Connection> {
    let path = get_db_path();
    let conn = Connection::open(&path)?;

    // Enable WAL mode for better concurrency and crash recovery
    // Note: journal_mode returns a result, so we use pragma_update
    conn.pragma_update(None, "journal_mode", "WAL")?;

    // Set other pragmas that don't return results
    conn.execute_batch(
        "PRAGMA synchronous = NORMAL;
         PRAGMA foreign_keys = ON;
         PRAGMA cache_size = -64000;
         PRAGMA temp_store = MEMORY;
         PRAGMA mmap_size = 268435456;",
    )?;

    Ok(conn)
}

/// Create an in-memory database (for testing)
#[cfg(test)]
pub fn create_memory_connection() -> DbResult<Connection> {
    let conn = Connection::open_in_memory()?;
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA cache_size = -64000;
         PRAGMA temp_store = MEMORY;",
    )?;
    Ok(conn)
}

/// Alias for create_memory_connection (for testing)
#[cfg(test)]
pub fn create_test_connection() -> DbResult<Connection> {
    create_memory_connection()
}
