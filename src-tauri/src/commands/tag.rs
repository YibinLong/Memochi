// Tag command handlers

use serde::{Deserialize, Serialize};
use crate::db::{
    connection::create_connection,
    queries::tag as tag_queries,
};

/// Tag with count information
#[derive(Debug, Serialize, Deserialize)]
pub struct TagInfo {
    pub name: String,
    pub count: i64,
}

/// Request to add/remove tags from multiple notes
#[derive(Debug, Serialize, Deserialize)]
pub struct BulkTagRequest {
    pub note_ids: Vec<i64>,
    pub tags_to_add: Option<Vec<String>>,
    pub tags_to_remove: Option<Vec<String>>,
}

/// Get all unique tags with their usage counts
#[tauri::command]
pub fn get_all_tags() -> Result<Vec<TagInfo>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let tags = tag_queries::get_all_tags(&conn).map_err(|e| e.to_string())?;
    Ok(tags.into_iter().map(|(name, count)| TagInfo { name, count }).collect())
}

/// Rename a tag across all notes
#[tauri::command]
pub fn rename_tag(old_name: String, new_name: String) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    tag_queries::rename_tag(&conn, &old_name, &new_name).map_err(|e| e.to_string())
}

/// Delete a tag from all notes
#[tauri::command]
pub fn delete_tag(tag_name: String) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    tag_queries::delete_tag(&conn, &tag_name).map_err(|e| e.to_string())
}

/// Merge one tag into another (adds target tag, removes source tag)
#[tauri::command]
pub fn merge_tags(source_tag: String, target_tag: String) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    tag_queries::merge_tags(&conn, &source_tag, &target_tag).map_err(|e| e.to_string())
}

/// Add/remove tags from multiple notes in bulk
#[tauri::command]
pub fn bulk_update_tags(request: BulkTagRequest) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let tags_to_add = request.tags_to_add.unwrap_or_default();
    let tags_to_remove = request.tags_to_remove.unwrap_or_default();

    tag_queries::bulk_update_tags(&conn, &request.note_ids, &tags_to_add, &tags_to_remove)
        .map_err(|e| e.to_string())
}
