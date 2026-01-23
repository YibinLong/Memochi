// APKG file exporter

use std::io::Write;
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::ZipWriter;

use super::parser::{ApkgError, ApkgResult};

/// Export data to an APKG file
pub fn export_apkg<P: AsRef<Path>>(
    path: P,
    deck_name: &str,
    cards: &[(String, String)], // (front, back)
) -> ApkgResult<()> {
    let file = std::fs::File::create(path)?;
    let mut zip = ZipWriter::new(file);

    let options = SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated);

    // Create a minimal collection database
    // For now, we'll create a placeholder - full implementation later
    zip.start_file("collection.anki2", options)?;
    zip.write_all(b"")?;

    // Write media mapping (empty for now)
    zip.start_file("media", options)?;
    zip.write_all(b"{}")?;

    zip.finish()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn test_export_creates_file() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("test.apkg");

        let cards = vec![
            ("Front 1".to_string(), "Back 1".to_string()),
            ("Front 2".to_string(), "Back 2".to_string()),
        ];

        let result = export_apkg(&path, "Test Deck", &cards);
        assert!(result.is_ok());
        assert!(path.exists());
    }
}
