// Command Palette Store
// Implements Story 11.2: Command Palette

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Command {
  id: string;
  name: string;
  description?: string;
  category: "navigation" | "action" | "deck" | "card";
  icon?: string;
  shortcut?: string;
  keywords?: string[]; // Additional search keywords
  action: () => void;
}

interface CommandPaletteState {
  isOpen: boolean;
  searchQuery: string;
  selectedIndex: number;
  recentCommandIds: string[];
}

interface CommandPaletteActions {
  open: () => void;
  close: () => void;
  setSearchQuery: (query: string) => void;
  setSelectedIndex: (index: number) => void;
  selectNext: (maxIndex: number) => void;
  selectPrevious: () => void;
  addRecentCommand: (commandId: string) => void;
}

// Maximum number of recent commands to remember
const MAX_RECENT_COMMANDS = 5;

export const useCommandPaletteStore = create<CommandPaletteState & CommandPaletteActions>()(
  persist(
    (set, get) => ({
      isOpen: false,
      searchQuery: "",
      selectedIndex: 0,
      recentCommandIds: [],

      open: () => {
        set({ isOpen: true, searchQuery: "", selectedIndex: 0 });
      },

      close: () => {
        set({ isOpen: false, searchQuery: "", selectedIndex: 0 });
      },

      setSearchQuery: (query: string) => {
        set({ searchQuery: query, selectedIndex: 0 });
      },

      setSelectedIndex: (index: number) => {
        set({ selectedIndex: Math.max(0, index) });
      },

      selectNext: (maxIndex: number) => {
        const { selectedIndex } = get();
        set({ selectedIndex: Math.min(selectedIndex + 1, maxIndex) });
      },

      selectPrevious: () => {
        const { selectedIndex } = get();
        set({ selectedIndex: Math.max(0, selectedIndex - 1) });
      },

      addRecentCommand: (commandId: string) => {
        const { recentCommandIds } = get();
        // Remove if already exists, then add to front
        const filtered = recentCommandIds.filter((id) => id !== commandId);
        const updated = [commandId, ...filtered].slice(0, MAX_RECENT_COMMANDS);
        set({ recentCommandIds: updated });
      },
    }),
    {
      name: "memochi-command-palette",
      partialize: (state) => ({
        recentCommandIds: state.recentCommandIds,
      }),
    }
  )
);

// Fuzzy search implementation
export function fuzzyMatch(text: string, pattern: string): { matches: boolean; score: number } {
  if (!pattern) return { matches: true, score: 0 };

  const textLower = text.toLowerCase();
  const patternLower = pattern.toLowerCase();

  // Exact match gets highest score
  if (textLower === patternLower) {
    return { matches: true, score: 1000 };
  }

  // Starts with pattern gets high score
  if (textLower.startsWith(patternLower)) {
    return { matches: true, score: 500 + (patternLower.length / textLower.length) * 100 };
  }

  // Contains pattern gets medium score
  if (textLower.includes(patternLower)) {
    return { matches: true, score: 200 + (patternLower.length / textLower.length) * 50 };
  }

  // Fuzzy matching: all characters in order
  let patternIndex = 0;
  let score = 0;
  let consecutiveMatches = 0;
  let lastMatchIndex = -1;

  for (let i = 0; i < textLower.length && patternIndex < patternLower.length; i++) {
    if (textLower[i] === patternLower[patternIndex]) {
      // Bonus for consecutive matches
      if (lastMatchIndex === i - 1) {
        consecutiveMatches++;
        score += consecutiveMatches * 10;
      } else {
        consecutiveMatches = 1;
        score += 5;
      }

      // Bonus for matches at word boundaries
      if (i === 0 || text[i - 1] === " " || text[i - 1] === ":") {
        score += 20;
      }

      lastMatchIndex = i;
      patternIndex++;
    }
  }

  // All pattern characters must be found
  const matches = patternIndex === patternLower.length;

  return { matches, score: matches ? score : 0 };
}

// Search commands with fuzzy matching
export function searchCommands(commands: Command[], query: string): Command[] {
  if (!query.trim()) {
    return commands;
  }

  const results = commands
    .map((command) => {
      // Search in name
      const nameMatch = fuzzyMatch(command.name, query);

      // Search in description
      const descMatch = command.description
        ? fuzzyMatch(command.description, query)
        : { matches: false, score: 0 };

      // Search in keywords
      const keywordScores = (command.keywords || []).map((kw) => fuzzyMatch(kw, query));
      const bestKeywordMatch = keywordScores.reduce(
        (best, curr) => (curr.score > best.score ? curr : best),
        { matches: false, score: 0 }
      );

      // Search in category
      const categoryMatch = fuzzyMatch(command.category, query);

      const matches = nameMatch.matches || descMatch.matches || bestKeywordMatch.matches || categoryMatch.matches;
      const score = Math.max(
        nameMatch.score * 2, // Name matches are most important
        descMatch.score,
        bestKeywordMatch.score * 1.5,
        categoryMatch.score * 0.5
      );

      return { command, matches, score };
    })
    .filter((result) => result.matches)
    .sort((a, b) => b.score - a.score)
    .map((result) => result.command);

  return results;
}
