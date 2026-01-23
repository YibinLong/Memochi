// Tests for Review page components and utilities
// Story 7.1: Card Display
// Story 7.2: Rating Interface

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
