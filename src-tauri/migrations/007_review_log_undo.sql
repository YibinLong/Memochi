-- Add fields to review_log to support undo functionality
-- These fields store the card's state BEFORE the review was applied

-- Add last_state column (card state before review)
ALTER TABLE review_log ADD COLUMN last_state TEXT;

-- Add last_ease_factor column (ease factor before review)
ALTER TABLE review_log ADD COLUMN last_ease_factor REAL;

-- Add last_review_count column (review count before review)
ALTER TABLE review_log ADD COLUMN last_review_count INTEGER;

-- Add last_lapses column (lapses before review)
ALTER TABLE review_log ADD COLUMN last_lapses INTEGER;

-- Add last_due column (due date before review)
ALTER TABLE review_log ADD COLUMN last_due TEXT;
