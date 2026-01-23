// Media file handling for APKG

use std::path::{Path, PathBuf};
use thiserror::Error;

#[derive(Error, Debug)]
pub enum MediaError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Invalid media path")]
    InvalidPath,
}

pub type MediaResult<T> = Result<T, MediaError>;

/// Get the media directory path
pub fn get_media_dir() -> PathBuf {
    let data_dir = std::env::var("MEMOCHI_DB_PATH")
        .map(|p| PathBuf::from(p).parent().unwrap_or(Path::new(".")).to_path_buf())
        .unwrap_or_else(|_| {
            dirs::data_dir()
                .unwrap_or_else(|| PathBuf::from("."))
                .join("memochi")
        });

    data_dir.join("media")
}

/// Save a media file and return its stored path
pub fn save_media(filename: &str, data: &[u8]) -> MediaResult<PathBuf> {
    let media_dir = get_media_dir();
    std::fs::create_dir_all(&media_dir)?;

    let path = media_dir.join(filename);
    std::fs::write(&path, data)?;

    Ok(path)
}

/// Get a media file by filename
pub fn get_media(filename: &str) -> MediaResult<Vec<u8>> {
    let path = get_media_dir().join(filename);
    Ok(std::fs::read(path)?)
}

/// Delete a media file
pub fn delete_media(filename: &str) -> MediaResult<()> {
    let path = get_media_dir().join(filename);
    if path.exists() {
        std::fs::remove_file(path)?;
    }
    Ok(())
}

// Platform-specific data directory helper
mod dirs {
    use std::path::PathBuf;

    pub fn data_dir() -> Option<PathBuf> {
        #[cfg(target_os = "macos")]
        {
            std::env::var("HOME")
                .ok()
                .map(|h| PathBuf::from(h).join("Library/Application Support"))
        }

        #[cfg(target_os = "windows")]
        {
            std::env::var("APPDATA").ok().map(PathBuf::from)
        }

        #[cfg(target_os = "linux")]
        {
            std::env::var("XDG_DATA_HOME")
                .ok()
                .map(PathBuf::from)
                .or_else(|| std::env::var("HOME").ok().map(|h| PathBuf::from(h).join(".local/share")))
        }

        #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
        {
            None
        }
    }
}
