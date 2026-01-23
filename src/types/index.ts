// Type definitions for Memochi

export interface Deck {
  id: number;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Card {
  id: number;
  deckId: number;
  front: string;
  back: string;
  state: CardState;
  due?: string;
  interval: number;
  easeFactor: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export type CardState = "new" | "learning" | "review" | "suspended";

export type Rating = "again" | "hard" | "good" | "easy";

export interface Review {
  id: number;
  cardId: number;
  rating: Rating;
  interval: number;
  easeFactor: number;
  reviewedAt: string;
}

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

export interface IntervalPreview {
  again: string;
  hard: string;
  good: string;
  easy: string;
}

export interface ReviewResponse {
  card: Card;
  intervals: IntervalPreview;
}

export interface DueCardsResponse {
  cards: ReviewResponse[];
  totalDue: number;
}
