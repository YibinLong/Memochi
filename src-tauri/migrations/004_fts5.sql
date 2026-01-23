-- FTS5 full-text search virtual table (one row per card for accurate deck filtering)

CREATE VIRTUAL TABLE IF NOT EXISTS cards_fts USING fts5(
    card_id UNINDEXED,
    note_id UNINDEXED,
    deck_id UNINDEXED,
    fields,
    tags,
    tokenize='unicode61 remove_diacritics 1'
);

-- Populate FTS table with existing data (one row per card)
INSERT INTO cards_fts (card_id, note_id, deck_id, fields, tags)
SELECT c.id, n.id, c.deck_id, n.fields, n.tags
FROM cards c
JOIN notes n ON n.id = c.note_id;

-- Triggers to keep FTS in sync

-- Insert FTS row when card is created
CREATE TRIGGER IF NOT EXISTS cards_ai AFTER INSERT ON cards BEGIN
    INSERT INTO cards_fts (card_id, note_id, deck_id, fields, tags)
    SELECT NEW.id, NEW.note_id, NEW.deck_id, n.fields, n.tags
    FROM notes n WHERE n.id = NEW.note_id;
END;

-- Update FTS when card moves to different deck
CREATE TRIGGER IF NOT EXISTS cards_au_deck AFTER UPDATE OF deck_id ON cards BEGIN
    UPDATE cards_fts SET deck_id = NEW.deck_id WHERE card_id = OLD.id;
END;

-- Delete FTS row when card is deleted
CREATE TRIGGER IF NOT EXISTS cards_ad AFTER DELETE ON cards BEGIN
    DELETE FROM cards_fts WHERE card_id = OLD.id;
END;

-- Update all FTS rows when note content changes
CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE ON notes BEGIN
    UPDATE cards_fts SET fields = NEW.fields, tags = NEW.tags WHERE note_id = OLD.id;
END;
