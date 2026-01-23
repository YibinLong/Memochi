// Command Palette Store Tests
// Tests for Story 11.2: Command Palette

import { describe, it, expect, beforeEach } from "vitest";
import {
  useCommandPaletteStore,
  fuzzyMatch,
  searchCommands,
  type Command,
} from "../stores/commandPaletteStore";

describe("Command Palette Store", () => {
  // Reset store before each test
  beforeEach(() => {
    useCommandPaletteStore.setState({
      isOpen: false,
      searchQuery: "",
      selectedIndex: 0,
      recentCommandIds: [],
    });
  });

  describe("open/close", () => {
    it("opens the palette", () => {
      const { open } = useCommandPaletteStore.getState();

      open();

      const { isOpen } = useCommandPaletteStore.getState();
      expect(isOpen).toBe(true);
    });

    it("closes the palette and resets state", () => {
      const { open, close, setSearchQuery, setSelectedIndex } = useCommandPaletteStore.getState();

      open();
      setSearchQuery("test");
      setSelectedIndex(5);
      close();

      const { isOpen, searchQuery, selectedIndex } = useCommandPaletteStore.getState();
      expect(isOpen).toBe(false);
      expect(searchQuery).toBe("");
      expect(selectedIndex).toBe(0);
    });
  });

  describe("search query", () => {
    it("sets search query", () => {
      const { setSearchQuery } = useCommandPaletteStore.getState();

      setSearchQuery("test query");

      const { searchQuery } = useCommandPaletteStore.getState();
      expect(searchQuery).toBe("test query");
    });

    it("resets selected index when search query changes", () => {
      const { setSearchQuery, setSelectedIndex } = useCommandPaletteStore.getState();

      setSelectedIndex(5);
      setSearchQuery("test");

      const { selectedIndex } = useCommandPaletteStore.getState();
      expect(selectedIndex).toBe(0);
    });
  });

  describe("selection navigation", () => {
    it("selects next item", () => {
      const { selectNext } = useCommandPaletteStore.getState();

      selectNext(10);

      const { selectedIndex } = useCommandPaletteStore.getState();
      expect(selectedIndex).toBe(1);
    });

    it("does not go past max index", () => {
      const { selectNext, setSelectedIndex } = useCommandPaletteStore.getState();

      setSelectedIndex(9);
      selectNext(9);

      const { selectedIndex } = useCommandPaletteStore.getState();
      expect(selectedIndex).toBe(9);
    });

    it("selects previous item", () => {
      const { selectPrevious, setSelectedIndex } = useCommandPaletteStore.getState();

      setSelectedIndex(5);
      selectPrevious();

      const { selectedIndex } = useCommandPaletteStore.getState();
      expect(selectedIndex).toBe(4);
    });

    it("does not go below 0", () => {
      const { selectPrevious } = useCommandPaletteStore.getState();

      selectPrevious();

      const { selectedIndex } = useCommandPaletteStore.getState();
      expect(selectedIndex).toBe(0);
    });

    it("sets selected index directly", () => {
      const { setSelectedIndex } = useCommandPaletteStore.getState();

      setSelectedIndex(7);

      const { selectedIndex } = useCommandPaletteStore.getState();
      expect(selectedIndex).toBe(7);
    });

    it("clamps negative index to 0", () => {
      const { setSelectedIndex } = useCommandPaletteStore.getState();

      setSelectedIndex(-5);

      const { selectedIndex } = useCommandPaletteStore.getState();
      expect(selectedIndex).toBe(0);
    });
  });

  describe("recent commands", () => {
    it("adds command to recent list", () => {
      const { addRecentCommand } = useCommandPaletteStore.getState();

      addRecentCommand("cmd-1");

      const { recentCommandIds } = useCommandPaletteStore.getState();
      expect(recentCommandIds).toContain("cmd-1");
    });

    it("moves recently used command to front", () => {
      const { addRecentCommand } = useCommandPaletteStore.getState();

      addRecentCommand("cmd-1");
      addRecentCommand("cmd-2");
      addRecentCommand("cmd-1"); // Use cmd-1 again

      const { recentCommandIds } = useCommandPaletteStore.getState();
      expect(recentCommandIds[0]).toBe("cmd-1");
      expect(recentCommandIds[1]).toBe("cmd-2");
      expect(recentCommandIds).toHaveLength(2);
    });

    it("limits recent commands to MAX_RECENT_COMMANDS (5)", () => {
      const { addRecentCommand } = useCommandPaletteStore.getState();

      for (let i = 0; i < 7; i++) {
        addRecentCommand(`cmd-${i}`);
      }

      const { recentCommandIds } = useCommandPaletteStore.getState();
      expect(recentCommandIds).toHaveLength(5);
      // Most recent should be first
      expect(recentCommandIds[0]).toBe("cmd-6");
    });
  });
});

describe("Fuzzy Match", () => {
  describe("exact match", () => {
    it("matches exact text", () => {
      const result = fuzzyMatch("Dashboard", "Dashboard");
      expect(result.matches).toBe(true);
      expect(result.score).toBe(1000);
    });

    it("matches exact text case-insensitively", () => {
      const result = fuzzyMatch("Dashboard", "dashboard");
      expect(result.matches).toBe(true);
      expect(result.score).toBe(1000);
    });
  });

  describe("prefix match", () => {
    it("matches prefix", () => {
      const result = fuzzyMatch("Dashboard", "Dash");
      expect(result.matches).toBe(true);
      expect(result.score).toBeGreaterThan(400);
    });
  });

  describe("contains match", () => {
    it("matches substring", () => {
      const result = fuzzyMatch("Go to Dashboard", "Dashboard");
      expect(result.matches).toBe(true);
      expect(result.score).toBeGreaterThan(100);
    });
  });

  describe("fuzzy match", () => {
    it("matches characters in order", () => {
      const result = fuzzyMatch("Dashboard", "dbd");
      expect(result.matches).toBe(true);
      expect(result.score).toBeGreaterThan(0);
    });

    it("does not match if all characters cannot be found in order", () => {
      const result = fuzzyMatch("Dashboard", "xyz");
      // None of these characters exist in "Dashboard"
      expect(result.matches).toBe(false);
    });

    it("gives bonus for consecutive matches", () => {
      // "dash" in "Dashboard" - d,a,s,h are all consecutive
      const result1 = fuzzyMatch("Dashboard", "dash");
      // "dbrd" requires more jumps - d, then skip to b, skip to r, skip to d
      const result2 = fuzzyMatch("Dashboard", "dbrd");
      expect(result1.score).toBeGreaterThan(result2.score);
    });

    it("gives bonus for word boundary matches", () => {
      const result = fuzzyMatch("Go to Dashboard", "gtd");
      expect(result.matches).toBe(true);
      // Should match "Go to Dashboard" with word boundary bonus
      expect(result.score).toBeGreaterThan(0);
    });
  });

  describe("empty pattern", () => {
    it("matches everything with empty pattern", () => {
      const result = fuzzyMatch("Anything", "");
      expect(result.matches).toBe(true);
      expect(result.score).toBe(0);
    });
  });
});

describe("Search Commands", () => {
  const sampleCommands: Command[] = [
    {
      id: "nav-dashboard",
      name: "Go to Dashboard",
      description: "View your decks",
      category: "navigation",
      keywords: ["home", "main"],
      action: () => {},
    },
    {
      id: "nav-browser",
      name: "Go to Browser",
      description: "Browse and search cards",
      category: "navigation",
      keywords: ["cards", "search"],
      action: () => {},
    },
    {
      id: "action-new",
      name: "New Card",
      description: "Create a new flashcard",
      category: "action",
      keywords: ["add", "create"],
      action: () => {},
    },
    {
      id: "deck-review",
      name: "Review: Japanese",
      description: "Start reviewing Japanese deck",
      category: "deck",
      keywords: ["study", "japanese"],
      action: () => {},
    },
  ];

  it("returns all commands for empty query", () => {
    const results = searchCommands(sampleCommands, "");
    expect(results).toHaveLength(sampleCommands.length);
  });

  it("filters commands by name", () => {
    const results = searchCommands(sampleCommands, "Dashboard");
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("nav-dashboard");
  });

  it("filters commands by description", () => {
    const results = searchCommands(sampleCommands, "flashcard");
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("action-new");
  });

  it("filters commands by keywords", () => {
    const results = searchCommands(sampleCommands, "home");
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("nav-dashboard");
  });

  it("filters commands by category", () => {
    const results = searchCommands(sampleCommands, "navigation");
    expect(results.length).toBeGreaterThanOrEqual(2);
    expect(results.every((c) => c.category === "navigation")).toBe(true);
  });

  it("returns empty array for no matches", () => {
    const results = searchCommands(sampleCommands, "xyz123");
    expect(results).toHaveLength(0);
  });

  it("sorts results by relevance", () => {
    const results = searchCommands(sampleCommands, "go");
    // "Go to Dashboard" and "Go to Browser" should be first
    expect(results[0].name.startsWith("Go")).toBe(true);
  });

  it("handles fuzzy matching", () => {
    const results = searchCommands(sampleCommands, "gtd");
    // Should match "Go to Dashboard"
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.some((c) => c.id === "nav-dashboard")).toBe(true);
  });
});
