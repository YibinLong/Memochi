// Database models

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// Card state in the spaced repetition system
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CardState {
    New,
    Learning,
    Review,
    Suspended,
}

impl Default for CardState {
    fn default() -> Self {
        Self::New
    }
}

/// A flashcard deck
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Deck {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// A flashcard
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Card {
    pub id: i64,
    pub deck_id: i64,
    pub front: String,
    pub back: String,
    pub state: CardState,
    pub due: Option<DateTime<Utc>>,
    pub interval: i32,
    pub ease_factor: f64,
    pub review_count: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// A review record
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Review {
    pub id: i64,
    pub card_id: i64,
    pub rating: Rating,
    pub interval: i32,
    pub ease_factor: f64,
    pub reviewed_at: DateTime<Utc>,
}

/// Review rating
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Rating {
    Again,
    Hard,
    Good,
    Easy,
}

impl Rating {
    pub fn as_i32(&self) -> i32 {
        match self {
            Rating::Again => 1,
            Rating::Hard => 2,
            Rating::Good => 3,
            Rating::Easy => 4,
        }
    }

    pub fn from_i32(value: i32) -> Option<Self> {
        match value {
            1 => Some(Rating::Again),
            2 => Some(Rating::Hard),
            3 => Some(Rating::Good),
            4 => Some(Rating::Easy),
            _ => None,
        }
    }
}

/// Deck statistics
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeckStats {
    pub deck_id: i64,
    pub total_cards: i32,
    pub new_cards: i32,
    pub learning_cards: i32,
    pub review_cards: i32,
    pub due_cards: i32,
}

/// Overall statistics
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Stats {
    pub total_decks: i32,
    pub total_cards: i32,
    pub cards_reviewed_today: i32,
    pub current_streak: i32,
    pub longest_streak: i32,
    pub deck_stats: Vec<DeckStats>,
}
