// Database backup and restore functionality
// Story 12.2: Data Safety

use chrono::Utc;
use std::fs;
use std::path::{Path, PathBuf};

use super::connection::{checkpoint_wal, get_db_path};

/// Maximum number of automatic backups to keep
const MAX_BACKUPS: usize = 5;

/// Backup result containing path and metadata
#[derive(Debug)]
pub struct BackupInfo {
    pub path: PathBuf,
    pub size_bytes: u64,
    pub timestamp: String,
    pub backup_type: BackupType,
}

/// Type of backup for categorization
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum BackupType {
    /// Manual backup created by user
    Manual,
    /// Automatic backup before destructive operation
    AutoBeforeImport,
    AutoBeforeBulkDelete,
    AutoBeforeRestore,
    /// Pre-restore backup
    PreRestore,
}

impl BackupType {
    pub fn prefix(&self) -> &'static str {
        match self {
            BackupType::Manual => "manual",
            BackupType::AutoBeforeImport => "auto_import",
            BackupType::AutoBeforeBulkDelete => "auto_delete",
            BackupType::AutoBeforeRestore => "auto_restore",
            BackupType::PreRestore => "pre_restore",
        }
    }
}

/// Get the backup directory path
pub fn get_backup_dir() -> Result<PathBuf, String> {
    let db_path = get_db_path();
    let backup_dir = db_path
        .parent()
        .ok_or("Invalid database path")?
        .join("backups");

    fs::create_dir_all(&backup_dir)
        .map_err(|e| format!("Failed to create backup directory: {}", e))?;

    Ok(backup_dir)
}

/// Create a backup of the database
pub fn create_backup(backup_type: BackupType) -> Result<BackupInfo, String> {
    let db_path = get_db_path();

    if !db_path.exists() {
        return Err("Database file does not exist".to_string());
    }

    // Checkpoint WAL to ensure all changes are in the main database file
    // This provides a consistent backup without needing to copy WAL files
    if let Err(e) = checkpoint_wal() {
        eprintln!("[BACKUP] Warning: WAL checkpoint failed: {}. Backup may be inconsistent.", e);
        // Continue anyway - we'll copy WAL files as fallback
    }

    let backup_dir = get_backup_dir()?;

    // Generate backup filename with timestamp
    let timestamp = Utc::now().format("%Y%m%d_%H%M%S").to_string();
    let backup_filename = format!("memochi_{}_{}.db", backup_type.prefix(), timestamp);
    let backup_path = backup_dir.join(&backup_filename);

    // Copy database file
    fs::copy(&db_path, &backup_path)
        .map_err(|e| format!("Failed to copy database: {}", e))?;

    // Also copy WAL and SHM files if they exist (ensures consistent backup)
    let wal_path = db_path.with_extension("db-wal");
    let shm_path = db_path.with_extension("db-shm");

    if wal_path.exists() {
        let backup_wal = backup_path.with_extension("db-wal");
        let _ = fs::copy(&wal_path, &backup_wal);
    }

    if shm_path.exists() {
        let backup_shm = backup_path.with_extension("db-shm");
        let _ = fs::copy(&shm_path, &backup_shm);
    }

    // Get backup file size
    let metadata = fs::metadata(&backup_path)
        .map_err(|e| format!("Failed to get backup metadata: {}", e))?;

    // Rotate old backups of the same type
    rotate_backups(&backup_dir, backup_type)?;

    Ok(BackupInfo {
        path: backup_path,
        size_bytes: metadata.len(),
        timestamp,
        backup_type,
    })
}

/// Create an automatic backup before a destructive operation
pub fn auto_backup_before_destructive_op(backup_type: BackupType) -> Result<BackupInfo, String> {
    create_backup(backup_type)
}

/// Rotate backups to keep only the latest MAX_BACKUPS
fn rotate_backups(backup_dir: &Path, backup_type: BackupType) -> Result<(), String> {
    let prefix = format!("memochi_{}_", backup_type.prefix());

    // Collect all backups of this type
    let mut backups: Vec<PathBuf> = fs::read_dir(backup_dir)
        .map_err(|e| format!("Failed to read backup directory: {}", e))?
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .and_then(|n| n.to_str())
                .map(|name| name.starts_with(&prefix) && name.ends_with(".db"))
                .unwrap_or(false)
        })
        .collect();

    // Sort by name (which includes timestamp, so newest last)
    backups.sort();

    // Remove old backups if we have more than MAX_BACKUPS
    while backups.len() > MAX_BACKUPS {
        if let Some(old_backup) = backups.first() {
            // Remove the main backup file
            let _ = fs::remove_file(old_backup);

            // Also remove WAL and SHM files if they exist
            let wal_path = old_backup.with_extension("db-wal");
            let shm_path = old_backup.with_extension("db-shm");
            let _ = fs::remove_file(&wal_path);
            let _ = fs::remove_file(&shm_path);

            backups.remove(0);
        }
    }

    Ok(())
}

/// List all backups in the backup directory
pub fn list_all_backups() -> Result<Vec<BackupInfo>, String> {
    let backup_dir = get_backup_dir()?;

    if !backup_dir.exists() {
        return Ok(Vec::new());
    }

    let mut backups = Vec::new();

    for entry in fs::read_dir(&backup_dir)
        .map_err(|e| format!("Failed to read backup directory: {}", e))?
    {
        let entry = entry.map_err(|e| format!("Failed to read directory entry: {}", e))?;
        let path = entry.path();

        if path.extension().map(|e| e == "db").unwrap_or(false) {
            let filename = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("unknown");

            // Parse backup type and timestamp from filename
            let (backup_type, timestamp) = parse_backup_filename(filename);

            let metadata = fs::metadata(&path)
                .map_err(|e| format!("Failed to get file metadata: {}", e))?;

            backups.push(BackupInfo {
                path,
                size_bytes: metadata.len(),
                timestamp,
                backup_type,
            });
        }
    }

    // Sort by timestamp descending (newest first)
    backups.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));

    Ok(backups)
}

/// Parse backup filename to extract type and timestamp
fn parse_backup_filename(filename: &str) -> (BackupType, String) {
    let without_ext = filename.strip_suffix(".db").unwrap_or(filename);

    if let Some(rest) = without_ext.strip_prefix("memochi_manual_") {
        return (BackupType::Manual, rest.to_string());
    }
    if let Some(rest) = without_ext.strip_prefix("memochi_auto_import_") {
        return (BackupType::AutoBeforeImport, rest.to_string());
    }
    if let Some(rest) = without_ext.strip_prefix("memochi_auto_delete_") {
        return (BackupType::AutoBeforeBulkDelete, rest.to_string());
    }
    if let Some(rest) = without_ext.strip_prefix("memochi_auto_restore_") {
        return (BackupType::AutoBeforeRestore, rest.to_string());
    }
    if let Some(rest) = without_ext.strip_prefix("pre_restore_") {
        return (BackupType::PreRestore, rest.to_string());
    }
    if let Some(rest) = without_ext.strip_prefix("memochi_backup_") {
        // Legacy backup format
        return (BackupType::Manual, rest.to_string());
    }

    (BackupType::Manual, "unknown".to_string())
}

/// Restore from a backup file
pub fn restore_from_backup(backup_path: &Path) -> Result<(), String> {
    let db_path = get_db_path();

    if !backup_path.exists() {
        return Err("Backup file not found".to_string());
    }

    // Create a backup of current database before restoring
    create_backup(BackupType::PreRestore)?;

    // Copy backup to database location
    fs::copy(backup_path, &db_path)
        .map_err(|e| format!("Failed to restore backup: {}", e))?;

    // Also restore WAL and SHM files if they exist
    let backup_wal = backup_path.with_extension("db-wal");
    let backup_shm = backup_path.with_extension("db-shm");
    let db_wal = db_path.with_extension("db-wal");
    let db_shm = db_path.with_extension("db-shm");

    if backup_wal.exists() {
        let _ = fs::copy(&backup_wal, &db_wal);
    } else {
        // Remove existing WAL/SHM if backup doesn't have them
        let _ = fs::remove_file(&db_wal);
        let _ = fs::remove_file(&db_shm);
    }

    if backup_shm.exists() {
        let _ = fs::copy(&backup_shm, &db_shm);
    }

    Ok(())
}

/// Delete a specific backup
pub fn delete_backup(backup_path: &Path) -> Result<(), String> {
    if !backup_path.exists() {
        return Err("Backup file not found".to_string());
    }

    // Remove the main backup file
    fs::remove_file(backup_path)
        .map_err(|e| format!("Failed to delete backup: {}", e))?;

    // Also remove WAL and SHM files if they exist
    let wal_path = backup_path.with_extension("db-wal");
    let shm_path = backup_path.with_extension("db-shm");
    let _ = fs::remove_file(&wal_path);
    let _ = fs::remove_file(&shm_path);

    Ok(())
}

/// Get the total size of all backups
pub fn get_total_backup_size() -> Result<u64, String> {
    let backups = list_all_backups()?;
    Ok(backups.iter().map(|b| b.size_bytes).sum())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;
    use tempfile::TempDir;

    fn setup_test_env() -> TempDir {
        let temp_dir = TempDir::new().unwrap();
        let db_path = temp_dir.path().join("test.db");

        // Create a dummy database file
        fs::write(&db_path, b"test database content").unwrap();

        // Set environment variable for test database path
        env::set_var("MEMOCHI_DB_PATH", db_path.to_string_lossy().to_string());

        temp_dir
    }

    #[test]
    fn test_create_backup() {
        let _temp_dir = setup_test_env();

        let result = create_backup(BackupType::Manual);
        assert!(result.is_ok());

        let backup_info = result.unwrap();
        assert!(backup_info.path.exists());
        assert!(backup_info.size_bytes > 0);
        assert!(!backup_info.timestamp.is_empty());
    }

    #[test]
    fn test_backup_rotation() {
        let _temp_dir = setup_test_env();

        // Create more than MAX_BACKUPS
        for _ in 0..MAX_BACKUPS + 3 {
            let _ = create_backup(BackupType::Manual);
            std::thread::sleep(std::time::Duration::from_millis(10));
        }

        // Check that we have at most MAX_BACKUPS
        let backups = list_all_backups().unwrap();
        let manual_backups: Vec<_> = backups
            .iter()
            .filter(|b| b.backup_type == BackupType::Manual)
            .collect();

        assert!(manual_backups.len() <= MAX_BACKUPS);
    }

    #[test]
    fn test_list_backups() {
        let _temp_dir = setup_test_env();

        // Create some backups
        let _ = create_backup(BackupType::Manual);
        let _ = create_backup(BackupType::AutoBeforeImport);

        let backups = list_all_backups().unwrap();
        assert!(backups.len() >= 2);
    }

    #[test]
    fn test_restore_backup() {
        let _temp_dir = setup_test_env();

        // Create a backup
        let backup_info = create_backup(BackupType::Manual).unwrap();

        // Modify the database
        let db_path = get_db_path();
        fs::write(&db_path, b"modified content").unwrap();

        // Restore from backup
        let result = restore_from_backup(&backup_info.path);
        assert!(result.is_ok());

        // Verify database content is restored
        let content = fs::read(&db_path).unwrap();
        assert_eq!(content, b"test database content");
    }

    #[test]
    fn test_delete_backup() {
        let _temp_dir = setup_test_env();

        // Create a backup
        let backup_info = create_backup(BackupType::Manual).unwrap();
        assert!(backup_info.path.exists());

        // Delete it
        let result = delete_backup(&backup_info.path);
        assert!(result.is_ok());
        assert!(!backup_info.path.exists());
    }

    #[test]
    fn test_parse_backup_filename() {
        let (backup_type, timestamp) = parse_backup_filename("memochi_manual_20240101_120000.db");
        assert_eq!(backup_type, BackupType::Manual);
        assert_eq!(timestamp, "20240101_120000");

        let (backup_type, timestamp) = parse_backup_filename("memochi_auto_import_20240101_120000.db");
        assert_eq!(backup_type, BackupType::AutoBeforeImport);
        assert_eq!(timestamp, "20240101_120000");

        let (backup_type, timestamp) = parse_backup_filename("memochi_backup_20240101_120000.db");
        assert_eq!(backup_type, BackupType::Manual);
        assert_eq!(timestamp, "20240101_120000");
    }
}
