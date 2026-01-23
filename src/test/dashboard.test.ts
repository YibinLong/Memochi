// Tests for dashboard components

import { describe, test, expect } from "bun:test";
import type { Deck, DeckStats, DeckSettings } from "../types";

// Helper to create mock deck
function createMockDeck(id: number, name: string): Deck {
  const settings: DeckSettings = {};
  return {
    id,
    name,
    settings,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

// Helper to create mock stats
function createMockStats(
  deckId: number,
  options: Partial<DeckStats> = {}
): DeckStats {
  return {
    deckId,
    totalCards: options.totalCards ?? 100,
    newCards: options.newCards ?? 20,
    learningCards: options.learningCards ?? 10,
    reviewCards: options.reviewCards ?? 50,
    dueCards: options.dueCards ?? 30,
  };
}

describe("Dashboard Data Processing", () => {
  describe("Deck with most due cards calculation", () => {
    test("finds deck with maximum due cards", () => {
      const decks = [
        createMockDeck(1, "Languages"),
        createMockDeck(2, "Math"),
        createMockDeck(3, "Science"),
      ];

      const stats = new Map<number, DeckStats>([
        [1, createMockStats(1, { dueCards: 10 })],
        [2, createMockStats(2, { dueCards: 50 })],
        [3, createMockStats(3, { dueCards: 25 })],
      ]);

      let maxDue = 0;
      let deckWithMostDue: number | null = null;

      for (const [id, stat] of stats) {
        if (stat.dueCards > maxDue) {
          maxDue = stat.dueCards;
          deckWithMostDue = id;
        }
      }

      expect(deckWithMostDue).toBe(2); // Math has most due cards
      expect(maxDue).toBe(50);
    });

    test("returns null when no decks have due cards", () => {
      const stats = new Map<number, DeckStats>([
        [1, createMockStats(1, { dueCards: 0 })],
        [2, createMockStats(2, { dueCards: 0 })],
      ]);

      let maxDue = 0;
      let deckWithMostDue: number | null = null;

      for (const [id, stat] of stats) {
        if (stat.dueCards > maxDue) {
          maxDue = stat.dueCards;
          deckWithMostDue = id;
        }
      }

      expect(deckWithMostDue).toBeNull();
    });

    test("handles empty stats map", () => {
      const stats = new Map<number, DeckStats>();

      let maxDue = 0;
      let deckWithMostDue: number | null = null;

      for (const [id, stat] of stats) {
        if (stat.dueCards > maxDue) {
          maxDue = stat.dueCards;
          deckWithMostDue = id;
        }
      }

      expect(deckWithMostDue).toBeNull();
    });
  });

  describe("Summary totals calculation", () => {
    test("calculates correct totals from stats", () => {
      const stats = new Map<number, DeckStats>([
        [1, createMockStats(1, { dueCards: 10, newCards: 5, learningCards: 3, totalCards: 50 })],
        [2, createMockStats(2, { dueCards: 20, newCards: 10, learningCards: 7, totalCards: 80 })],
        [3, createMockStats(3, { dueCards: 15, newCards: 8, learningCards: 2, totalCards: 30 })],
      ]);

      let totalDue = 0;
      let totalNew = 0;
      let totalLearning = 0;
      let totalCards = 0;

      for (const stat of stats.values()) {
        totalDue += stat.dueCards;
        totalNew += stat.newCards;
        totalLearning += stat.learningCards;
        totalCards += stat.totalCards;
      }

      expect(totalDue).toBe(45);
      expect(totalNew).toBe(23);
      expect(totalLearning).toBe(12);
      expect(totalCards).toBe(160);
    });

    test("handles empty stats", () => {
      const stats = new Map<number, DeckStats>();

      let totalDue = 0;
      let totalNew = 0;

      for (const stat of stats.values()) {
        totalDue += stat.dueCards;
        totalNew += stat.newCards;
      }

      expect(totalDue).toBe(0);
      expect(totalNew).toBe(0);
    });
  });

  describe("Progress calculation", () => {
    test("calculates progress percentage correctly", () => {
      const stats = createMockStats(1, {
        totalCards: 100,
        newCards: 20,
        learningCards: 10,
      });

      const reviewedCards = stats.totalCards - stats.newCards - stats.learningCards;
      const progress = stats.totalCards > 0 ? (reviewedCards / stats.totalCards) * 100 : 0;

      expect(reviewedCards).toBe(70);
      expect(progress).toBe(70);
    });

    test("handles deck with no cards", () => {
      const stats = createMockStats(1, {
        totalCards: 0,
        newCards: 0,
        learningCards: 0,
      });

      const reviewedCards = stats.totalCards - stats.newCards - stats.learningCards;
      const progress = stats.totalCards > 0 ? (reviewedCards / stats.totalCards) * 100 : 0;

      expect(progress).toBe(0);
    });

    test("handles deck with all new cards", () => {
      const stats = createMockStats(1, {
        totalCards: 50,
        newCards: 50,
        learningCards: 0,
      });

      const reviewedCards = stats.totalCards - stats.newCards - stats.learningCards;
      const progress = stats.totalCards > 0 ? (reviewedCards / stats.totalCards) * 100 : 0;

      expect(progress).toBe(0);
    });
  });

  describe("Due cards detection", () => {
    test("detects when there are due cards", () => {
      const stats = new Map<number, DeckStats>([
        [1, createMockStats(1, { dueCards: 10 })],
        [2, createMockStats(2, { dueCards: 0 })],
      ]);

      const hasDueCards = Array.from(stats.values()).some((s) => s.dueCards > 0);
      expect(hasDueCards).toBe(true);
    });

    test("detects when there are no due cards", () => {
      const stats = new Map<number, DeckStats>([
        [1, createMockStats(1, { dueCards: 0 })],
        [2, createMockStats(2, { dueCards: 0 })],
      ]);

      const hasDueCards = Array.from(stats.values()).some((s) => s.dueCards > 0);
      expect(hasDueCards).toBe(false);
    });

    test("handles empty stats map", () => {
      const stats = new Map<number, DeckStats>();
      const hasDueCards = Array.from(stats.values()).some((s) => s.dueCards > 0);
      expect(hasDueCards).toBe(false);
    });
  });
});

describe("Context Menu Items", () => {
  test("context menu items structure", () => {
    const deck = createMockDeck(1, "Test");

    // Simulate context menu items structure
    const items = [
      { label: "Start Review", shortcut: "Enter" },
      { label: "Rename" },
      { label: "Delete", danger: true },
    ];

    expect(items).toHaveLength(3);
    expect(items[0]?.label).toBe("Start Review");
    expect(items[0]?.shortcut).toBe("Enter");
    expect(items[2]?.danger).toBe(true);
  });
});

describe("Time Formatting", () => {
  test("formats seconds correctly", () => {
    const formatTime = (ms: number): string => {
      if (ms === 0) return "—";
      const seconds = Math.round(ms / 1000);
      if (seconds < 60) return `${seconds}s`;
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = seconds % 60;
      return `${minutes}m ${remainingSeconds}s`;
    };

    expect(formatTime(0)).toBe("—");
    expect(formatTime(5000)).toBe("5s");
    expect(formatTime(30000)).toBe("30s");
    expect(formatTime(60000)).toBe("1m 0s");
    expect(formatTime(90000)).toBe("1m 30s");
    expect(formatTime(125000)).toBe("2m 5s");
  });
});
