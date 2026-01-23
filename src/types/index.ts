// Type definitions for Memochi

// ============================================================================
// Card State & Rating
// ============================================================================

export type CardState = "new" | "learning" | "review" | "suspended";
export type Rating = "again" | "hard" | "good" | "easy";

// ============================================================================
// Note Type (Template Definition)
// ============================================================================

export interface FieldDefinition {
  name: string;
  ord: number;
}

export interface CardTemplate {
  name: string;
  qfmt: string; // Question format (front)
  afmt: string; // Answer format (back)
  ord: number;
}

export interface NoteType {
  id: number;
  name: string;
  fields: FieldDefinition[];
  templates: CardTemplate[];
  css: string;
  createdAt: string;
  modifiedAt: string;
}

// ============================================================================
// Note (Content Container)
// ============================================================================

export interface Note {
  id: number;
  noteTypeId: number;
  fields: string[];
  tags: string[];
  createdAt: string;
  modifiedAt: string;
}

export interface NoteWithType {
  note: Note;
  noteType: NoteType;
}

// ============================================================================
// Deck
// ============================================================================

export interface DeckSettings {
  newCardsPerDay?: number;
  reviewsPerDay?: number;
  learningSteps?: number[]; // Minutes
}

export interface Deck {
  id: number;
  name: string;
  description?: string;
  settings: DeckSettings;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Card (Scheduling View)
// ============================================================================

export interface Card {
  id: number;
  noteId: number;
  deckId: number;
  templateIndex: number;
  due?: string;
  interval: number;
  easeFactor: number;
  reviewCount: number;
  lapses: number;
  state: CardState;
  createdAt: string;
  modifiedAt: string;
}

export interface CardWithContent {
  card: Card;
  front: string;
  back: string;
  noteTypeName: string;
  deckName: string;
}

// ============================================================================
// Media
// ============================================================================

export interface Media {
  id: number;
  filename: string;
  hash: string;
  mimeType?: string;
  size: number;
  createdAt: string;
}

// ============================================================================
// Review Log
// ============================================================================

export interface ReviewLog {
  id: number;
  cardId: number;
  ease: Rating;
  interval: number;
  lastInterval: number;
  timeTakenMs: number;
  reviewedAt: string;
  // Fields for undo support (store previous card state)
  lastState?: CardState;
  lastEaseFactor?: number;
  lastReviewCount?: number;
  lastLapses?: number;
  lastDue?: string;
}

export interface UndoReviewResponse {
  card: ReviewWithContentResponse;
  ratingUndone: Rating;
}

// ============================================================================
// Statistics
// ============================================================================

export interface DeckStats {
  deckId: number;
  totalCards: number;
  newCards: number;
  learningCards: number;
  reviewCards: number;
  dueCards: number;
}

export interface Stats {
  totalDecks: number;
  totalCards: number;
  cardsReviewedToday: number;
  currentStreak: number;
  longestStreak: number;
  deckStats: DeckStats[];
}

// ============================================================================
// Search
// ============================================================================

export interface SearchQuery {
  text?: string;
  deck?: string;
  tags?: string[];
  state?: CardState;
  noteType?: string;
  limit?: number;
}

export interface Highlight {
  field: string;
  text: string;
}

export interface SearchResult {
  card: CardWithContent;
  highlights: Highlight[];
  rank: number;
}

export interface SearchResponse {
  results: CardWithContent[];
  total: number;
}

export interface SearchWithHighlightsResponse {
  results: SearchResult[];
  total: number;
}

// ============================================================================
// Review
// ============================================================================

export interface IntervalPreview {
  again: string;
  hard: string;
  good: string;
  easy: string;
}

export interface ReviewWithContentResponse {
  card: CardWithContent;
  intervals: IntervalPreview;
}

export interface DueCardsResponse {
  cards: ReviewWithContentResponse[];
  totalDue: number;
}

// ============================================================================
// Request Types
// ============================================================================

export interface CreateDeckRequest {
  name: string;
  description?: string;
}

export interface UpdateDeckRequest {
  id: number;
  name: string;
  description?: string;
}

export interface RenameDeckRequest {
  id: number;
  oldName: string;
  newName: string;
}

export interface DeleteDeckRequest {
  id: number;
  targetDeckId?: number;
  deleteChildren: boolean;
  deckName?: string;
}

export interface BulkMoveCardsRequest {
  cardIds: number[];
  deckId: number;
}

export interface CreateCardRequest {
  deckId: number;
  front: string;
  back: string;
  noteTypeId?: number;
}

export interface UpdateCardFieldsRequest {
  id: number;
  fields: string[];
}

export interface MoveCardRequest {
  cardId: number;
  deckId: number;
}

export interface CreateNoteRequest {
  noteTypeId: number;
  deckId: number;
  fields: string[];
  tags?: string[];
}

export interface UpdateNoteRequest {
  id: number;
  fields: string[];
  tags?: string[];
}

export interface CreateNoteResponse {
  noteId: number;
  cards: Card[];
}

export interface CreateNoteTypeRequest {
  name: string;
  fields: FieldDefinition[];
  templates: CardTemplate[];
  css?: string;
}

export interface UpdateNoteTypeRequest {
  id: number;
  name: string;
  fields: FieldDefinition[];
  templates: CardTemplate[];
  css?: string;
}

export interface SubmitReviewRequest {
  cardId: number;
  rating: Rating;
  timeTakenMs?: number;
}

export interface SearchRequest {
  query: string;
  limit?: number;
}

export interface AdvancedSearchRequest {
  text?: string;
  deck?: string;
  tags?: string[];
  state?: string;
  noteType?: string;
  limit?: number;
}

export interface StoreMediaRequest {
  filename: string;
  data: number[]; // Uint8Array converted to number[]
  mimeType?: string;
}

export interface StoreMediaFromPathRequest {
  path: string;
  filename?: string;
}

// ============================================================================
// Import/Export
// ============================================================================

export interface ImportResult {
  noteTypesImported: number;
  decksImported: number;
  notesImported: number;
  cardsImported: number;
  mediaImported: number;
  reviewsImported: number;
  errors: string[];
  warnings: string[];
}

export interface ExportResult {
  noteTypesExported: number;
  decksExported: number;
  notesExported: number;
  cardsExported: number;
  mediaExported: number;
  reviewsExported: number;
  fileSizeBytes: number;
  errors: string[];
  warnings: string[];
}

export interface ExportRequest {
  path: string;
  deckIds?: number[];
  includeScheduling?: boolean;
  includeReviews?: boolean;
  includeMedia?: boolean;
}

export interface BackupResult {
  path: string;
  sizeBytes: number;
  timestamp: string;
}

// ============================================================================
// CSV Import
// ============================================================================

export interface CsvPreviewResult {
  headers: string[];
  previewRows: string[][];
  totalRows: number;
  detectedDelimiter: string;
}

export interface CsvConfigRequest {
  hasHeader: boolean;
  delimiter: string;
}

export interface FieldMappingRequest {
  columnToField: number[]; // -1 means ignore
  tagsColumn: number; // -1 means no tags column
}

export type DuplicateMode = "importAll" | "skipDuplicates" | "updateExisting";

export interface CsvImportRequest {
  path: string;
  config: CsvConfigRequest;
  mapping: FieldMappingRequest;
  deckId: number;
  noteTypeId: number;
  duplicateMode: DuplicateMode;
  duplicateFieldIndex: number; // -1 means first field
}

export interface CsvImportResult {
  notesImported: number;
  notesSkipped: number;
  notesUpdated: number;
  cardsCreated: number;
  errors: string[];
  warnings: string[];
}

// ============================================================================
// Tags
// ============================================================================

export interface TagInfo {
  name: string;
  count: number;
}

export interface BulkTagRequest {
  noteIds: number[];
  tagsToAdd?: string[];
  tagsToRemove?: string[];
}

// ============================================================================
// Bulk Operations (Story 8.5)
// ============================================================================

export interface BulkSuspendRequest {
  cardIds: number[];
}

export interface BulkDeleteRequest {
  noteIds: number[];
}

export interface BulkResetRequest {
  cardIds: number[];
}

// ============================================================================
// Extended Statistics (Story 9.1/9.2)
// ============================================================================

export interface DailyReviewStats {
  date: string; // YYYY-MM-DD format
  reviewCount: number;
  timeSpentMs: number;
  cardsStudied: number; // Unique cards
  newCards: number; // Cards reviewed for the first time
  againCount: number;
  hardCount: number;
  goodCount: number;
  easyCount: number;
}

export interface CardStateDistribution {
  newCount: number;
  learningCount: number;
  youngCount: number; // Review cards with interval < 21 days
  matureCount: number; // Review cards with interval >= 21 days
  suspendedCount: number;
}

export interface ForecastDay {
  date: string; // YYYY-MM-DD format
  dueCount: number;
  cumulativeCount: number; // Running total if reviews missed
}

export interface AnswerAccuracy {
  totalReviews: number;
  againCount: number;
  hardCount: number;
  goodCount: number;
  easyCount: number;
  againPercent: number;
  hardPercent: number;
  goodPercent: number;
  easyPercent: number;
}

export interface StudyStreak {
  currentStreak: number;
  longestStreak: number;
  lastStudyDate?: string; // YYYY-MM-DD format
  totalStudyDays: number;
}

export interface RetentionStats {
  totalReviewCards: number;
  cardsNotLapsed: number;
  retentionRate: number; // Percentage (0-100)
  totalLapses: number;
}

export interface IntervalBucket {
  minDays: number;
  maxDays: number;
  label: string;
  count: number;
}

export interface ComprehensiveStats {
  basic: Stats;
  dailyReviews: DailyReviewStats[];
  cardDistribution: CardStateDistribution;
  forecast: ForecastDay[];
  answerAccuracy: AnswerAccuracy;
  streak: StudyStreak;
  retention: RetentionStats;
  intervalDistribution: IntervalBucket[];
  averageTimePerCardMs: number;
  totalTimeStudiedMs: number;
}

// ============================================================================
// Study Milestones (Story 11.4)
// ============================================================================

export type MilestoneType = "streak";

export interface StudyMilestone {
  id: number;
  milestoneType: MilestoneType;
  milestoneValue: number;
  achievedAt: string; // ISO datetime string
}

export interface MilestoneCheckResult {
  newMilestone: number | null; // The milestone value if a new one was achieved
  currentStreak: number;
  isNewDay: boolean; // True if this is the first review of the day
}
