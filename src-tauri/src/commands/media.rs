// Media command handlers

use serde::{Deserialize, Serialize};
use std::io::Read;
use crate::db::{connection::create_connection, models::Media, queries};

#[derive(Debug, Serialize, Deserialize)]
pub struct StoreMediaRequest {
    pub filename: String,
    pub data: Vec<u8>,
    pub mime_type: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct StoreMediaFromPathRequest {
    pub path: String,
    pub filename: Option<String>,
}

#[tauri::command]
pub fn get_media(filename: String) -> Result<Option<Media>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_media_by_filename(&conn, &filename).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_media_data(id: i64) -> Result<Option<Vec<u8>>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_media_data(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn store_media(request: StoreMediaRequest) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    // Calculate hash
    let hash = calculate_hash(&request.data);
    let size = request.data.len() as i64;

    // Check if media with same hash already exists
    if let Some(existing) = queries::get_media_by_hash(&conn, &hash).map_err(|e| e.to_string())? {
        return Ok(existing.id);
    }

    // Decide whether to store inline or as file
    // Store inline if < 1MB, otherwise store path
    let (data, path) = if size < 1_000_000 {
        (Some(request.data.as_slice()), None)
    } else {
        // For large files, we'd save to disk and store path
        // For now, store inline anyway (simplified implementation)
        (Some(request.data.as_slice()), None)
    };

    queries::store_media(
        &conn,
        &request.filename,
        &hash,
        request.mime_type.as_deref(),
        size,
        data,
        path,
    )
    .map_err(|e| e.to_string())
}

#[derive(Debug, Serialize, Deserialize)]
pub struct StoreMediaFromPathResponse {
    pub id: i64,
    pub filename: String,
}

#[tauri::command]
pub fn store_media_from_path(request: StoreMediaFromPathRequest) -> Result<StoreMediaFromPathResponse, String> {
    let path = std::path::Path::new(&request.path);

    // Read file
    let mut file = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let mut data = Vec::new();
    file.read_to_end(&mut data).map_err(|e| e.to_string())?;

    // Get filename
    let filename = request.filename.unwrap_or_else(|| {
        path.file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("unknown")
            .to_string()
    });

    // Guess MIME type from extension
    let mime_type = guess_mime_type(&filename);

    let id = store_media(StoreMediaRequest {
        filename: filename.clone(),
        data,
        mime_type,
    })?;

    Ok(StoreMediaFromPathResponse { id, filename })
}

#[tauri::command]
pub fn delete_media(id: i64) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::delete_media(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cleanup_unused_media() -> Result<i32, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::delete_unused_media(&conn).map_err(|e| e.to_string())
}

/// Calculate a simple hash of the data
fn calculate_hash(data: &[u8]) -> String {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};

    let mut hasher = DefaultHasher::new();
    data.hash(&mut hasher);
    format!("{:016x}", hasher.finish())
}

/// Guess MIME type from file extension
fn guess_mime_type(filename: &str) -> Option<String> {
    let ext = filename.rsplit('.').next()?.to_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "pdf" => "application/pdf",
        _ => return None,
    };
    Some(mime.to_string())
}
