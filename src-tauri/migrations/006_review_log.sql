-- Enhanced review log table

-- Create new review log table with additional fields
CREATE TABLE IF NOT EXISTS review_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL,
    ease INTEGER NOT NULL,             -- Rating (1=Again, 2=Hard, 3=Good, 4=Easy)
    interval INTEGER NOT NULL,          -- New interval after review
    last_interval INTEGER NOT NULL,     -- Previous interval before review
    time_taken_ms INTEGER NOT NULL DEFAULT 0,  -- Time spent reviewing (milliseconds)
    reviewed_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE CASCADE
);

-- Migrate data from old reviews table
INSERT INTO review_log (id, card_id, ease, interval, last_interval, time_taken_ms, reviewed_at)
SELECT
    id,
    card_id,
    rating,
    interval,
    0,      -- last_interval (unknown from old data)
    0,      -- time_taken_ms (unknown from old data)
    reviewed_at
FROM reviews;

-- Drop old reviews table
DROP TABLE IF EXISTS reviews;

-- Indexes for review_log
CREATE INDEX IF NOT EXISTS idx_review_log_card_id ON review_log(card_id);
CREATE INDEX IF NOT EXISTS idx_review_log_reviewed_at ON review_log(reviewed_at);
