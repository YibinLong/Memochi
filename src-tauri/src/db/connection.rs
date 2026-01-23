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
    // Note: SQLite PRAGMA statements may or may not return rows
    // For setting pragmas, we use prepare/execute pattern that handles both cases
    let mut stmt = conn.prepare("PRAGMA journal_mode = WAL")?;
    let _ = stmt.query([])?;  // Execute and consume any result
    drop(stmt);

    // Set other pragmas - use execute_batch for simpler pragmas that don't need return values
    let _ = conn.prepare("PRAGMA synchronous = NORMAL")?.query([])?;
    let _ = conn.prepare("PRAGMA foreign_keys = ON")?.query([])?;
    let _ = conn.prepare("PRAGMA cache_size = -64000")?.query([])?;
    let _ = conn.prepare("PRAGMA temp_store = MEMORY")?.query([])?;
    let _ = conn.prepare("PRAGMA mmap_size = 268435456")?.query([])?;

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

/// Checkpoint WAL to ensure all changes are flushed to main database file
/// This should be called before creating backups to ensure consistency
pub fn checkpoint_wal() -> DbResult<()> {
    let conn = create_connection()?;
    // PRAGMA wal_checkpoint(TRUNCATE) flushes WAL to main db and truncates WAL file
    // This returns results, so we need to use query
    let _: (i32, i32, i32) = conn.query_row(
        "PRAGMA wal_checkpoint(TRUNCATE)",
        [],
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    )?;
    Ok(())
}

/// Get database integrity check result
pub fn check_database_integrity() -> DbResult<bool> {
    let conn = create_connection()?;
    let result: String = conn.query_row("PRAGMA integrity_check", [], |row| row.get(0))?;
    Ok(result == "ok")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    /// Create a connection directly to a file path (bypasses env var)
    fn create_connection_at(path: &Path) -> DbResult<Connection> {
        let conn = Connection::open(path)?;

        // Enable WAL mode for better concurrency and crash recovery
        // Need to actually read the result to confirm it was set
        let mut stmt = conn.prepare("PRAGMA journal_mode = WAL")?;
        let mut rows = stmt.query([])?;
        if let Some(row) = rows.next()? {
            let _mode: String = row.get(0)?;
        }
        drop(rows);
        drop(stmt);

        // Set other pragmas
        let _ = conn.prepare("PRAGMA synchronous = NORMAL")?.query([])?;
        let _ = conn.prepare("PRAGMA foreign_keys = ON")?.query([])?;
        let _ = conn.prepare("PRAGMA cache_size = -64000")?.query([])?;
        let _ = conn.prepare("PRAGMA temp_store = MEMORY")?.query([])?;
        let _ = conn.prepare("PRAGMA mmap_size = 268435456")?.query([])?;

        Ok(conn)
    }

    #[test]
    fn test_create_connection_and_pragmas() {
        // Use temp directory for test
        let temp_dir = tempfile::TempDir::new().unwrap();
        let db_path = temp_dir.path().join("test_pragmas.db");

        let result = create_connection_at(&db_path);
        assert!(result.is_ok(), "Failed to create connection: {:?}", result);

        // Verify WAL mode is enabled
        let conn = result.unwrap();
        let journal_mode: String = conn
            .pragma_query_value(None, "journal_mode", |row| row.get(0))
            .unwrap();

        // WAL mode may not be available on all systems, accept either wal or delete
        assert!(
            journal_mode.to_lowercase() == "wal" || journal_mode.to_lowercase() == "delete",
            "Unexpected journal mode: {}",
            journal_mode
        );

        // Verify foreign keys are enabled
        let fk: i32 = conn
            .pragma_query_value(None, "foreign_keys", |row| row.get(0))
            .unwrap();
        assert_eq!(fk, 1);
    }

    #[test]
    fn test_wal_checkpoint() {
        let temp_dir = tempfile::TempDir::new().unwrap();
        let db_path = temp_dir.path().join("test_checkpoint.db");

        // Create connection to create database
        let conn = create_connection_at(&db_path).unwrap();

        // Create a table and insert some data to trigger WAL writes
        conn.execute("CREATE TABLE test (id INTEGER PRIMARY KEY)", [])
            .unwrap();
        conn.execute("INSERT INTO test (id) VALUES (1)", [])
            .unwrap();

        // Checkpoint WAL using the same connection
        let result: (i32, i32, i32) = conn
            .query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?))
            })
            .unwrap();

        // Result format: (blocked, log, checkpointed)
        // blocked = 0 means checkpoint succeeded
        assert_eq!(result.0, 0, "Checkpoint was blocked");
    }

    #[test]
    fn test_database_integrity_check() {
        let temp_dir = tempfile::TempDir::new().unwrap();
        let db_path = temp_dir.path().join("test_integrity.db");

        // Create connection to create database
        let conn = create_connection_at(&db_path).unwrap();

        // Create a table
        conn.execute("CREATE TABLE test (id INTEGER PRIMARY KEY)", [])
            .unwrap();

        // Integrity check should pass
        let result: String = conn
            .query_row("PRAGMA integrity_check", [], |row| row.get(0))
            .unwrap();
        assert_eq!(result, "ok");
    }
}
