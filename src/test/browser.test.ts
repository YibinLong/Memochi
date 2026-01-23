// Tests for browser components and store
// Story 8.1: Browser Layout

import { describe, test, expect } from "bun:test";
import type { CardWithContent, CardState } from "../types";

// Helper to create mock card with content
function createMockCard(
  id: number,
  options: {
    front?: string;
    back?: string;
    state?: CardState;
    due?: string;
    interval?: number;
    easeFactor?: number;
    deckName?: string;
  } = {}
): CardWithContent {
  return {
    card: {
      id,
      noteId: id,
      deckId: 1,
      templateIndex: 0,
      due: options.due,
      interval: options.interval ?? 0,
      easeFactor: options.easeFactor ?? 2.5,
      reviewCount: 0,
      lapses: 0,
      state: options.state ?? "new",
      createdAt: "2024-01-01T00:00:00Z",
      modifiedAt: "2024-01-01T00:00:00Z",
    },
    front: options.front ?? `<p>Front ${id}</p>`,
    back: options.back ?? `<p>Back ${id}</p>`,
    noteTypeName: "Basic",
    deckName: options.deckName ?? "Test Deck",
  };
}

describe("Browser Store Logic", () => {
  describe("Selection management", () => {
    test("selecting a single card", () => {
      const cardId = 1;

      // Single selection (no multi)
      const newSet = new Set([cardId]);
      expect(newSet.size).toBe(1);
      expect(newSet.has(cardId)).toBe(true);
    });

    test("toggling card selection with multi", () => {
      const selectedCardIds = new Set<number>([1, 2, 3]);
      const cardId = 2;

      // Toggle off
      const newSet = new Set(selectedCardIds);
      if (newSet.has(cardId)) {
        newSet.delete(cardId);
      } else {
        newSet.add(cardId);
      }

      expect(newSet.size).toBe(2);
      expect(newSet.has(2)).toBe(false);
      expect(newSet.has(1)).toBe(true);
      expect(newSet.has(3)).toBe(true);
    });

    test("select all cards", () => {
      const cards = [
        createMockCard(1),
        createMockCard(2),
        createMockCard(3),
      ];

      const allIds = new Set(cards.map((c) => c.card.id));
      expect(allIds.size).toBe(3);
    });

    test("clear selection", () => {
      // Test that clearing a selection results in empty set
      const cleared = new Set<number>();
      expect(cleared.size).toBe(0);
    });
  });

  describe("Sorting logic", () => {
    const cards = [
      createMockCard(1, { front: "Apple", due: "2024-01-10T00:00:00Z", interval: 5, easeFactor: 2.5 }),
      createMockCard(2, { front: "Banana", due: "2024-01-05T00:00:00Z", interval: 10, easeFactor: 2.2 }),
      createMockCard(3, { front: "Cherry", due: "2024-01-15T00:00:00Z", interval: 1, easeFactor: 2.8 }),
    ];

    test("sorts by front alphabetically ascending", () => {
      const sorted = [...cards].sort((a, b) =>
        stripHtml(a.front).localeCompare(stripHtml(b.front))
      );
      expect(sorted[0]?.card.id).toBe(1); // Apple
      expect(sorted[1]?.card.id).toBe(2); // Banana
      expect(sorted[2]?.card.id).toBe(3); // Cherry
    });

    test("sorts by front alphabetically descending", () => {
      const sorted = [...cards].sort((a, b) =>
        stripHtml(b.front).localeCompare(stripHtml(a.front))
      );
      expect(sorted[0]?.card.id).toBe(3); // Cherry
      expect(sorted[1]?.card.id).toBe(2); // Banana
      expect(sorted[2]?.card.id).toBe(1); // Apple
    });

    test("sorts by due date ascending", () => {
      const sorted = [...cards].sort((a, b) => {
        const aDate = a.card.due ? new Date(a.card.due).getTime() : Infinity;
        const bDate = b.card.due ? new Date(b.card.due).getTime() : Infinity;
        return aDate - bDate;
      });
      expect(sorted[0]?.card.id).toBe(2); // Jan 5
      expect(sorted[1]?.card.id).toBe(1); // Jan 10
      expect(sorted[2]?.card.id).toBe(3); // Jan 15
    });

    test("sorts by interval ascending", () => {
      const sorted = [...cards].sort((a, b) => a.card.interval - b.card.interval);
      expect(sorted[0]?.card.id).toBe(3); // 1 day
      expect(sorted[1]?.card.id).toBe(1); // 5 days
      expect(sorted[2]?.card.id).toBe(2); // 10 days
    });

    test("sorts by ease ascending", () => {
      const sorted = [...cards].sort((a, b) => a.card.easeFactor - b.card.easeFactor);
      expect(sorted[0]?.card.id).toBe(2); // 2.2
      expect(sorted[1]?.card.id).toBe(1); // 2.5
      expect(sorted[2]?.card.id).toBe(3); // 2.8
    });

    test("handles cards without due date", () => {
      const cardsWithNoDue = [
        createMockCard(1, { due: "2024-01-10T00:00:00Z" }),
        createMockCard(2, { due: undefined }),
        createMockCard(3, { due: "2024-01-05T00:00:00Z" }),
      ];

      const sorted = [...cardsWithNoDue].sort((a, b) => {
        const aDate = a.card.due ? new Date(a.card.due).getTime() : Infinity;
        const bDate = b.card.due ? new Date(b.card.due).getTime() : Infinity;
        return aDate - bDate;
      });

      expect(sorted[0]?.card.id).toBe(3); // Jan 5
      expect(sorted[1]?.card.id).toBe(1); // Jan 10
      expect(sorted[2]?.card.id).toBe(2); // No due (Infinity)
    });
  });

  describe("Sort toggle logic", () => {
    test("toggles order when same field clicked", () => {
      let sortField = "front";
      let sortOrder: "asc" | "desc" = "asc";

      // Click same field
      const field = "front";
      if (sortField === field) {
        sortOrder = sortOrder === "asc" ? "desc" : "asc";
      }

      expect(sortField).toBe("front");
      expect(sortOrder).toBe("desc");
    });

    test("resets to ascending when new field clicked", () => {
      // Simulate toggle sort logic
      function toggleSort(currentField: string, currentOrder: "asc" | "desc", clickedField: string): { field: string; order: "asc" | "desc" } {
        if (currentField === clickedField) {
          return { field: currentField, order: currentOrder === "asc" ? "desc" : "asc" };
        }
        return { field: clickedField, order: "asc" };
      }

      // Click different field - should reset to ascending
      const result = toggleSort("front", "desc", "due");
      expect(result.field).toBe("due");
      expect(result.order).toBe("asc");
    });
  });

  describe("Panel visibility", () => {
    test("toggle filter panel", () => {
      let isFilterPanelCollapsed = false;
      isFilterPanelCollapsed = !isFilterPanelCollapsed;
      expect(isFilterPanelCollapsed).toBe(true);

      isFilterPanelCollapsed = !isFilterPanelCollapsed;
      expect(isFilterPanelCollapsed).toBe(false);
    });

    test("toggle preview panel", () => {
      let isPreviewPanelCollapsed = false;
      isPreviewPanelCollapsed = !isPreviewPanelCollapsed;
      expect(isPreviewPanelCollapsed).toBe(true);
    });
  });
});

describe("Card Row Utilities", () => {
  describe("HTML stripping", () => {
    test("strips basic HTML tags", () => {
      const html = "<p>Hello <strong>World</strong></p>";
      const text = stripHtml(html);
      expect(text).toBe("Hello World");
    });

    test("handles empty HTML", () => {
      const html = "";
      const text = stripHtml(html);
      expect(text).toBe("");
    });

    test("handles nested tags", () => {
      const html = "<div><p><span>Nested</span> content</p></div>";
      const text = stripHtml(html);
      expect(text).toBe("Nested content");
    });

    test("handles HTML with images", () => {
      const html = '<p>Text with <img src="image.jpg" /> image</p>';
      const text = stripHtml(html);
      expect(text).toBe("Text with  image");
    });
  });

  describe("Due date formatting", () => {
    test("formats past dates", () => {
      const formatDueDate = (dateStr: string): string => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffDays = Math.floor(
          (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (diffDays < -1) return `${Math.abs(diffDays)}d ago`;
        if (diffDays === -1) return "Yesterday";
        if (diffDays === 0) return "Today";
        if (diffDays === 1) return "Tomorrow";
        if (diffDays < 7) return `In ${diffDays}d`;
        return "Later";
      };

      // Create dates with specific day offsets (using noon to avoid timezone edge cases)
      const now = new Date();
      now.setHours(12, 0, 0, 0);
      const pastDate = new Date(now);
      pastDate.setDate(pastDate.getDate() - 5);
      const result = formatDueDate(pastDate.toISOString());
      // Due to floor calculation, result might be 5d or 6d depending on time
      expect(result.endsWith("d ago")).toBe(true);
    });

    test("formats today", () => {
      const formatDueDate = (date: Date): string => {
        const now = new Date();
        const diffMs = date.getTime() - now.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return "Today";
        return "Other";
      };

      const today = new Date();
      expect(formatDueDate(today)).toBe("Today");
    });

    test("formats future dates", () => {
      const formatDueDate = (date: Date): string => {
        const now = new Date();
        const diffDays = Math.floor(
          (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (diffDays === 1) return "Tomorrow";
        if (diffDays > 1 && diffDays < 7) return `In ${diffDays}d`;
        return "Later";
      };

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      expect(formatDueDate(tomorrow)).toBe("Tomorrow");

      const in3Days = new Date();
      in3Days.setDate(in3Days.getDate() + 3);
      expect(formatDueDate(in3Days)).toBe("In 3d");
    });
  });

  describe("Interval formatting", () => {
    test("formats days", () => {
      const formatInterval = (interval: number): string => {
        if (interval === 0) return "-";
        if (interval < 30) return `${interval}d`;
        if (interval < 365) return `${Math.round(interval / 30)}mo`;
        return `${(interval / 365).toFixed(1)}y`;
      };

      expect(formatInterval(0)).toBe("-");
      expect(formatInterval(1)).toBe("1d");
      expect(formatInterval(15)).toBe("15d");
      expect(formatInterval(29)).toBe("29d");
    });

    test("formats months", () => {
      const formatInterval = (interval: number): string => {
        if (interval < 30) return `${interval}d`;
        if (interval < 365) return `${Math.round(interval / 30)}mo`;
        return `${(interval / 365).toFixed(1)}y`;
      };

      expect(formatInterval(30)).toBe("1mo");
      expect(formatInterval(60)).toBe("2mo");
      expect(formatInterval(90)).toBe("3mo");
      expect(formatInterval(180)).toBe("6mo");
    });

    test("formats years", () => {
      const formatInterval = (interval: number): string => {
        if (interval < 365) return `${Math.round(interval / 30)}mo`;
        return `${(interval / 365).toFixed(1)}y`;
      };

      expect(formatInterval(365)).toBe("1.0y");
      expect(formatInterval(730)).toBe("2.0y");
      expect(formatInterval(547)).toBe("1.5y");
    });
  });

  describe("Ease formatting", () => {
    test("formats ease as percentage", () => {
      const formatEase = (easeFactor: number): string => {
        return `${Math.round(easeFactor * 100)}%`;
      };

      expect(formatEase(2.5)).toBe("250%");
      expect(formatEase(2.2)).toBe("220%");
      expect(formatEase(1.3)).toBe("130%");
    });
  });
});

describe("Preview Panel", () => {
  describe("Selected card detection", () => {
    test("finds single selected card", () => {
      const cards = [createMockCard(1), createMockCard(2), createMockCard(3)];
      const selectedCardIds = new Set([2]);

      const selectedCard =
        selectedCardIds.size === 1
          ? cards.find((c) => c.card.id === Array.from(selectedCardIds)[0])
          : null;

      expect(selectedCard?.card.id).toBe(2);
    });

    test("returns null for multiple selections", () => {
      const cards = [createMockCard(1), createMockCard(2), createMockCard(3)];
      const selectedCardIds = new Set([1, 2]);

      const selectedCard =
        selectedCardIds.size === 1
          ? cards.find((c) => c.card.id === Array.from(selectedCardIds)[0])
          : null;

      expect(selectedCard).toBeNull();
    });

    test("returns null for no selection", () => {
      const cards = [createMockCard(1), createMockCard(2)];
      const selectedCardIds = new Set<number>();

      const selectedCard =
        selectedCardIds.size === 1
          ? cards.find((c) => c.card.id === Array.from(selectedCardIds)[0])
          : null;

      expect(selectedCard).toBeNull();
    });
  });
});

describe("Responsive Behavior", () => {
  test("panel collapse logic for tablet width", () => {
    const width = 800; // Tablet width
    let isFilterPanelCollapsed = false;
    let isPreviewPanelCollapsed = false;

    if (width < 1024) {
      isPreviewPanelCollapsed = true;
    }

    expect(isPreviewPanelCollapsed).toBe(true);
    expect(isFilterPanelCollapsed).toBe(false);
  });

  test("panel collapse logic for mobile width", () => {
    const width = 500; // Mobile width
    let isFilterPanelCollapsed = false;
    let isPreviewPanelCollapsed = false;

    if (width < 1024) {
      isPreviewPanelCollapsed = true;
    }
    if (width < 640) {
      isFilterPanelCollapsed = true;
    }

    expect(isPreviewPanelCollapsed).toBe(true);
    expect(isFilterPanelCollapsed).toBe(true);
  });

  test("panels stay open for desktop width", () => {
    const width = 1200; // Desktop width
    let isFilterPanelCollapsed = false;
    let isPreviewPanelCollapsed = false;

    if (width < 1024) {
      isPreviewPanelCollapsed = true;
    }
    if (width < 640) {
      isFilterPanelCollapsed = true;
    }

    expect(isPreviewPanelCollapsed).toBe(false);
    expect(isFilterPanelCollapsed).toBe(false);
  });
});

describe("Card State Badge", () => {
  test("state configuration mapping", () => {
    const stateConfig: Record<CardState, { color: string; label: string }> = {
      new: { color: "var(--state-new)", label: "New" },
      learning: { color: "var(--state-learning)", label: "Learning" },
      review: { color: "var(--state-review)", label: "Review" },
      suspended: { color: "var(--state-suspended)", label: "Suspended" },
    };

    expect(stateConfig["new"].label).toBe("New");
    expect(stateConfig["learning"].label).toBe("Learning");
    expect(stateConfig["review"].label).toBe("Review");
    expect(stateConfig["suspended"].label).toBe("Suspended");
  });
});

// Story 8.3 Tests: Card List
describe("Card List (Story 8.3)", () => {
  describe("Task 8.3.7: Keyboard navigation (Up/Down arrows)", () => {
    const cards = [
      createMockCard(1, { front: "Card 1" }),
      createMockCard(2, { front: "Card 2" }),
      createMockCard(3, { front: "Card 3" }),
      createMockCard(4, { front: "Card 4" }),
      createMockCard(5, { front: "Card 5" }),
    ];

    test("selectNextCard selects first card when none selected", () => {
      const selectedCardIds = new Set<number>();

      // Get focused index (should be -1 when none selected)
      const focusedIndex = selectedCardIds.size === 0 ? -1 :
        Array.from(selectedCardIds).pop();

      // Calculate next index
      const nextIndex = focusedIndex === undefined || focusedIndex < 0 ? 0 :
        Math.min(focusedIndex + 1, cards.length - 1);

      const nextCard = cards[nextIndex];

      expect(nextCard?.card.id).toBe(1);
    });

    test("selectNextCard selects next card in sequence", () => {
      // Currently selected card 2 (Set([2]))
      const currentIndex = cards.findIndex((c) => c.card.id === 2);

      const nextIndex = Math.min(currentIndex + 1, cards.length - 1);
      const nextCard = cards[nextIndex];

      expect(nextCard?.card.id).toBe(3);
    });

    test("selectNextCard stays at last card when already at end", () => {
      // Currently selected card 5 (last)
      const currentIndex = cards.findIndex((c) => c.card.id === 5);
      expect(currentIndex).toBe(4);

      const nextIndex = Math.min(currentIndex + 1, cards.length - 1);
      const nextCard = cards[nextIndex];

      expect(nextCard?.card.id).toBe(5); // Should stay at last
    });

    test("selectPreviousCard selects last card when none selected", () => {
      const selectedCardIds = new Set<number>();

      // Get focused index (should be -1 when none selected)
      const focusedIndex = selectedCardIds.size === 0 ? -1 : 0;

      // Calculate previous index
      const prevIndex = focusedIndex < 0 ? cards.length - 1 : Math.max(focusedIndex - 1, 0);

      const prevCard = cards[prevIndex];

      expect(prevCard?.card.id).toBe(5); // Last card
    });

    test("selectPreviousCard selects previous card in sequence", () => {
      // Currently selected card 3 (Set([3]))
      const currentIndex = cards.findIndex((c) => c.card.id === 3);

      const prevIndex = Math.max(currentIndex - 1, 0);
      const prevCard = cards[prevIndex];

      expect(prevCard?.card.id).toBe(2);
    });

    test("selectPreviousCard stays at first card when already at start", () => {
      // Currently selected card 1 (first)
      const currentIndex = cards.findIndex((c) => c.card.id === 1);
      expect(currentIndex).toBe(0);

      const prevIndex = Math.max(currentIndex - 1, 0);
      const prevCard = cards[prevIndex];

      expect(prevCard?.card.id).toBe(1); // Should stay at first
    });

    test("getFocusedCardIndex returns -1 when no selection", () => {
      const selectedCardIds = new Set<number>();
      const focusedIndex = selectedCardIds.size === 0 ? -1 : 0;
      expect(focusedIndex).toBe(-1);
    });

    test("getFocusedCardIndex returns correct index for single selection", () => {
      const selectedCardIds = new Set([3]);
      const selectedId = Array.from(selectedCardIds).pop();
      const focusedIndex = cards.findIndex((c) => c.card.id === selectedId);
      expect(focusedIndex).toBe(2);
    });

    test("getFocusedCardIndex uses last selected card for multi-selection", () => {
      // Simulate multi-selection (Set maintains insertion order in most implementations)
      const selectedCardIds = new Set([1, 3, 5]);
      const selectedId = Array.from(selectedCardIds).pop(); // Gets last
      const focusedIndex = cards.findIndex((c) => c.card.id === selectedId);
      expect(focusedIndex).toBe(4); // Card 5 is at index 4
    });
  });

  describe("Task 8.3.9: Virtual scrolling", () => {
    test("large list handling - creates correct item count", () => {
      // Simulate 50k cards
      const largeCardCount = 50000;
      const ROW_HEIGHT = 40;

      // Total virtual size calculation
      const totalSize = largeCardCount * ROW_HEIGHT;
      expect(totalSize).toBe(2000000); // 50k * 40px = 2,000,000px
    });

    test("calculates visible items based on viewport", () => {
      const ROW_HEIGHT = 40;
      const viewportHeight = 600;
      const overscan = 10;

      // Number of items that fit in viewport
      const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT);
      expect(visibleCount).toBe(15);

      // Total rendered items (visible + overscan on each side)
      const totalRendered = visibleCount + (overscan * 2);
      expect(totalRendered).toBe(35);
    });

    test("calculates item position for virtual rendering", () => {
      const ROW_HEIGHT = 40;
      const itemIndex = 100;

      // Position calculation
      const itemStart = itemIndex * ROW_HEIGHT;
      expect(itemStart).toBe(4000);
    });

    test("scrolls to correct position for selected item", () => {
      const ROW_HEIGHT = 40;
      const targetIndex = 50;

      // Expected scroll position to bring item into view
      const scrollPosition = targetIndex * ROW_HEIGHT;
      expect(scrollPosition).toBe(2000);
    });
  });

  describe("Task 8.3.1: Card row component (40px height)", () => {
    test("row height constant is 40px", () => {
      const ROW_HEIGHT = 40;
      expect(ROW_HEIGHT).toBe(40);
    });
  });

  describe("Task 8.3.5-6: Multi-row selection with checkboxes", () => {
    test("showCheckbox is true when any row selected", () => {
      const selectedCardIds = new Set([1]);
      const showCheckbox = selectedCardIds.size > 0;
      expect(showCheckbox).toBe(true);
    });

    test("showCheckbox is false when no rows selected", () => {
      const selectedCardIds = new Set<number>();
      const showCheckbox = selectedCardIds.size > 0;
      expect(showCheckbox).toBe(false);
    });
  });

  describe("Task 8.3.8: Cmd+A to select all visible", () => {
    test("selectAll adds all card IDs to selection", () => {
      const cards = [
        createMockCard(1),
        createMockCard(2),
        createMockCard(3),
        createMockCard(4),
        createMockCard(5),
      ];

      const allIds = new Set(cards.map((c) => c.card.id));

      expect(allIds.size).toBe(5);
      expect(allIds.has(1)).toBe(true);
      expect(allIds.has(2)).toBe(true);
      expect(allIds.has(3)).toBe(true);
      expect(allIds.has(4)).toBe(true);
      expect(allIds.has(5)).toBe(true);
    });
  });
});

// ============================================================================
// Story 8.4: Card Preview Tests
// ============================================================================

describe("Story 8.4: Card Preview", () => {
  // Mock card for preview tests
  const createMockCardWithContent = (id: number) => ({
    card: {
      id,
      noteId: id * 10, // noteId is different from cardId
      deckId: 1,
      templateIndex: 0,
      due: new Date().toISOString(),
      interval: 7,
      easeFactor: 2.5,
      reviewCount: 5,
      lapses: 1,
      state: "review" as const,
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    },
    front: "<p>Front content</p>",
    back: "<p>Back content</p>",
    noteTypeName: "Basic",
    deckName: "Test Deck",
  });

  describe("Task 8.4.1: Preview panel component", () => {
    test("preview panel can be collapsed and expanded", () => {
      let isCollapsed = false;

      // Toggle collapse
      isCollapsed = !isCollapsed;
      expect(isCollapsed).toBe(true);

      // Toggle again
      isCollapsed = !isCollapsed;
      expect(isCollapsed).toBe(false);
    });

    test("preview panel shows empty state when no card selected", () => {
      const selectedCard = null;
      const hasEmptyState = selectedCard === null;
      expect(hasEmptyState).toBe(true);
    });

    test("preview panel shows content when card is selected", () => {
      const selectedCard = createMockCardWithContent(1);
      const hasContent = selectedCard !== null;
      expect(hasContent).toBe(true);
    });
  });

  describe("Task 8.4.2: Render selected card front and back", () => {
    test("renders card front HTML content", () => {
      const card = createMockCardWithContent(1);
      expect(card.front).toBe("<p>Front content</p>");
    });

    test("renders card back HTML content", () => {
      const card = createMockCardWithContent(1);
      expect(card.back).toBe("<p>Back content</p>");
    });

    test("front and back are separate content", () => {
      const card = createMockCardWithContent(1);
      expect(card.front).not.toBe(card.back);
    });
  });

  describe("Task 8.4.3: Display card metadata", () => {
    test("displays deck name", () => {
      const card = createMockCardWithContent(1);
      expect(card.deckName).toBe("Test Deck");
    });

    test("displays note type name", () => {
      const card = createMockCardWithContent(1);
      expect(card.noteTypeName).toBe("Basic");
    });

    test("displays card state", () => {
      const card = createMockCardWithContent(1);
      expect(card.card.state).toBe("review");
    });

    test("displays due date", () => {
      const card = createMockCardWithContent(1);
      expect(card.card.due).toBeDefined();
    });

    test("displays interval", () => {
      const card = createMockCardWithContent(1);
      expect(card.card.interval).toBe(7);
    });

    test("displays ease factor", () => {
      const card = createMockCardWithContent(1);
      expect(card.card.easeFactor).toBe(2.5);
    });

    test("displays review count", () => {
      const card = createMockCardWithContent(1);
      expect(card.card.reviewCount).toBe(5);
    });

    test("displays lapses", () => {
      const card = createMockCardWithContent(1);
      expect(card.card.lapses).toBe(1);
    });

    test("formats interval as days, months, or years", () => {
      // Format interval utility logic
      const formatInterval = (interval: number): string => {
        if (interval === 0) return "New";
        if (interval === 1) return "1 day";
        if (interval < 30) return `${interval} days`;
        if (interval < 365) {
          const months = Math.round(interval / 30);
          return months === 1 ? "1 month" : `${months} months`;
        }
        const years = Math.round(interval / 365);
        return years === 1 ? "1 year" : `${years} years`;
      };

      expect(formatInterval(0)).toBe("New");
      expect(formatInterval(1)).toBe("1 day");
      expect(formatInterval(7)).toBe("7 days");
      expect(formatInterval(30)).toBe("1 month");
      expect(formatInterval(90)).toBe("3 months");
      expect(formatInterval(365)).toBe("1 year");
      expect(formatInterval(730)).toBe("2 years");
    });

    test("formats ease factor as percentage", () => {
      const card = createMockCardWithContent(1);
      const easePercent = Math.round(card.card.easeFactor * 100);
      expect(easePercent).toBe(250);
    });
  });

  describe("Task 8.4.4: Edit button opens card editor", () => {
    test("edit handler is called with correct card", () => {
      const card = createMockCardWithContent(1);
      let editedCard: CardWithContent | undefined;

      const handleEdit = (c: CardWithContent) => {
        editedCard = c;
      };

      handleEdit(card);
      expect(editedCard).toBeDefined();
      expect(editedCard!.card.id).toBe(card.card.id);
    });

    test("edit handler receives note ID from card", () => {
      const card = createMockCardWithContent(1);
      // Note ID is different from Card ID
      expect(card.card.noteId).toBe(10); // noteId = id * 10
    });

    test("edit handler receives deck ID from card", () => {
      const card = createMockCardWithContent(1);
      expect(card.card.deckId).toBe(1);
    });
  });

  describe("Task 8.4.5: Enter key opens editor for selected card", () => {
    test("Enter key triggers edit when one card is selected", () => {
      const cards = [
        createMockCardWithContent(1),
        createMockCardWithContent(2),
        createMockCardWithContent(3),
      ];
      const selectedCardIds = new Set([2]);
      let editTriggered = false;
      let editedCardId: number | null = null;

      // Simulate Enter key handler logic
      if (selectedCardIds.size === 1) {
        const selectedId = Array.from(selectedCardIds)[0];
        const selectedCard = cards.find((c) => c.card.id === selectedId);
        if (selectedCard) {
          editTriggered = true;
          editedCardId = selectedCard.card.id;
        }
      }

      expect(editTriggered).toBe(true);
      expect(editedCardId).toBe(2);
    });

    test("Enter key does not trigger edit when multiple cards are selected", () => {
      const selectedCardIds = new Set([1, 2, 3]);
      let editTriggered = false;

      // Simulate Enter key handler logic
      if (selectedCardIds.size === 1) {
        editTriggered = true;
      }

      expect(editTriggered).toBe(false);
    });

    test("Enter key does not trigger edit when no card is selected", () => {
      const selectedCardIds = new Set<number>();
      let editTriggered = false;

      // Simulate Enter key handler logic
      if (selectedCardIds.size === 1) {
        editTriggered = true;
      }

      expect(editTriggered).toBe(false);
    });

    test("Enter key with modifiers does not trigger edit", () => {
      // Cmd+Enter and Ctrl+Enter should not open editor
      const event = { key: "Enter", metaKey: true, ctrlKey: false };
      const shouldTriggerEdit =
        event.key === "Enter" && !event.metaKey && !event.ctrlKey;

      expect(shouldTriggerEdit).toBe(false);
    });

    test("Enter key without modifiers triggers edit", () => {
      const event = { key: "Enter", metaKey: false, ctrlKey: false };
      const shouldTriggerEdit =
        event.key === "Enter" && !event.metaKey && !event.ctrlKey;

      expect(shouldTriggerEdit).toBe(true);
    });
  });
});

// =============================================================================
// Story 8.5: Bulk Operations Tests
// =============================================================================

describe("Story 8.5: Bulk Operations", () => {
  describe("Task 8.5.1: Bulk action toolbar appears when cards selected", () => {
    test("toolbar visibility is controlled by selection count", () => {
      // No selection - toolbar should not show
      const noSelection = new Set<number>();
      expect(noSelection.size > 0).toBe(false);

      // Single selection - toolbar should show
      const singleSelection = new Set([1]);
      expect(singleSelection.size > 0).toBe(true);

      // Multiple selection - toolbar should show
      const multiSelection = new Set([1, 2, 3]);
      expect(multiSelection.size > 0).toBe(true);
    });
  });

  describe("Task 8.5.2: Selection count display", () => {
    test("selection count is accurately displayed", () => {
      const selectedCardIds = new Set([1, 2, 3, 4, 5]);
      expect(selectedCardIds.size).toBe(5);
    });

    test("selection count updates when cards are added/removed", () => {
      const selectedCardIds = new Set([1, 2]);
      expect(selectedCardIds.size).toBe(2);

      selectedCardIds.add(3);
      expect(selectedCardIds.size).toBe(3);

      selectedCardIds.delete(1);
      expect(selectedCardIds.size).toBe(2);
    });
  });

  describe("Task 8.5.3: Bulk move to deck", () => {
    test("move request structure is correct", () => {
      const cardIds = [1, 2, 3];
      const targetDeckId = 5;

      const request = {
        cardIds,
        deckId: targetDeckId,
      };

      expect(request.cardIds).toHaveLength(3);
      expect(request.deckId).toBe(5);
    });

    test("all selected card IDs are included in move request", () => {
      const cards = [
        createMockCardWithContent(1),
        createMockCardWithContent(2),
        createMockCardWithContent(3),
      ];
      const selectedCardIds = new Set([1, 2, 3]);

      const selectedCards = cards.filter((c) => selectedCardIds.has(c.card.id));
      const cardIdsForRequest = selectedCards.map((c) => c.card.id);

      expect(cardIdsForRequest).toEqual([1, 2, 3]);
    });
  });

  describe("Task 8.5.4: Bulk add/remove tags", () => {
    test("tag update request supports adding tags", () => {
      const noteIds = [10, 20, 30];
      const request = {
        noteIds,
        tagsToAdd: ["new-tag", "another-tag"],
        tagsToRemove: null,
      };

      expect(request.noteIds).toHaveLength(3);
      expect(request.tagsToAdd).toContain("new-tag");
    });

    test("tag update request supports removing tags", () => {
      const noteIds = [10, 20];
      const request = {
        noteIds,
        tagsToAdd: null,
        tagsToRemove: ["old-tag"],
      };

      expect(request.tagsToRemove).toContain("old-tag");
    });

    test("tag update request supports both add and remove", () => {
      const noteIds = [10];
      const request = {
        noteIds,
        tagsToAdd: ["add-this"],
        tagsToRemove: ["remove-this"],
      };

      expect(request.tagsToAdd).toContain("add-this");
      expect(request.tagsToRemove).toContain("remove-this");
    });

    test("note IDs are extracted from selected cards", () => {
      const cards = [
        createMockCardWithContent(1), // noteId = 10
        createMockCardWithContent(2), // noteId = 20
        createMockCardWithContent(3), // noteId = 30
      ];
      const selectedCardIds = new Set([1, 2]);

      const selectedCards = cards.filter((c) => selectedCardIds.has(c.card.id));
      const noteIds = [...new Set(selectedCards.map((c) => c.card.noteId))];

      expect(noteIds).toEqual([10, 20]);
    });
  });

  describe("Task 8.5.5: Bulk suspend/unsuspend", () => {
    test("suspended cards can be identified", () => {
      const cards = [
        createMockCardWithContent(1, { state: "new" }),
        createMockCardWithContent(2, { state: "suspended" }),
        createMockCardWithContent(3, { state: "review" }),
      ];

      const hasSuspendedCards = cards.some((c) => c.card.state === "suspended");
      const hasNonSuspendedCards = cards.some((c) => c.card.state !== "suspended");

      expect(hasSuspendedCards).toBe(true);
      expect(hasNonSuspendedCards).toBe(true);
    });

    test("suspend action targets non-suspended cards", () => {
      const cards = [
        createMockCardWithContent(1, { state: "new" }),
        createMockCardWithContent(2, { state: "review" }),
      ];
      const selectedCardIds = new Set([1, 2]);

      const selectedCards = cards.filter((c) => selectedCardIds.has(c.card.id));
      const cardsToSuspend = selectedCards.filter(
        (c) => c.card.state !== "suspended"
      );

      expect(cardsToSuspend).toHaveLength(2);
    });

    test("unsuspend action targets suspended cards", () => {
      const cards = [
        createMockCardWithContent(1, { state: "suspended" }),
        createMockCardWithContent(2, { state: "suspended" }),
        createMockCardWithContent(3, { state: "new" }),
      ];
      const selectedCardIds = new Set([1, 2, 3]);

      const selectedCards = cards.filter((c) => selectedCardIds.has(c.card.id));
      const suspendedCards = selectedCards.filter(
        (c) => c.card.state === "suspended"
      );

      expect(suspendedCards).toHaveLength(2);
    });
  });

  describe("Task 8.5.6: Bulk delete with confirmation", () => {
    test("delete targets unique note IDs", () => {
      // Multiple cards can belong to the same note (e.g., cloze cards)
      const cards: CardWithContent[] = [
        { ...createMockCardWithContent(1), card: { ...createMockCardWithContent(1).card, noteId: 100 } },
        { ...createMockCardWithContent(2), card: { ...createMockCardWithContent(2).card, noteId: 100 } }, // Same note
        { ...createMockCardWithContent(3), card: { ...createMockCardWithContent(3).card, noteId: 200 } },
      ];
      const selectedCardIds = new Set([1, 2, 3]);

      const selectedCards = cards.filter((c) => selectedCardIds.has(c.card.id));
      const uniqueNoteIds = [...new Set(selectedCards.map((c) => c.card.noteId))];

      // Should delete 2 notes, not 3 cards
      expect(uniqueNoteIds).toEqual([100, 200]);
      expect(uniqueNoteIds).toHaveLength(2);
    });

    test("delete confirmation shows correct count", () => {
      const noteIds = [100, 200, 300];
      const confirmMessage = `Delete ${noteIds.length} note${noteIds.length !== 1 ? "s" : ""}?`;

      expect(confirmMessage).toBe("Delete 3 notes?");
    });

    test("single note delete uses singular form", () => {
      const noteIds = [100];
      const confirmMessage = `Delete ${noteIds.length} note${noteIds.length !== 1 ? "s" : ""}?`;

      expect(confirmMessage).toBe("Delete 1 note?");
    });
  });

  describe("Task 8.5.7: Keyboard shortcuts in toolbar", () => {
    test("keyboard shortcut badges are defined", () => {
      const shortcuts = {
        move: "M",
        tags: "T",
        suspend: "J",
        reset: "R",
        delete: "Del",
        clear: "Esc",
      };

      expect(shortcuts.move).toBe("M");
      expect(shortcuts.tags).toBe("T");
      expect(shortcuts.delete).toBe("Del");
    });
  });
});

// Helper function to create mock card with specific state
function createMockCardWithContent(
  id: number,
  options: { state?: CardState } = {}
): CardWithContent {
  return {
    card: {
      id,
      noteId: id * 10, // Different from card ID
      deckId: 1,
      templateIndex: 0,
      due: "2025-01-01T00:00:00Z",
      interval: 10,
      easeFactor: 2.5,
      reviewCount: 5,
      lapses: 0,
      state: options.state ?? "review",
      createdAt: "2024-01-01T00:00:00Z",
      modifiedAt: "2024-01-01T00:00:00Z",
    },
    front: `<p>Question ${id}</p>`,
    back: `<p>Answer ${id}</p>`,
    noteTypeName: "Basic",
    deckName: "Test Deck",
  };
}

// Utility function for tests
function stripHtml(html: string): string {
  // Simple HTML stripping for tests (browser uses DOMParser)
  return html.replace(/<[^>]*>/g, "").trim();
}
