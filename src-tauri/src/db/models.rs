// Database models

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

// ============================================================================
// Card State & Rating
// ============================================================================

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

impl CardState {
    pub fn as_str(&self) -> &'static str {
        match self {
            CardState::New => "new",
            CardState::Learning => "learning",
            CardState::Review => "review",
            CardState::Suspended => "suspended",
        }
    }

    pub fn from_str(s: &str) -> Self {
        match s {
            "new" => CardState::New,
            "learning" => CardState::Learning,
            "review" => CardState::Review,
            "suspended" => CardState::Suspended,
            _ => CardState::New,
        }
    }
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

// ============================================================================
// Note Type (Template Definition)
// ============================================================================

/// A field definition within a note type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FieldDefinition {
    pub name: String,
    pub ord: i32,
}

/// A card template within a note type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CardTemplate {
    pub name: String,
    pub qfmt: String,  // Question format (front)
    pub afmt: String,  // Answer format (back)
    pub ord: i32,
}

/// A note type defines the structure of notes and how cards are generated
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteType {
    pub id: i64,
    pub name: String,
    pub fields: Vec<FieldDefinition>,
    pub templates: Vec<CardTemplate>,
    pub css: String,
    pub created_at: DateTime<Utc>,
    pub modified_at: DateTime<Utc>,
}

// ============================================================================
// Note (Content Container)
// ============================================================================

/// A note contains the actual content and can generate multiple cards
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Note {
    pub id: i64,
    pub note_type_id: i64,
    pub fields: Vec<String>,
    pub tags: Vec<String>,
    pub created_at: DateTime<Utc>,
    pub modified_at: DateTime<Utc>,
}

/// A note with its type information for rendering
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteWithType {
    pub note: Note,
    pub note_type: NoteType,
}

// ============================================================================
// Deck
// ============================================================================

/// Deck settings
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DeckSettings {
    #[serde(default)]
    pub new_cards_per_day: Option<i32>,
    #[serde(default)]
    pub reviews_per_day: Option<i32>,
    #[serde(default)]
    pub learning_steps: Option<Vec<i32>>,  // Minutes
}

/// A flashcard deck
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Deck {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    pub settings: DeckSettings,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// Card (Scheduling View)
// ============================================================================

/// A card represents a scheduling view into a note
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Card {
    pub id: i64,
    pub note_id: i64,
    pub deck_id: i64,
    pub template_index: i32,
    pub due: Option<DateTime<Utc>>,
    pub interval: i32,
    pub ease_factor: f64,
    pub review_count: i32,
    pub lapses: i32,
    pub state: CardState,
    pub created_at: DateTime<Utc>,
    pub modified_at: DateTime<Utc>,
}

/// A card with its rendered content for display
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CardWithContent {
    pub card: Card,
    pub front: String,
    pub back: String,
    pub note_type_name: String,
    pub deck_name: String,
}

// ============================================================================
// Media
// ============================================================================

/// A media file (image, audio, etc.)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Media {
    pub id: i64,
    pub filename: String,
    pub hash: String,
    pub mime_type: Option<String>,
    pub size: i64,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// Review Log
// ============================================================================

/// A review log entry
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReviewLog {
    pub id: i64,
    pub card_id: i64,
    pub ease: Rating,
    pub interval: i32,
    pub last_interval: i32,
    pub time_taken_ms: i64,
    pub reviewed_at: DateTime<Utc>,
    // Fields for undo support (store previous card state)
    pub last_state: Option<CardState>,
    pub last_ease_factor: Option<f64>,
    pub last_review_count: Option<i32>,
    pub last_lapses: Option<i32>,
    pub last_due: Option<DateTime<Utc>>,
}

// ============================================================================
// Statistics
// ============================================================================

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

// ============================================================================
// Search
// ============================================================================

/// A search result with highlights
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResult {
    pub card: CardWithContent,
    pub highlights: Vec<Highlight>,
    pub rank: f64,
}

/// A highlight span in search results
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Highlight {
    pub field: String,
    pub text: String,
}

// ============================================================================
// Extended Statistics (Story 9.1)
// ============================================================================

/// Daily review statistics
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyReviewStats {
    pub date: String,               // YYYY-MM-DD format
    pub review_count: i32,
    pub time_spent_ms: i64,
    pub cards_studied: i32,         // Unique cards
    pub new_cards: i32,             // Cards reviewed for the first time
    pub again_count: i32,
    pub hard_count: i32,
    pub good_count: i32,
    pub easy_count: i32,
}

/// Card state distribution for statistics
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CardStateDistribution {
    pub new_count: i32,
    pub learning_count: i32,
    pub young_count: i32,           // Review cards with interval < 21 days
    pub mature_count: i32,          // Review cards with interval >= 21 days
    pub suspended_count: i32,
}

/// Review forecast for a single day
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ForecastDay {
    pub date: String,               // YYYY-MM-DD format
    pub due_count: i32,
    pub cumulative_count: i32,      // Running total if reviews missed
}

/// Answer accuracy breakdown
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnswerAccuracy {
    pub total_reviews: i32,
    pub again_count: i32,
    pub hard_count: i32,
    pub good_count: i32,
    pub easy_count: i32,
    pub again_percent: f64,
    pub hard_percent: f64,
    pub good_percent: f64,
    pub easy_percent: f64,
}

/// Study streak information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudyStreak {
    pub current_streak: i32,
    pub longest_streak: i32,
    pub last_study_date: Option<String>,  // YYYY-MM-DD format
    pub total_study_days: i32,
}

/// Retention rate statistics
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RetentionStats {
    pub total_review_cards: i32,
    pub cards_not_lapsed: i32,
    pub retention_rate: f64,        // Percentage (0-100)
    pub total_lapses: i32,
}

/// Interval distribution bucket
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IntervalBucket {
    pub min_days: i32,
    pub max_days: i32,
    pub label: String,
    pub count: i32,
}

/// Comprehensive statistics response
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ComprehensiveStats {
    pub basic: Stats,
    pub daily_reviews: Vec<DailyReviewStats>,
    pub card_distribution: CardStateDistribution,
    pub forecast: Vec<ForecastDay>,
    pub answer_accuracy: AnswerAccuracy,
    pub streak: StudyStreak,
    pub retention: RetentionStats,
    pub interval_distribution: Vec<IntervalBucket>,
    pub average_time_per_card_ms: i64,
    pub total_time_studied_ms: i64,
}

// ============================================================================
// Study Milestones (Story 11.4)
// ============================================================================

/// Study milestone types
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MilestoneType {
    Streak,
}

impl MilestoneType {
    pub fn as_str(&self) -> &'static str {
        match self {
            MilestoneType::Streak => "streak",
        }
    }

    pub fn from_str(s: &str) -> Option<Self> {
        match s {
            "streak" => Some(MilestoneType::Streak),
            _ => None,
        }
    }
}

/// A study milestone record
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudyMilestone {
    pub id: i64,
    pub milestone_type: MilestoneType,
    pub milestone_value: i32,
    pub achieved_at: String,  // ISO datetime string
}

/// Response when checking for new milestones after a review
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MilestoneCheckResult {
    pub new_milestone: Option<i32>,  // The milestone value if a new one was achieved
    pub current_streak: i32,
    pub is_new_day: bool,  // True if this is the first review of the day
}
