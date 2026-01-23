// Database migrations

use rusqlite::Connection;
use super::connection::DbResult;

/// Run all database migrations
pub fn run_migrations(conn: &Connection) -> DbResult<()> {
    // Create migrations table if it doesn't exist
    conn.execute(
        "CREATE TABLE IF NOT EXISTS _migrations (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        )",
        [],
    )?;

    // Run each migration
    let migrations = get_migrations();
    for (name, sql) in migrations {
        if !migration_applied(conn, name)? {
            conn.execute_batch(sql)?;
            mark_migration_applied(conn, name)?;
        }
    }

    Ok(())
}

fn migration_applied(conn: &Connection, name: &str) -> DbResult<bool> {
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM _migrations WHERE name = ?",
        [name],
        |row| row.get(0),
    )?;
    Ok(count > 0)
}

fn mark_migration_applied(conn: &Connection, name: &str) -> DbResult<()> {
    conn.execute("INSERT INTO _migrations (name) VALUES (?)", [name])?;
    Ok(())
}

fn get_migrations() -> Vec<(&'static str, &'static str)> {
    vec![
        ("001_initial_schema", include_str!("../../migrations/001_initial_schema.sql")),
        ("002_note_types", include_str!("../../migrations/002_note_types.sql")),
        ("003_notes_cards", include_str!("../../migrations/003_notes_cards.sql")),
        ("004_fts5", include_str!("../../migrations/004_fts5.sql")),
        ("005_media", include_str!("../../migrations/005_media.sql")),
        ("006_review_log", include_str!("../../migrations/006_review_log.sql")),
        ("007_review_log_undo", include_str!("../../migrations/007_review_log_undo.sql")),
        ("008_study_milestones", include_str!("../../migrations/008_study_milestones.sql")),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_migrations_run_once() {
        // Verify migrations can be applied successfully
        let conn = rusqlite::Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();

        // First run
        run_migrations(&conn).unwrap();

        // Second run should be idempotent
        run_migrations(&conn).unwrap();

        // Verify tables exist
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM _migrations", [], |row| row.get(0))
            .unwrap();
        assert_eq!(count, 8); // Should have 8 migrations applied
    }
}
