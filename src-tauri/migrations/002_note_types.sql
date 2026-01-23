-- Note types table for defining card templates (Anki-compatible)

CREATE TABLE IF NOT EXISTS note_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    fields TEXT NOT NULL DEFAULT '[]',     -- JSON: [{"name":"Front","ord":0},{"name":"Back","ord":1}]
    templates TEXT NOT NULL DEFAULT '[]',  -- JSON: [{"name":"Card 1","qfmt":"{{Front}}","afmt":"{{Back}}","ord":0}]
    css TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    modified_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Index for quick lookup by name
CREATE INDEX IF NOT EXISTS idx_note_types_name ON note_types(name);
