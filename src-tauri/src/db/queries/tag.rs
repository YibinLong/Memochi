// Tag-specific database queries

use rusqlite::{params, Connection};
use std::collections::HashSet;

use crate::db::connection::DbResult;

/// Get all unique tags with their usage counts
pub fn get_all_tags(conn: &Connection) -> DbResult<Vec<(String, i64)>> {
    // Extract all tags from the notes table and count them
    let mut stmt = conn.prepare("SELECT tags FROM notes WHERE tags != '[]'")?;

    let mut tag_counts: std::collections::HashMap<String, i64> = std::collections::HashMap::new();

    let rows = stmt.query_map([], |row| {
        let tags_json: String = row.get(0)?;
        Ok(tags_json)
    })?;

    for row in rows {
        let tags_json = row?;
        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
        for tag in tags {
            *tag_counts.entry(tag).or_insert(0) += 1;
        }
    }

    let mut result: Vec<(String, i64)> = tag_counts.into_iter().collect();
    result.sort_by(|a, b| a.0.cmp(&b.0));

    Ok(result)
}

/// Rename a tag across all notes
/// Returns the number of notes updated
pub fn rename_tag(conn: &Connection, old_name: &str, new_name: &str) -> DbResult<i64> {
    // Get all notes that have this tag
    let mut stmt = conn.prepare(
        "SELECT id, tags FROM notes WHERE tags LIKE ?"
    )?;

    let pattern = format!("%\"{}\"%%", old_name);
    let notes: Vec<(i64, String)> = stmt
        .query_map([&pattern], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .filter_map(|r| r.ok())
        .collect();

    let mut updated_count = 0i64;

    for (note_id, tags_json) in notes {
        let mut tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();

        // Replace old tag with new tag
        let mut modified = false;
        for tag in &mut tags {
            if tag == old_name {
                *tag = new_name.to_string();
                modified = true;
            }
        }

        if modified {
            // Remove duplicates if new_name already exists
            let unique_tags: Vec<String> = {
                let mut seen = HashSet::new();
                tags.into_iter().filter(|t| seen.insert(t.clone())).collect()
            };

            let new_tags_json = serde_json::to_string(&unique_tags)
                .unwrap_or_else(|_| "[]".to_string());

            conn.execute(
                "UPDATE notes SET tags = ?, modified_at = datetime('now') WHERE id = ?",
                params![new_tags_json, note_id],
            )?;
            updated_count += 1;
        }
    }

    Ok(updated_count)
}

/// Delete a tag from all notes
/// Returns the number of notes updated
pub fn delete_tag(conn: &Connection, tag_name: &str) -> DbResult<i64> {
    // Get all notes that have this tag
    let mut stmt = conn.prepare(
        "SELECT id, tags FROM notes WHERE tags LIKE ?"
    )?;

    let pattern = format!("%\"{}\"%%", tag_name);
    let notes: Vec<(i64, String)> = stmt
        .query_map([&pattern], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .filter_map(|r| r.ok())
        .collect();

    let mut updated_count = 0i64;

    for (note_id, tags_json) in notes {
        let mut tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();

        let original_len = tags.len();
        tags.retain(|t| t != tag_name);

        if tags.len() != original_len {
            let new_tags_json = serde_json::to_string(&tags)
                .unwrap_or_else(|_| "[]".to_string());

            conn.execute(
                "UPDATE notes SET tags = ?, modified_at = datetime('now') WHERE id = ?",
                params![new_tags_json, note_id],
            )?;
            updated_count += 1;
        }
    }

    Ok(updated_count)
}

/// Merge source tag into target tag across all notes
/// Returns the number of notes updated
pub fn merge_tags(conn: &Connection, source_tag: &str, target_tag: &str) -> DbResult<i64> {
    // Get all notes that have the source tag
    let mut stmt = conn.prepare(
        "SELECT id, tags FROM notes WHERE tags LIKE ?"
    )?;

    let pattern = format!("%\"{}\"%%", source_tag);
    let notes: Vec<(i64, String)> = stmt
        .query_map([&pattern], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .filter_map(|r| r.ok())
        .collect();

    let mut updated_count = 0i64;

    for (note_id, tags_json) in notes {
        let mut tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();

        // Check if note has source tag
        let has_source = tags.contains(&source_tag.to_string());
        if !has_source {
            continue;
        }

        // Add target tag if not already present
        if !tags.contains(&target_tag.to_string()) {
            tags.push(target_tag.to_string());
        }

        // Remove source tag
        tags.retain(|t| t != source_tag);

        let new_tags_json = serde_json::to_string(&tags)
            .unwrap_or_else(|_| "[]".to_string());

        conn.execute(
            "UPDATE notes SET tags = ?, modified_at = datetime('now') WHERE id = ?",
            params![new_tags_json, note_id],
        )?;
        updated_count += 1;
    }

    Ok(updated_count)
}

/// Add/remove tags from multiple notes in bulk
/// Returns the number of notes updated
pub fn bulk_update_tags(
    conn: &Connection,
    note_ids: &[i64],
    tags_to_add: &[String],
    tags_to_remove: &[String],
) -> DbResult<i64> {
    if note_ids.is_empty() {
        return Ok(0);
    }

    let mut updated_count = 0i64;

    for &note_id in note_ids {
        // Get current tags
        let tags_json: String = conn.query_row(
            "SELECT tags FROM notes WHERE id = ?",
            [note_id],
            |row| row.get(0),
        )?;

        let mut tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
        let original_tags = tags.clone();

        // Remove tags
        for tag_to_remove in tags_to_remove {
            tags.retain(|t| t != tag_to_remove);
        }

        // Add tags (avoid duplicates)
        for tag_to_add in tags_to_add {
            if !tags.contains(tag_to_add) {
                tags.push(tag_to_add.clone());
            }
        }

        // Only update if tags changed
        if tags != original_tags {
            let new_tags_json = serde_json::to_string(&tags)
                .unwrap_or_else(|_| "[]".to_string());

            conn.execute(
                "UPDATE notes SET tags = ?, modified_at = datetime('now') WHERE id = ?",
                params![new_tags_json, note_id],
            )?;
            updated_count += 1;
        }
    }

    Ok(updated_count)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;
    use rusqlite::Connection;

    fn setup_test_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        conn
    }

    fn insert_test_note(conn: &Connection, tags: &[&str]) -> i64 {
        let tags_json = serde_json::to_string(&tags).unwrap();

        // First ensure we have a note type
        conn.execute(
            "INSERT OR IGNORE INTO note_types (id, name, fields, templates, css) VALUES (1, 'Basic', '[]', '[]', '')",
            [],
        ).unwrap();

        conn.execute(
            "INSERT INTO notes (note_type_id, fields, tags) VALUES (1, '[]', ?)",
            [&tags_json],
        ).unwrap();
        conn.last_insert_rowid()
    }

    #[test]
    fn test_get_all_tags() {
        let conn = setup_test_db();

        insert_test_note(&conn, &["vocabulary", "japanese"]);
        insert_test_note(&conn, &["vocabulary", "grammar"]);
        insert_test_note(&conn, &["reading"]);

        let tags = get_all_tags(&conn).unwrap();

        assert_eq!(tags.len(), 4);

        // Find vocabulary count
        let vocab_count = tags.iter().find(|(name, _)| name == "vocabulary").map(|(_, c)| *c);
        assert_eq!(vocab_count, Some(2));

        let japanese_count = tags.iter().find(|(name, _)| name == "japanese").map(|(_, c)| *c);
        assert_eq!(japanese_count, Some(1));
    }

    #[test]
    fn test_rename_tag() {
        let conn = setup_test_db();

        let note_id = insert_test_note(&conn, &["old_tag", "other"]);

        let updated = rename_tag(&conn, "old_tag", "new_tag").unwrap();
        assert_eq!(updated, 1);

        // Check the note's tags
        let tags_json: String = conn.query_row(
            "SELECT tags FROM notes WHERE id = ?",
            [note_id],
            |row| row.get(0),
        ).unwrap();
        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap();

        assert!(tags.contains(&"new_tag".to_string()));
        assert!(!tags.contains(&"old_tag".to_string()));
        assert!(tags.contains(&"other".to_string()));
    }

    #[test]
    fn test_delete_tag() {
        let conn = setup_test_db();

        let note_id = insert_test_note(&conn, &["to_delete", "keep"]);

        let updated = delete_tag(&conn, "to_delete").unwrap();
        assert_eq!(updated, 1);

        let tags_json: String = conn.query_row(
            "SELECT tags FROM notes WHERE id = ?",
            [note_id],
            |row| row.get(0),
        ).unwrap();
        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap();

        assert!(!tags.contains(&"to_delete".to_string()));
        assert!(tags.contains(&"keep".to_string()));
    }

    #[test]
    fn test_merge_tags() {
        let conn = setup_test_db();

        let note_id = insert_test_note(&conn, &["source_tag", "other"]);

        let updated = merge_tags(&conn, "source_tag", "target_tag").unwrap();
        assert_eq!(updated, 1);

        let tags_json: String = conn.query_row(
            "SELECT tags FROM notes WHERE id = ?",
            [note_id],
            |row| row.get(0),
        ).unwrap();
        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap();

        assert!(tags.contains(&"target_tag".to_string()));
        assert!(!tags.contains(&"source_tag".to_string()));
        assert!(tags.contains(&"other".to_string()));
    }

    #[test]
    fn test_bulk_update_tags() {
        let conn = setup_test_db();

        let note1 = insert_test_note(&conn, &["tag1"]);
        let note2 = insert_test_note(&conn, &["tag1", "tag2"]);

        let updated = bulk_update_tags(
            &conn,
            &[note1, note2],
            &["new_tag".to_string()],
            &["tag1".to_string()],
        ).unwrap();

        assert_eq!(updated, 2);

        // Check note1
        let tags1: Vec<String> = {
            let json: String = conn.query_row(
                "SELECT tags FROM notes WHERE id = ?",
                [note1],
                |row| row.get(0),
            ).unwrap();
            serde_json::from_str(&json).unwrap()
        };
        assert!(tags1.contains(&"new_tag".to_string()));
        assert!(!tags1.contains(&"tag1".to_string()));

        // Check note2
        let tags2: Vec<String> = {
            let json: String = conn.query_row(
                "SELECT tags FROM notes WHERE id = ?",
                [note2],
                |row| row.get(0),
            ).unwrap();
            serde_json::from_str(&json).unwrap()
        };
        assert!(tags2.contains(&"new_tag".to_string()));
        assert!(tags2.contains(&"tag2".to_string()));
        assert!(!tags2.contains(&"tag1".to_string()));
    }
}
