// Anki database schema structures
//
// This module defines the structures that map to Anki's SQLite database format.
// Anki uses a specific schema for storing notes, cards, decks, and scheduling data.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// The Anki field separator character (0x1f = Unit Separator)
pub const FIELD_SEPARATOR: char = '\x1f';

// ============================================================================
// Collection (col table)
// ============================================================================

/// Represents the `col` table row from Anki's collection database.
/// There is only one row in this table containing metadata and JSON configs.
#[derive(Debug, Clone)]
pub struct AnkiCollection {
    /// Collection ID (always 1)
    pub id: i64,
    /// Collection creation time (Unix timestamp in seconds)
    pub crt: i64,
    /// Last modified time (Unix timestamp in seconds)
    pub mod_: i64,
    /// Schema modification time
    pub scm: i64,
    /// Schema version
    pub ver: i32,
    /// Dirty flag
    pub dty: i32,
    /// Update sequence number
    pub usn: i32,
    /// Last sync time
    pub ls: i64,
    /// Configuration JSON
    pub conf: String,
    /// Models (note types) JSON - maps model ID to AnkiModel
    pub models: String,
    /// Decks JSON - maps deck ID to AnkiDeck
    pub decks: String,
    /// Deck configuration JSON
    pub dconf: String,
    /// Tags JSON
    pub tags: String,
}

impl Default for AnkiCollection {
    fn default() -> Self {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;

        Self {
            id: 1,
            crt: now,
            mod_: now,
            scm: now * 1000,
            ver: 11,
            dty: 0,
            usn: -1,
            ls: 0,
            conf: "{}".to_string(),
            models: "{}".to_string(),
            decks: "{}".to_string(),
            dconf: "{}".to_string(),
            tags: "{}".to_string(),
        }
    }
}

// ============================================================================
// Note Types (Models)
// ============================================================================

/// Anki field definition within a model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnkiField {
    /// Field name
    pub name: String,
    /// Field ordinal (position)
    pub ord: i32,
    /// Whether the field is sticky (retained when adding)
    #[serde(default)]
    pub sticky: bool,
    /// Whether the field is right-to-left
    #[serde(default)]
    pub rtl: bool,
    /// Font name
    #[serde(default)]
    pub font: String,
    /// Font size
    #[serde(default)]
    pub size: i32,
    /// Description (newer Anki versions)
    #[serde(default)]
    pub description: String,
}

impl Default for AnkiField {
    fn default() -> Self {
        Self {
            name: String::new(),
            ord: 0,
            sticky: false,
            rtl: false,
            font: "Arial".to_string(),
            size: 20,
            description: String::new(),
        }
    }
}

/// Anki card template within a model
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnkiTemplate {
    /// Template name
    pub name: String,
    /// Template ordinal
    pub ord: i32,
    /// Question format (front template)
    pub qfmt: String,
    /// Answer format (back template)
    pub afmt: String,
    /// Browser question format
    #[serde(default)]
    pub bqfmt: String,
    /// Browser answer format
    #[serde(default)]
    pub bafmt: String,
    /// Deck override ID (0 = no override)
    #[serde(default)]
    pub did: Option<i64>,
    /// Browser font
    #[serde(default)]
    pub bfont: String,
    /// Browser font size
    #[serde(default)]
    pub bsize: i32,
}

impl Default for AnkiTemplate {
    fn default() -> Self {
        Self {
            name: String::new(),
            ord: 0,
            qfmt: String::new(),
            afmt: String::new(),
            bqfmt: String::new(),
            bafmt: String::new(),
            did: None,
            bfont: String::new(),
            bsize: 0,
        }
    }
}

/// Anki note type (model)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnkiModel {
    /// Model ID (timestamp in milliseconds)
    pub id: i64,
    /// Model name
    pub name: String,
    /// Model type: 0 = standard, 1 = cloze
    #[serde(rename = "type")]
    pub type_: i32,
    /// Last modified time
    #[serde(rename = "mod")]
    pub mod_: i64,
    /// Update sequence number
    #[serde(default)]
    pub usn: i32,
    /// Sort field index
    #[serde(default)]
    pub sortf: i32,
    /// Default deck ID
    #[serde(default)]
    pub did: Option<i64>,
    /// Field definitions
    pub flds: Vec<AnkiField>,
    /// Card templates
    pub tmpls: Vec<AnkiTemplate>,
    /// Tags (space-separated)
    #[serde(default)]
    pub tags: Vec<String>,
    /// CSS styling
    #[serde(default)]
    pub css: String,
    /// LaTeX preamble
    #[serde(default, rename = "latexPre")]
    pub latex_pre: String,
    /// LaTeX postamble
    #[serde(default, rename = "latexPost")]
    pub latex_post: String,
    /// LaTeX SVG flag
    #[serde(default, rename = "latexsvg")]
    pub latex_svg: bool,
    /// Required fields (legacy)
    #[serde(default)]
    pub req: Vec<serde_json::Value>,
}

impl Default for AnkiModel {
    fn default() -> Self {
        Self {
            id: 0,
            name: String::new(),
            type_: 0,
            mod_: 0,
            usn: -1,
            sortf: 0,
            did: None,
            flds: Vec::new(),
            tmpls: Vec::new(),
            tags: Vec::new(),
            css: String::new(),
            latex_pre: String::new(),
            latex_post: String::new(),
            latex_svg: false,
            req: Vec::new(),
        }
    }
}

// ============================================================================
// Decks
// ============================================================================

/// Anki deck
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnkiDeck {
    /// Deck ID (timestamp in milliseconds)
    pub id: i64,
    /// Deck name (hierarchical with :: separator)
    pub name: String,
    /// Last modified time
    #[serde(rename = "mod")]
    pub mod_: i64,
    /// Update sequence number
    #[serde(default)]
    pub usn: i32,
    /// Learning review count today
    #[serde(default, rename = "lrnToday")]
    pub lrn_today: Vec<i64>,
    /// Review count today
    #[serde(default, rename = "revToday")]
    pub rev_today: Vec<i64>,
    /// New count today
    #[serde(default, rename = "newToday")]
    pub new_today: Vec<i64>,
    /// Time studied today
    #[serde(default, rename = "timeToday")]
    pub time_today: Vec<i64>,
    /// Whether deck is collapsed
    #[serde(default)]
    pub collapsed: bool,
    /// Whether browser is collapsed
    #[serde(default, rename = "browserCollapsed")]
    pub browser_collapsed: bool,
    /// Description
    #[serde(default)]
    pub desc: String,
    /// Dynamic deck (filtered)
    #[serde(default)]
    pub dyn_: i32,
    /// Deck config ID (references dconf)
    #[serde(default)]
    pub conf: i64,
    /// Extended new card limit
    #[serde(default, rename = "extendNew")]
    pub extend_new: i32,
    /// Extended review limit
    #[serde(default, rename = "extendRev")]
    pub extend_rev: i32,
}

impl Default for AnkiDeck {
    fn default() -> Self {
        Self {
            id: 1,
            name: "Default".to_string(),
            mod_: 0,
            usn: -1,
            lrn_today: vec![0, 0],
            rev_today: vec![0, 0],
            new_today: vec![0, 0],
            time_today: vec![0, 0],
            collapsed: false,
            browser_collapsed: false,
            desc: String::new(),
            dyn_: 0,
            conf: 1,
            extend_new: 10,
            extend_rev: 50,
        }
    }
}

/// Anki deck configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnkiDeckConfig {
    pub id: i64,
    pub name: String,
    #[serde(rename = "mod")]
    pub mod_: i64,
    #[serde(default)]
    pub usn: i32,
    #[serde(default, rename = "maxTaken")]
    pub max_taken: i32,
    #[serde(default)]
    pub autoplay: bool,
    #[serde(default)]
    pub timer: i32,
    #[serde(default)]
    pub replayq: bool,
    #[serde(default)]
    pub new: DeckConfigNew,
    #[serde(default)]
    pub rev: DeckConfigRev,
    #[serde(default)]
    pub lapse: DeckConfigLapse,
}

impl Default for AnkiDeckConfig {
    fn default() -> Self {
        Self {
            id: 1,
            name: "Default".to_string(),
            mod_: 0,
            usn: -1,
            max_taken: 60,
            autoplay: true,
            timer: 0,
            replayq: true,
            new: DeckConfigNew::default(),
            rev: DeckConfigRev::default(),
            lapse: DeckConfigLapse::default(),
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DeckConfigNew {
    #[serde(default)]
    pub delays: Vec<f64>,
    #[serde(default)]
    pub ints: Vec<i32>,
    #[serde(default, rename = "initialFactor")]
    pub initial_factor: i32,
    #[serde(default)]
    pub order: i32,
    #[serde(default, rename = "perDay")]
    pub per_day: i32,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DeckConfigRev {
    #[serde(default, rename = "perDay")]
    pub per_day: i32,
    #[serde(default)]
    pub ease4: f64,
    #[serde(default)]
    pub fuzz: f64,
    #[serde(default, rename = "minSpace")]
    pub min_space: i32,
    #[serde(default)]
    pub ivlfct: f64,
    #[serde(default)]
    pub maxivl: i32,
    #[serde(default)]
    pub bury: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DeckConfigLapse {
    #[serde(default)]
    pub delays: Vec<f64>,
    #[serde(default)]
    pub mult: f64,
    #[serde(default, rename = "minInt")]
    pub min_int: i32,
    #[serde(default, rename = "leechFails")]
    pub leech_fails: i32,
    #[serde(default, rename = "leechAction")]
    pub leech_action: i32,
}

// ============================================================================
// Notes (notes table)
// ============================================================================

/// Anki note row from the notes table
#[derive(Debug, Clone)]
pub struct AnkiNote {
    /// Note ID (timestamp in milliseconds)
    pub id: i64,
    /// Globally unique ID (random string)
    pub guid: String,
    /// Model (note type) ID
    pub mid: i64,
    /// Last modified time (seconds)
    pub mod_: i64,
    /// Update sequence number
    pub usn: i32,
    /// Space-separated tags
    pub tags: String,
    /// Fields separated by 0x1f
    pub flds: String,
    /// Sort field (first field by default)
    pub sfld: String,
    /// Checksum of first field for duplicate detection
    pub csum: i64,
    /// Flags
    pub flags: i32,
    /// Extra data (unused)
    pub data: String,
}

impl Default for AnkiNote {
    fn default() -> Self {
        Self {
            id: 0,
            guid: String::new(),
            mid: 0,
            mod_: 0,
            usn: -1,
            tags: String::new(),
            flds: String::new(),
            sfld: String::new(),
            csum: 0,
            flags: 0,
            data: String::new(),
        }
    }
}

// ============================================================================
// Cards (cards table)
// ============================================================================

/// Card type
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AnkiCardType {
    New = 0,
    Learning = 1,
    Review = 2,
    Relearning = 3,
}

impl From<i32> for AnkiCardType {
    fn from(value: i32) -> Self {
        match value {
            0 => Self::New,
            1 => Self::Learning,
            2 => Self::Review,
            3 => Self::Relearning,
            _ => Self::New,
        }
    }
}

/// Card queue
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AnkiQueue {
    /// Card is suspended
    Suspended = -1,
    /// User buried
    UserBuried = -2,
    /// Scheduler buried
    SchedBuried = -3,
    /// New card
    New = 0,
    /// Learning card (due today)
    Learning = 1,
    /// Review card
    Review = 2,
    /// Day learning (due another day)
    DayLearn = 3,
    /// Preview (cram/custom study)
    Preview = 4,
}

impl From<i32> for AnkiQueue {
    fn from(value: i32) -> Self {
        match value {
            -3 => Self::SchedBuried,
            -2 => Self::UserBuried,
            -1 => Self::Suspended,
            0 => Self::New,
            1 => Self::Learning,
            2 => Self::Review,
            3 => Self::DayLearn,
            4 => Self::Preview,
            _ => Self::New,
        }
    }
}

/// Anki card row from the cards table
#[derive(Debug, Clone)]
pub struct AnkiCard {
    /// Card ID (timestamp in milliseconds)
    pub id: i64,
    /// Note ID
    pub nid: i64,
    /// Deck ID
    pub did: i64,
    /// Template ordinal
    pub ord: i32,
    /// Last modified time (seconds)
    pub mod_: i64,
    /// Update sequence number
    pub usn: i32,
    /// Card type (0=new, 1=learning, 2=review, 3=relearning)
    pub type_: i32,
    /// Queue (see AnkiQueue)
    pub queue: i32,
    /// Due date (for review: days since col creation; for learning: timestamp)
    pub due: i64,
    /// Interval in days (negative = seconds for learning cards)
    pub ivl: i32,
    /// Ease factor (permille, e.g., 2500 = 2.5)
    pub factor: i32,
    /// Number of reviews
    pub reps: i32,
    /// Number of lapses
    pub lapses: i32,
    /// Learning steps remaining
    pub left: i32,
    /// Original due (for filtered decks)
    pub odue: i64,
    /// Original deck ID (for filtered decks)
    pub odid: i64,
    /// Flags
    pub flags: i32,
    /// Extra data (unused)
    pub data: String,
}

impl Default for AnkiCard {
    fn default() -> Self {
        Self {
            id: 0,
            nid: 0,
            did: 0,
            ord: 0,
            mod_: 0,
            usn: -1,
            type_: 0,
            queue: 0,
            due: 0,
            ivl: 0,
            factor: 0,
            reps: 0,
            lapses: 0,
            left: 0,
            odue: 0,
            odid: 0,
            flags: 0,
            data: String::new(),
        }
    }
}

// ============================================================================
// Review Log (revlog table)
// ============================================================================

/// Review log type
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AnkiRevlogType {
    Learn = 0,
    Review = 1,
    Relearn = 2,
    Cram = 3,
    Manual = 4,
}

impl From<i32> for AnkiRevlogType {
    fn from(value: i32) -> Self {
        match value {
            0 => Self::Learn,
            1 => Self::Review,
            2 => Self::Relearn,
            3 => Self::Cram,
            4 => Self::Manual,
            _ => Self::Review,
        }
    }
}

/// Anki review log row from the revlog table
#[derive(Debug, Clone)]
pub struct AnkiRevlog {
    /// Review ID (timestamp in milliseconds - unique)
    pub id: i64,
    /// Card ID
    pub cid: i64,
    /// Update sequence number
    pub usn: i32,
    /// Ease (1=Again, 2=Hard, 3=Good, 4=Easy)
    pub ease: i32,
    /// Interval after review (negative = seconds for learning)
    pub ivl: i32,
    /// Interval before review
    pub last_ivl: i32,
    /// Ease factor (permille)
    pub factor: i32,
    /// Time taken (milliseconds)
    pub time: i32,
    /// Review type (see AnkiRevlogType)
    pub type_: i32,
}

impl Default for AnkiRevlog {
    fn default() -> Self {
        Self {
            id: 0,
            cid: 0,
            usn: -1,
            ease: 0,
            ivl: 0,
            last_ivl: 0,
            factor: 0,
            time: 0,
            type_: 0,
        }
    }
}

// ============================================================================
// Parsed Models and Decks from JSON
// ============================================================================

pub type ModelsMap = HashMap<String, AnkiModel>;
pub type DecksMap = HashMap<String, AnkiDeck>;
pub type DconfMap = HashMap<String, AnkiDeckConfig>;

/// Parse models JSON from col.models
pub fn parse_models(json: &str) -> Result<ModelsMap, serde_json::Error> {
    serde_json::from_str(json)
}

/// Parse decks JSON from col.decks
pub fn parse_decks(json: &str) -> Result<DecksMap, serde_json::Error> {
    serde_json::from_str(json)
}

/// Parse deck config JSON from col.dconf
pub fn parse_dconf(json: &str) -> Result<DconfMap, serde_json::Error> {
    serde_json::from_str(json)
}
