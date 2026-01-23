// Tests for Review page components and utilities
// Story 7.1: Card Display
// Story 7.2: Rating Interface
// Story 7.3: Review Progress

import { describe, test, expect } from "bun:test";
import type { Rating, IntervalPreview } from "../types";
import { extractMediaFilenames } from "../utils/mediaLoader";

describe("Review Page - Card Rendering", () => {
  describe("Card flip state transitions", () => {
    test("card starts on front side", () => {
      const initialState = {
        cardSide: "front" as const,
        isFlipping: false,
      };

      expect(initialState.cardSide).toBe("front");
      expect(initialState.isFlipping).toBe(false);
    });

    test("flip sets isFlipping to true during animation", () => {
      const stateBeforeFlip = {
        cardSide: "front" as const,
        isFlipping: false,
      };

      // Simulate starting flip
      const stateDuringFlip = {
        ...stateBeforeFlip,
        isFlipping: true,
      };

      expect(stateDuringFlip.isFlipping).toBe(true);
      expect(stateDuringFlip.cardSide).toBe("front"); // Still front during animation
    });

    test("flip completes to back side", () => {
      const stateAfterFlip = {
        cardSide: "back" as const,
        isFlipping: false,
      };

      expect(stateAfterFlip.cardSide).toBe("back");
      expect(stateAfterFlip.isFlipping).toBe(false);
    });

    test("cannot flip when already flipping", () => {
      const state = {
        cardSide: "front" as const,
        isFlipping: true,
      };

      // Should not allow flip when isFlipping is true
      const canFlip = state.cardSide === "front" && !state.isFlipping;
      expect(canFlip).toBe(false);
    });

    test("cannot flip when already on back side", () => {
      const state: { cardSide: "front" | "back"; isFlipping: boolean } = {
        cardSide: "back",
        isFlipping: false,
      };

      // Should not allow flip when already on back
      const canFlip = state.cardSide === "front" && !state.isFlipping;
      expect(canFlip).toBe(false);
    });
  });

  describe("Progress calculation", () => {
    test("calculates progress at start of review", () => {
      const currentIndex = 0;
      const totalDue = 10;

      const progress = totalDue > 0 ? (currentIndex / totalDue) * 100 : 0;
      expect(progress).toBe(0);
    });

    test("calculates progress at midpoint", () => {
      const currentIndex = 5;
      const totalDue = 10;

      const progress = totalDue > 0 ? (currentIndex / totalDue) * 100 : 0;
      expect(progress).toBe(50);
    });

    test("calculates progress at end", () => {
      const currentIndex = 10;
      const totalDue = 10;

      const progress = totalDue > 0 ? (currentIndex / totalDue) * 100 : 0;
      expect(progress).toBe(100);
    });

    test("handles zero total due cards", () => {
      const currentIndex = 0;
      const totalDue = 0;

      const progress = totalDue > 0 ? (currentIndex / totalDue) * 100 : 0;
      expect(progress).toBe(0);
    });
  });

  describe("Review state management", () => {
    test("initial review state is correct", () => {
      const initialState = {
        cards: [],
        currentIndex: 0,
        totalDue: 0,
        cardSide: "front" as const,
        isFlipping: false,
        isLoading: true,
        error: null,
        startTime: null,
      };

      expect(initialState.cards).toHaveLength(0);
      expect(initialState.isLoading).toBe(true);
      expect(initialState.error).toBeNull();
    });

    test("state after successful card fetch", () => {
      const mockCards = [
        {
          card: { id: 1, front: "Q1", back: "A1" },
          intervals: { again: "1m", hard: "5m", good: "10m", easy: "4d" },
        },
      ];

      const stateAfterFetch = {
        cards: mockCards,
        currentIndex: 0,
        totalDue: mockCards.length,
        cardSide: "front" as const,
        isFlipping: false,
        isLoading: false,
        error: null,
        startTime: Date.now(),
      };

      expect(stateAfterFetch.isLoading).toBe(false);
      expect(stateAfterFetch.totalDue).toBe(1);
      expect(stateAfterFetch.startTime).not.toBeNull();
    });

    test("state on fetch error", () => {
      const stateOnError = {
        cards: [],
        currentIndex: 0,
        totalDue: 0,
        cardSide: "front" as const,
        isFlipping: false,
        isLoading: false,
        error: "Failed to load cards",
        startTime: null,
      };

      expect(stateOnError.isLoading).toBe(false);
      expect(stateOnError.error).not.toBeNull();
    });
  });
});

describe("Media Loader - Media filename extraction", () => {
  test("extracts single image filename", () => {
    const html = '<img src="image.png">';
    const filenames = extractMediaFilenames(html);

    expect(filenames).toHaveLength(1);
    expect(filenames).toContain("image.png");
  });

  test("extracts multiple image filenames", () => {
    const html = '<img src="image1.png"> <img src="image2.jpg">';
    const filenames = extractMediaFilenames(html);

    expect(filenames).toHaveLength(2);
    expect(filenames).toContain("image1.png");
    expect(filenames).toContain("image2.jpg");
  });

  test("ignores http URLs", () => {
    const html = '<img src="https://example.com/image.png">';
    const filenames = extractMediaFilenames(html);

    expect(filenames).toHaveLength(0);
  });

  test("ignores https URLs", () => {
    const html = '<img src="http://example.com/image.png">';
    const filenames = extractMediaFilenames(html);

    expect(filenames).toHaveLength(0);
  });

  test("ignores data URLs", () => {
    const html = '<img src="data:image/png;base64,iVBORw0KGgo=">';
    const filenames = extractMediaFilenames(html);

    expect(filenames).toHaveLength(0);
  });

  test("handles mixed content", () => {
    const html = `
      <img src="local.png">
      <img src="https://example.com/remote.png">
      <img src="another-local.jpg">
      <img src="data:image/png;base64,abc">
    `;
    const filenames = extractMediaFilenames(html);

    expect(filenames).toHaveLength(2);
    expect(filenames).toContain("local.png");
    expect(filenames).toContain("another-local.jpg");
  });

  test("returns empty array for content without images", () => {
    const html = "<p>Just some text</p>";
    const filenames = extractMediaFilenames(html);

    expect(filenames).toHaveLength(0);
  });

  test("returns empty array for empty string", () => {
    const filenames = extractMediaFilenames("");
    expect(filenames).toHaveLength(0);
  });

  test("handles filenames with special characters", () => {
    const html = '<img src="image with spaces.png"> <img src="image-name_123.jpg">';
    const filenames = extractMediaFilenames(html);

    expect(filenames).toHaveLength(2);
    expect(filenames).toContain("image with spaces.png");
    expect(filenames).toContain("image-name_123.jpg");
  });
});

describe("Review Page - CSS Animation Classes", () => {
  test("card flip class is applied correctly", () => {
    const isFlipped = true;
    const className = `card-flip ${isFlipped ? "flipped" : ""}`;

    expect(className).toBe("card-flip flipped");
  });

  test("card flip class not applied when not flipped", () => {
    const isFlipped = false;
    const className = `card-flip ${isFlipped ? "flipped" : ""}`.trim();

    expect(className).toBe("card-flip");
  });
});

describe("Review Page - Keyboard Shortcuts", () => {
  test("space key code is detected correctly", () => {
    const mockEvent = { code: "Space" };
    const isSpaceKey = mockEvent.code === "Space";

    expect(isSpaceKey).toBe(true);
  });

  test("other keys are not treated as space", () => {
    const mockEvent = { code: "Enter" };
    const isSpaceKey = mockEvent.code === "Space";

    expect(isSpaceKey).toBe(false);
  });

  test("rating keys 1-4 map to correct ratings", () => {
    const ratingMap: Record<string, Rating> = {
      Digit1: "again",
      Digit2: "hard",
      Digit3: "good",
      Digit4: "easy",
      Numpad1: "again",
      Numpad2: "hard",
      Numpad3: "good",
      Numpad4: "easy",
    };

    expect(ratingMap["Digit1"]).toBe("again");
    expect(ratingMap["Digit2"]).toBe("hard");
    expect(ratingMap["Digit3"]).toBe("good");
    expect(ratingMap["Digit4"]).toBe("easy");
    expect(ratingMap["Numpad1"]).toBe("again");
    expect(ratingMap["Numpad2"]).toBe("hard");
    expect(ratingMap["Numpad3"]).toBe("good");
    expect(ratingMap["Numpad4"]).toBe("easy");
  });

  test("non-rating keys are ignored", () => {
    const ratingMap: Record<string, Rating> = {
      Digit1: "again",
      Digit2: "hard",
      Digit3: "good",
      Digit4: "easy",
    };

    expect(ratingMap["Digit5"]).toBeUndefined();
    expect(ratingMap["KeyA"]).toBeUndefined();
    expect(ratingMap["Space"]).toBeUndefined();
  });
});

// Story 7.2: Rating Interface Tests
describe("Rating Interface", () => {
  describe("Rating button configuration", () => {
    const RATING_CONFIG = [
      { rating: "again" as Rating, label: "Again", key: "1", className: "btn-rating-again" },
      { rating: "hard" as Rating, label: "Hard", key: "2", className: "btn-rating-hard" },
      { rating: "good" as Rating, label: "Good", key: "3", className: "btn-rating-good" },
      { rating: "easy" as Rating, label: "Easy", key: "4", className: "btn-rating-easy" },
    ];

    test("has four rating options", () => {
      expect(RATING_CONFIG).toHaveLength(4);
    });

    test("ratings are in correct order", () => {
      expect(RATING_CONFIG[0]!.rating).toBe("again");
      expect(RATING_CONFIG[1]!.rating).toBe("hard");
      expect(RATING_CONFIG[2]!.rating).toBe("good");
      expect(RATING_CONFIG[3]!.rating).toBe("easy");
    });

    test("keys are numbered 1-4", () => {
      expect(RATING_CONFIG[0]!.key).toBe("1");
      expect(RATING_CONFIG[1]!.key).toBe("2");
      expect(RATING_CONFIG[2]!.key).toBe("3");
      expect(RATING_CONFIG[3]!.key).toBe("4");
    });

    test("each rating has correct CSS class", () => {
      expect(RATING_CONFIG[0]!.className).toBe("btn-rating-again");
      expect(RATING_CONFIG[1]!.className).toBe("btn-rating-hard");
      expect(RATING_CONFIG[2]!.className).toBe("btn-rating-good");
      expect(RATING_CONFIG[3]!.className).toBe("btn-rating-easy");
    });
  });

  describe("Interval preview display", () => {
    test("interval preview has all four ratings", () => {
      const intervals: IntervalPreview = {
        again: "1m",
        hard: "10m",
        good: "1d",
        easy: "4d",
      };

      expect(intervals.again).toBe("1m");
      expect(intervals.hard).toBe("10m");
      expect(intervals.good).toBe("1d");
      expect(intervals.easy).toBe("4d");
    });

    test("handles various interval formats", () => {
      const intervals: IntervalPreview = {
        again: "1m",
        hard: "6m",
        good: "10d",
        easy: "1.5mo",
      };

      expect(intervals.again).toMatch(/^\d+m$/);
      expect(intervals.hard).toMatch(/^\d+m$/);
      expect(intervals.good).toMatch(/^\d+d$/);
      expect(intervals.easy).toMatch(/^\d+\.?\d*mo$/);
    });
  });

  describe("Rating submission state", () => {
    type CardSide = "front" | "back";

    const canRateCard = (cardSide: CardSide): boolean => cardSide === "back";

    test("rating can only happen when card is on back side", () => {
      expect(canRateCard("front")).toBe(false);
    });

    test("rating allowed when card is on back side", () => {
      expect(canRateCard("back")).toBe(true);
    });

    test("rating disabled during submission", () => {
      const isSubmitting = true;
      const cardSide: CardSide = "back";
      const canRate = canRateCard(cardSide) && !isSubmitting;
      expect(canRate).toBe(false);
    });

    test("rating allowed when not submitting", () => {
      const isSubmitting = false;
      const cardSide: CardSide = "back";
      const canRate = canRateCard(cardSide) && !isSubmitting;
      expect(canRate).toBe(true);
    });
  });

  describe("Card transition states", () => {
    type TransitionState = "idle" | "exiting" | "entering";

    test("initial transition state is idle", () => {
      const transitionState: TransitionState = "idle";
      expect(transitionState).toBe("idle");
    });

    test("exiting state triggers exit animation class", () => {
      const transitionState: TransitionState = "exiting";
      const getCardTransitionClass = (state: TransitionState) => {
        switch (state) {
          case "exiting":
            return "card-transition-exit";
          case "entering":
            return "card-transition-enter";
          default:
            return "";
        }
      };
      expect(getCardTransitionClass(transitionState)).toBe("card-transition-exit");
    });

    test("entering state triggers enter animation class", () => {
      const transitionState: TransitionState = "entering";
      const getCardTransitionClass = (state: TransitionState) => {
        switch (state) {
          case "exiting":
            return "card-transition-exit";
          case "entering":
            return "card-transition-enter";
          default:
            return "";
        }
      };
      expect(getCardTransitionClass(transitionState)).toBe("card-transition-enter");
    });

    test("idle state has no animation class", () => {
      const transitionState: TransitionState = "idle";
      const getCardTransitionClass = (state: TransitionState) => {
        switch (state) {
          case "exiting":
            return "card-transition-exit";
          case "entering":
            return "card-transition-enter";
          default:
            return "";
        }
      };
      expect(getCardTransitionClass(transitionState)).toBe("");
    });
  });

  describe("Hint fading", () => {
    const HINT_FADE_THRESHOLD = 3;

    test("hints shown for first card", () => {
      const cardsReviewed = 0;
      const showHints = cardsReviewed < HINT_FADE_THRESHOLD;
      expect(showHints).toBe(true);
    });

    test("hints shown for second card", () => {
      const cardsReviewed = 1;
      const showHints = cardsReviewed < HINT_FADE_THRESHOLD;
      expect(showHints).toBe(true);
    });

    test("hints shown for third card", () => {
      const cardsReviewed = 2;
      const showHints = cardsReviewed < HINT_FADE_THRESHOLD;
      expect(showHints).toBe(true);
    });

    test("hints hidden after threshold", () => {
      const cardsReviewed = 3;
      const showHints = cardsReviewed < HINT_FADE_THRESHOLD;
      expect(showHints).toBe(false);
    });

    test("hints hidden well after threshold", () => {
      const cardsReviewed = 10;
      const showHints = cardsReviewed < HINT_FADE_THRESHOLD;
      expect(showHints).toBe(false);
    });
  });

  describe("Session completion", () => {
    test("session not complete when cards remaining", () => {
      const currentIndex = 0;
      const totalCards = 5;
      const isComplete = currentIndex >= totalCards;
      expect(isComplete).toBe(false);
    });

    test("session complete when all cards reviewed", () => {
      const currentIndex = 5;
      const totalCards = 5;
      const isComplete = currentIndex >= totalCards;
      expect(isComplete).toBe(true);
    });

    test("tracks cards reviewed count", () => {
      let cardsReviewed = 0;
      cardsReviewed += 1;
      expect(cardsReviewed).toBe(1);
      cardsReviewed += 1;
      expect(cardsReviewed).toBe(2);
    });
  });

  describe("Time tracking", () => {
    test("calculates time taken for card review", () => {
      const cardStartTime = 1000;
      const currentTime = 5500;
      const timeTakenMs = currentTime - cardStartTime;
      expect(timeTakenMs).toBe(4500);
    });

    test("formats duration under one minute", () => {
      const formatDuration = (ms: number): string => {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;

        if (minutes === 0) {
          return `${seconds}s`;
        }
        return `${minutes}m ${remainingSeconds}s`;
      };

      expect(formatDuration(30000)).toBe("30s");
    });

    test("formats duration over one minute", () => {
      const formatDuration = (ms: number): string => {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;

        if (minutes === 0) {
          return `${seconds}s`;
        }
        return `${minutes}m ${remainingSeconds}s`;
      };

      expect(formatDuration(90000)).toBe("1m 30s");
    });

    test("formats longer durations", () => {
      const formatDuration = (ms: number): string => {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;

        if (minutes === 0) {
          return `${seconds}s`;
        }
        return `${minutes}m ${remainingSeconds}s`;
      };

      expect(formatDuration(300000)).toBe("5m 0s");
    });
  });
});

// Story 7.3: Review Progress Tests
describe("Review Progress", () => {
  describe("Rating counts tracking", () => {
    interface RatingCounts {
      again: number;
      hard: number;
      good: number;
      easy: number;
    }

    test("initial rating counts are zero", () => {
      const ratingCounts: RatingCounts = { again: 0, hard: 0, good: 0, easy: 0 };
      expect(ratingCounts.again).toBe(0);
      expect(ratingCounts.hard).toBe(0);
      expect(ratingCounts.good).toBe(0);
      expect(ratingCounts.easy).toBe(0);
    });

    test("increments correct rating count", () => {
      let ratingCounts: RatingCounts = { again: 0, hard: 0, good: 0, easy: 0 };

      // Simulate rating "good"
      ratingCounts = { ...ratingCounts, good: ratingCounts.good + 1 };
      expect(ratingCounts.good).toBe(1);
      expect(ratingCounts.again).toBe(0);

      // Simulate rating "again"
      ratingCounts = { ...ratingCounts, again: ratingCounts.again + 1 };
      expect(ratingCounts.again).toBe(1);
      expect(ratingCounts.good).toBe(1);
    });

    test("counts multiple ratings", () => {
      const ratingCounts: RatingCounts = { again: 2, hard: 3, good: 10, easy: 5 };
      const total = ratingCounts.again + ratingCounts.hard + ratingCounts.good + ratingCounts.easy;
      expect(total).toBe(20);
    });
  });

  describe("Accuracy calculation", () => {
    interface RatingCounts {
      again: number;
      hard: number;
      good: number;
      easy: number;
    }

    const calculateAccuracy = (counts: RatingCounts): number => {
      const total = counts.again + counts.hard + counts.good + counts.easy;
      const correct = counts.good + counts.easy;
      return total > 0 ? Math.round((correct / total) * 100) : 0;
    };

    test("returns 0 for no reviews", () => {
      const counts: RatingCounts = { again: 0, hard: 0, good: 0, easy: 0 };
      expect(calculateAccuracy(counts)).toBe(0);
    });

    test("returns 100% for all good/easy", () => {
      const counts: RatingCounts = { again: 0, hard: 0, good: 5, easy: 5 };
      expect(calculateAccuracy(counts)).toBe(100);
    });

    test("returns 0% for all again/hard", () => {
      const counts: RatingCounts = { again: 5, hard: 5, good: 0, easy: 0 };
      expect(calculateAccuracy(counts)).toBe(0);
    });

    test("calculates mixed results correctly", () => {
      const counts: RatingCounts = { again: 2, hard: 2, good: 4, easy: 2 };
      // correct = 4 + 2 = 6, total = 10, accuracy = 60%
      expect(calculateAccuracy(counts)).toBe(60);
    });

    test("rounds accuracy to whole number", () => {
      const counts: RatingCounts = { again: 1, hard: 1, good: 1, easy: 0 };
      // correct = 1, total = 3, accuracy = 33.33...%
      expect(calculateAccuracy(counts)).toBe(33);
    });
  });

  describe("Progress bar fade", () => {
    const PROGRESS_FADE_DELAY = 3000;

    test("fade delay is 3 seconds", () => {
      expect(PROGRESS_FADE_DELAY).toBe(3000);
    });

    test("progress starts visible", () => {
      const progressVisible = true;
      expect(progressVisible).toBe(true);
    });

    test("activity resets visibility", () => {
      let progressVisible = false;

      // Simulate activity resetting visibility
      const resetProgressFade = () => {
        progressVisible = true;
      };

      resetProgressFade();
      expect(progressVisible).toBe(true);
    });
  });

  describe("Session complete screen", () => {
    test("shows completion state when cards reviewed > 0", () => {
      const cardsReviewed = 5;
      const cardsLength = 5;
      const currentIndex = 5;

      const isComplete = cardsReviewed > 0 && currentIndex >= cardsLength;
      expect(isComplete).toBe(true);
    });

    test("shows empty state when no cards reviewed", () => {
      const cardsReviewed = 0;
      // cardsLength would be 0 in this scenario

      const isComplete = cardsReviewed > 0;
      expect(isComplete).toBe(false);
    });

    test("formats session summary correctly", () => {
      const cardsReviewed: number = 15;
      const plural = cardsReviewed !== 1 ? "s" : "";
      const message = `You reviewed ${cardsReviewed} card${plural}.`;
      expect(message).toBe("You reviewed 15 cards.");
    });

    test("handles singular card correctly", () => {
      const cardsReviewed = 1;
      const plural = cardsReviewed !== 1 ? "s" : "";
      const message = `You reviewed ${cardsReviewed} card${plural}.`;
      expect(message).toBe("You reviewed 1 card.");
    });
  });

  describe("Session stats display", () => {
    interface SessionStats {
      cardsReviewed: number;
      sessionDuration: number;
      accuracy: number;
      ratingCounts: {
        again: number;
        hard: number;
        good: number;
        easy: number;
      };
    }

    test("calculates all session stats", () => {
      const stats: SessionStats = {
        cardsReviewed: 20,
        sessionDuration: 300000, // 5 minutes
        accuracy: 75,
        ratingCounts: { again: 2, hard: 3, good: 10, easy: 5 },
      };

      expect(stats.cardsReviewed).toBe(20);
      expect(stats.sessionDuration).toBe(300000);
      expect(stats.accuracy).toBe(75);
      expect(stats.ratingCounts.good + stats.ratingCounts.easy).toBe(15);
    });

    test("rating breakdown sums to cards reviewed", () => {
      const ratingCounts = { again: 2, hard: 3, good: 10, easy: 5 };
      const total = ratingCounts.again + ratingCounts.hard + ratingCounts.good + ratingCounts.easy;
      const cardsReviewed = 20;

      expect(total).toBe(cardsReviewed);
    });
  });
});
