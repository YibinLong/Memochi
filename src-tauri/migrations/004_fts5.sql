-- FTS5 full-text search virtual table

-- Create FTS5 virtual table for fast text search
CREATE VIRTUAL TABLE IF NOT EXISTS cards_fts USING fts5(
    note_id UNINDEXED,
    deck_id UNINDEXED,
    fields,
    tags,
    tokenize='unicode61 remove_diacritics 1'
);

-- Populate FTS table with existing data
INSERT INTO cards_fts (note_id, deck_id, fields, tags)
SELECT
    n.id,
    c.deck_id,
    n.fields,
    n.tags
FROM notes n
JOIN cards c ON c.note_id = n.id;

-- Triggers to keep FTS in sync with notes table

-- Insert trigger
CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
    INSERT INTO cards_fts (note_id, deck_id, fields, tags)
    SELECT
        NEW.id,
        c.deck_id,
        NEW.fields,
        NEW.tags
    FROM cards c WHERE c.note_id = NEW.id;
END;

-- Update trigger
CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE ON notes BEGIN
    DELETE FROM cards_fts WHERE note_id = OLD.id;
    INSERT INTO cards_fts (note_id, deck_id, fields, tags)
    SELECT
        NEW.id,
        c.deck_id,
        NEW.fields,
        NEW.tags
    FROM cards c WHERE c.note_id = NEW.id;
END;

-- Delete trigger
CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
    DELETE FROM cards_fts WHERE note_id = OLD.id;
END;

-- Trigger for card deck changes (updates FTS deck_id)
CREATE TRIGGER IF NOT EXISTS cards_au_deck AFTER UPDATE OF deck_id ON cards BEGIN
    DELETE FROM cards_fts WHERE note_id = OLD.note_id;
    INSERT INTO cards_fts (note_id, deck_id, fields, tags)
    SELECT
        n.id,
        NEW.deck_id,
        n.fields,
        n.tags
    FROM notes n WHERE n.id = NEW.note_id;
END;
