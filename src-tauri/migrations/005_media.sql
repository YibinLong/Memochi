-- Media storage table

CREATE TABLE IF NOT EXISTS media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL UNIQUE,
    hash TEXT NOT NULL,
    mime_type TEXT,
    size INTEGER NOT NULL,
    data BLOB,                                  -- Store small files inline (< 1MB)
    path TEXT,                                  -- For larger files, store path reference
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes for media
CREATE INDEX IF NOT EXISTS idx_media_hash ON media(hash);
CREATE INDEX IF NOT EXISTS idx_media_filename ON media(filename);

-- Media usage tracking (which notes reference which media)
CREATE TABLE IF NOT EXISTS media_refs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    media_id INTEGER NOT NULL,
    note_id INTEGER NOT NULL,
    FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE,
    FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
    UNIQUE(media_id, note_id)
);

CREATE INDEX IF NOT EXISTS idx_media_refs_media_id ON media_refs(media_id);
CREATE INDEX IF NOT EXISTS idx_media_refs_note_id ON media_refs(note_id);
