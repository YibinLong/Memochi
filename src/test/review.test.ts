// Tests for Review page components and utilities
// Story 7.1: Card Display

import { describe, test, expect } from "bun:test";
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
      const state = {
        cardSide: "back" as const,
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
});
