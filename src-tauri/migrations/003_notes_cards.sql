-- Notes and updated cards schema (Anki-compatible Note/Card separation)

-- Notes table - contains the actual content
CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_type_id INTEGER NOT NULL,
    fields TEXT NOT NULL DEFAULT '[]',     -- JSON array of field values matching note_type fields
    tags TEXT NOT NULL DEFAULT '[]',       -- JSON array of tag strings
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    modified_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (note_type_id) REFERENCES note_types(id)
);

-- Indexes for notes
CREATE INDEX IF NOT EXISTS idx_notes_note_type_id ON notes(note_type_id);
CREATE INDEX IF NOT EXISTS idx_notes_modified_at ON notes(modified_at);

-- Add settings column to decks for deck-specific settings
ALTER TABLE decks ADD COLUMN settings TEXT DEFAULT '{}';

-- Create new cards table with note-based structure
CREATE TABLE IF NOT EXISTS cards_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL,
    deck_id INTEGER NOT NULL,
    template_index INTEGER NOT NULL DEFAULT 0,
    due TEXT,
    interval INTEGER NOT NULL DEFAULT 0,
    ease_factor REAL NOT NULL DEFAULT 2.5,
    review_count INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    state TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    modified_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
    FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE,
    UNIQUE(note_id, template_index)
);

-- Indexes for cards_new
CREATE INDEX IF NOT EXISTS idx_cards_new_note_id ON cards_new(note_id);
CREATE INDEX IF NOT EXISTS idx_cards_new_deck_id ON cards_new(deck_id);
CREATE INDEX IF NOT EXISTS idx_cards_new_due ON cards_new(due);
CREATE INDEX IF NOT EXISTS idx_cards_new_state ON cards_new(state);

-- Migrate data from old cards table to new structure
-- First, create a default note type if needed
INSERT OR IGNORE INTO note_types (id, name, fields, templates, css)
VALUES (
    1,
    'Basic',
    '[{"name":"Front","ord":0},{"name":"Back","ord":1}]',
    '[{"name":"Card 1","qfmt":"{{Front}}","afmt":"{{FrontSide}}<hr id=answer>{{Back}}","ord":0}]',
    '.card { font-family: arial; font-size: 20px; text-align: center; color: black; background-color: white; }'
);

-- Create notes from existing cards
INSERT INTO notes (id, note_type_id, fields, tags, created_at, modified_at)
SELECT
    id,
    1,
    json_array(front, back),
    '[]',
    created_at,
    updated_at
FROM cards;

-- Migrate cards to new table
INSERT INTO cards_new (id, note_id, deck_id, template_index, due, interval, ease_factor, review_count, lapses, state, created_at, modified_at)
SELECT
    id,
    id,  -- note_id matches card_id since we created 1:1 notes
    deck_id,
    0,
    due,
    interval,
    ease_factor,
    review_count,
    0,  -- lapses (new field, start at 0)
    state,
    created_at,
    updated_at
FROM cards;

-- Drop old cards table and rename new one
DROP TABLE IF EXISTS cards;
ALTER TABLE cards_new RENAME TO cards;
