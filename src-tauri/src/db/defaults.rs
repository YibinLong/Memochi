// Default note types for Memochi

use rusqlite::Connection;
use super::connection::DbResult;

/// Default CSS for note types
pub const DEFAULT_CSS: &str = r#".card {
    font-family: arial;
    font-size: 20px;
    text-align: center;
    color: black;
    background-color: white;
}

.cloze {
    font-weight: bold;
    color: blue;
}

.nightMode .card {
    color: white;
    background-color: #2f2f2f;
}

.nightMode .cloze {
    color: lightblue;
}"#;

/// Create default note types if they don't exist
pub fn create_default_note_types(conn: &Connection) -> DbResult<()> {
    // Basic note type
    conn.execute(
        r#"INSERT OR IGNORE INTO note_types (name, fields, templates, css) VALUES (
            'Basic',
            '[{"name":"Front","ord":0},{"name":"Back","ord":1}]',
            '[{"name":"Card 1","qfmt":"{{Front}}","afmt":"{{FrontSide}}<hr id=answer>{{Back}}","ord":0}]',
            ?
        )"#,
        [DEFAULT_CSS],
    )?;

    // Basic (and reversed card) note type
    conn.execute(
        r#"INSERT OR IGNORE INTO note_types (name, fields, templates, css) VALUES (
            'Basic (and reversed card)',
            '[{"name":"Front","ord":0},{"name":"Back","ord":1}]',
            '[{"name":"Card 1","qfmt":"{{Front}}","afmt":"{{FrontSide}}<hr id=answer>{{Back}}","ord":0},{"name":"Card 2","qfmt":"{{Back}}","afmt":"{{FrontSide}}<hr id=answer>{{Front}}","ord":1}]',
            ?
        )"#,
        [DEFAULT_CSS],
    )?;

    // Cloze note type
    conn.execute(
        r#"INSERT OR IGNORE INTO note_types (name, fields, templates, css) VALUES (
            'Cloze',
            '[{"name":"Text","ord":0},{"name":"Extra","ord":1}]',
            '[{"name":"Cloze","qfmt":"{{cloze:Text}}","afmt":"{{cloze:Text}}<br>{{Extra}}","ord":0}]',
            ?
        )"#,
        [DEFAULT_CSS],
    )?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::connection::create_memory_connection;
    use crate::db::migrations::run_migrations;

    #[test]
    fn test_create_default_note_types() {
        let conn = create_memory_connection().unwrap();
        run_migrations(&conn).unwrap();
        create_default_note_types(&conn).unwrap();

        // Verify note types were created
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM note_types", [], |row| row.get(0))
            .unwrap();

        // Should have at least Basic, Basic (and reversed), and Cloze
        // Plus the one created during migration
        assert!(count >= 3);
    }
}
