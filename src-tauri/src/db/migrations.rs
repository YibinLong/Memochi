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
        ("001_initial_schema", include_str!("../../../migrations/001_initial_schema.sql")),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::connection::create_memory_connection;

    #[test]
    fn test_migrations_run_once() {
        // This test will be implemented once migrations are created
    }
}
