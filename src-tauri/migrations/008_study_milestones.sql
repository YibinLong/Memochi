-- Migration 008: Study Milestones
-- Implements Story 11.4: Study Streaks and Gamification
-- This table tracks achieved streak milestones to prevent duplicate notifications

CREATE TABLE IF NOT EXISTS study_milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    milestone_type TEXT NOT NULL,  -- 'streak' for now, extensible for future
    milestone_value INTEGER NOT NULL,  -- The milestone value (7, 30, 100, etc.)
    achieved_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(milestone_type, milestone_value)
);

-- Index for fast milestone lookup
CREATE INDEX IF NOT EXISTS idx_study_milestones_type_value ON study_milestones(milestone_type, milestone_value);
