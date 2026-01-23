// Note type command handlers

use serde::{Deserialize, Serialize};
use crate::db::{
    connection::create_connection,
    models::{CardTemplate, FieldDefinition, NoteType},
    queries,
};

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateNoteTypeRequest {
    pub name: String,
    pub fields: Vec<FieldDefinition>,
    pub templates: Vec<CardTemplate>,
    pub css: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateNoteTypeRequest {
    pub id: i64,
    pub name: String,
    pub fields: Vec<FieldDefinition>,
    pub templates: Vec<CardTemplate>,
    pub css: Option<String>,
}

#[tauri::command]
pub fn get_note_types() -> Result<Vec<NoteType>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_all_note_types(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_note_type(id: i64) -> Result<Option<NoteType>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::get_note_type_by_id(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_note_type(request: CreateNoteTypeRequest) -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let css = request.css.unwrap_or_default();
    queries::insert_note_type(&conn, &request.name, &request.fields, &request.templates, &css)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_note_type(request: UpdateNoteTypeRequest) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let css = request.css.unwrap_or_default();
    queries::update_note_type(&conn, request.id, &request.name, &request.fields, &request.templates, &css)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_note_type(id: i64) -> Result<(), String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::delete_note_type(&conn, id).map_err(|e| e.to_string())
}
