// Zustand store for Browser state management
// Story 8.2: Search and Filter

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { CardWithContent, CardState, SearchResponse, AdvancedSearchRequest } from "../types";

// Sort field options
export type SortField = "front" | "due" | "interval" | "ease" | "tags";
export type SortOrder = "asc" | "desc";

// Filter state
export interface BrowserFilters {
  deckIds: number[];
  states: CardState[];
  tags: string[];
}

// Store state interface
interface BrowserState {
  // Card data
  cards: CardWithContent[];
  totalCards: number;

  // Selection
  selectedCardIds: Set<number>;

  // Search and filters
  searchQuery: string;
  filters: BrowserFilters;

  // Sorting
  sortField: SortField;
  sortOrder: SortOrder;

  // Panel visibility
  isFilterPanelCollapsed: boolean;
  isPreviewPanelCollapsed: boolean;

  // Loading state
  isLoading: boolean;
  error: string | null;
}

// Store actions interface
interface BrowserActions {
  // Search and fetch
  searchCards: (query: string, limit?: number) => Promise<void>;
  advancedSearch: (request: AdvancedSearchRequest) => Promise<void>;
  fetchCardsByDeck: (deckId: number) => Promise<void>;
  applyFilters: () => Promise<void>;

  // Selection
  selectCard: (cardId: number, multi?: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  toggleCardSelection: (cardId: number) => void;

  // Keyboard navigation - Task 8.3.7
  selectNextCard: () => void;
  selectPreviousCard: () => void;
  getFocusedCardIndex: () => number;

  // Filters
  setSearchQuery: (query: string) => void;
  setFilters: (filters: Partial<BrowserFilters>) => void;
  clearFilters: () => void;

  // Sorting
  setSortField: (field: SortField) => void;
  setSortOrder: (order: SortOrder) => void;
  toggleSort: (field: SortField) => void;

  // Panel visibility
  toggleFilterPanel: () => void;
  togglePreviewPanel: () => void;
  setFilterPanelCollapsed: (collapsed: boolean) => void;
  setPreviewPanelCollapsed: (collapsed: boolean) => void;

  // Utilities
  getSelectedCards: () => CardWithContent[];
  clearError: () => void;
  reset: () => void;
}

type BrowserStore = BrowserState & BrowserActions;

const initialFilters: BrowserFilters = {
  deckIds: [],
  states: [],
  tags: [],
};

const initialState: BrowserState = {
  cards: [],
  totalCards: 0,
  selectedCardIds: new Set(),
  searchQuery: "",
  filters: initialFilters,
  sortField: "due",
  sortOrder: "asc",
  isFilterPanelCollapsed: false,
  isPreviewPanelCollapsed: false,
  isLoading: false,
  error: null,
};

export const useBrowserStore = create<BrowserStore>()((set, get) => ({
  ...initialState,

  // Search cards using simple search (supports Anki-style syntax)
  searchCards: async (query: string, limit = 100) => {
    set({ isLoading: true, error: null, searchQuery: query });
    try {
      const response = await invoke<SearchResponse>("search_cards", {
        request: { query, limit },
      });

      // Apply client-side sorting
      const sortedResults = sortCards(
        response.results,
        get().sortField,
        get().sortOrder
      );

      set({
        cards: sortedResults,
        totalCards: response.total,
        isLoading: false,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
    }
  },

  // Advanced search with separate filter parameters
  advancedSearch: async (request: AdvancedSearchRequest) => {
    set({ isLoading: true, error: null });
    try {
      const response = await invoke<SearchResponse>("advanced_search", {
        request,
      });

      // Apply client-side sorting
      const sortedResults = sortCards(
        response.results,
        get().sortField,
        get().sortOrder
      );

      set({
        cards: sortedResults,
        totalCards: response.total,
        isLoading: false,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
    }
  },

  // Fetch cards by deck
  fetchCardsByDeck: async (deckId: number) => {
    set({ isLoading: true, error: null });
    try {
      // Use advanced search with deck filter
      const response = await invoke<SearchResponse>("advanced_search", {
        request: {
          deck: String(deckId),
          limit: 500,
        },
      });

      // Apply client-side sorting
      const sortedResults = sortCards(
        response.results,
        get().sortField,
        get().sortOrder
      );

      set({
        cards: sortedResults,
        totalCards: response.total,
        isLoading: false,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
    }
  },

  // Apply current filters to search
  applyFilters: async () => {
    const { searchQuery, filters, sortField, sortOrder } = get();
    set({ isLoading: true, error: null });

    try {
      // Build search query with filter syntax
      let query = searchQuery;

      // Add state filters
      if (filters.states.length === 1) {
        const state = filters.states[0];
        query += ` is:${state === "review" ? "due" : state}`;
      }

      // Add tag filters
      for (const tag of filters.tags) {
        query += ` tag:${tag}`;
      }

      const response = await invoke<SearchResponse>("search_cards", {
        request: { query: query.trim(), limit: 500 },
      });

      // Client-side filter by deck IDs if any are selected
      let filteredResults = response.results;
      if (filters.deckIds.length > 0) {
        filteredResults = response.results.filter((card) =>
          filters.deckIds.includes(card.card.deckId)
        );
      }

      // Apply client-side sorting
      const sortedResults = sortCards(filteredResults, sortField, sortOrder);

      set({
        cards: sortedResults,
        totalCards: sortedResults.length,
        isLoading: false,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
    }
  },

  // Selection actions
  selectCard: (cardId: number, multi = false) => {
    const { selectedCardIds } = get();
    if (multi) {
      const newSet = new Set(selectedCardIds);
      if (newSet.has(cardId)) {
        newSet.delete(cardId);
      } else {
        newSet.add(cardId);
      }
      set({ selectedCardIds: newSet });
    } else {
      set({ selectedCardIds: new Set([cardId]) });
    }
  },

  selectAll: () => {
    const { cards } = get();
    const allIds = new Set(cards.map((c) => c.card.id));
    set({ selectedCardIds: allIds });
  },

  clearSelection: () => {
    set({ selectedCardIds: new Set() });
  },

  toggleCardSelection: (cardId: number) => {
    const { selectedCardIds } = get();
    const newSet = new Set(selectedCardIds);
    if (newSet.has(cardId)) {
      newSet.delete(cardId);
    } else {
      newSet.add(cardId);
    }
    set({ selectedCardIds: newSet });
  },

  // Keyboard navigation - Task 8.3.7
  selectNextCard: () => {
    const { cards } = get();
    if (cards.length === 0) return;

    // Find the index of the currently selected card (or -1 if none)
    const currentIndex = get().getFocusedCardIndex();

    // Select the next card (or first if none selected)
    const nextIndex = currentIndex < 0 ? 0 : Math.min(currentIndex + 1, cards.length - 1);
    const nextCard = cards[nextIndex];

    if (nextCard) {
      set({ selectedCardIds: new Set([nextCard.card.id]) });
    }
  },

  selectPreviousCard: () => {
    const { cards } = get();
    if (cards.length === 0) return;

    // Find the index of the currently selected card
    const currentIndex = get().getFocusedCardIndex();

    // Select the previous card (or last if none selected)
    const prevIndex = currentIndex < 0 ? cards.length - 1 : Math.max(currentIndex - 1, 0);
    const prevCard = cards[prevIndex];

    if (prevCard) {
      set({ selectedCardIds: new Set([prevCard.card.id]) });
    }
  },

  getFocusedCardIndex: () => {
    const { cards, selectedCardIds } = get();
    if (selectedCardIds.size === 0) return -1;

    // If multiple cards are selected, use the last one
    const selectedId = Array.from(selectedCardIds).pop();
    return cards.findIndex((c) => c.card.id === selectedId);
  },

  // Filter actions
  setSearchQuery: (query: string) => {
    set({ searchQuery: query });
  },

  setFilters: (filters: Partial<BrowserFilters>) => {
    const { filters: currentFilters } = get();
    const newFilters = { ...currentFilters, ...filters };
    set({ filters: newFilters });

    // Automatically apply filters when they change
    get().applyFilters();
  },

  clearFilters: () => {
    set({ filters: initialFilters });
  },

  // Sorting actions
  setSortField: (field: SortField) => {
    set({ sortField: field });
    // Re-sort current cards
    const { cards, sortOrder } = get();
    set({ cards: sortCards(cards, field, sortOrder) });
  },

  setSortOrder: (order: SortOrder) => {
    set({ sortOrder: order });
    // Re-sort current cards
    const { cards, sortField } = get();
    set({ cards: sortCards(cards, sortField, order) });
  },

  toggleSort: (field: SortField) => {
    const { sortField, sortOrder, cards } = get();
    if (sortField === field) {
      // Toggle order if same field
      const newOrder = sortOrder === "asc" ? "desc" : "asc";
      set({ sortOrder: newOrder, cards: sortCards(cards, field, newOrder) });
    } else {
      // New field, default to ascending
      set({ sortField: field, sortOrder: "asc", cards: sortCards(cards, field, "asc") });
    }
  },

  // Panel visibility actions
  toggleFilterPanel: () => {
    const { isFilterPanelCollapsed } = get();
    set({ isFilterPanelCollapsed: !isFilterPanelCollapsed });
  },

  togglePreviewPanel: () => {
    const { isPreviewPanelCollapsed } = get();
    set({ isPreviewPanelCollapsed: !isPreviewPanelCollapsed });
  },

  setFilterPanelCollapsed: (collapsed: boolean) => {
    set({ isFilterPanelCollapsed: collapsed });
  },

  setPreviewPanelCollapsed: (collapsed: boolean) => {
    set({ isPreviewPanelCollapsed: collapsed });
  },

  // Utilities
  getSelectedCards: () => {
    const { cards, selectedCardIds } = get();
    return cards.filter((c) => selectedCardIds.has(c.card.id));
  },

  clearError: () => {
    set({ error: null });
  },

  reset: () => {
    set(initialState);
  },
}));

// Helper function to sort cards
function sortCards(
  cards: CardWithContent[],
  field: SortField,
  order: SortOrder
): CardWithContent[] {
  const sorted = [...cards].sort((a, b) => {
    let comparison = 0;

    switch (field) {
      case "front":
        comparison = a.front.localeCompare(b.front);
        break;
      case "due":
        const aDate = a.card.due ? new Date(a.card.due).getTime() : 0;
        const bDate = b.card.due ? new Date(b.card.due).getTime() : 0;
        comparison = aDate - bDate;
        break;
      case "interval":
        comparison = a.card.interval - b.card.interval;
        break;
      case "ease":
        comparison = a.card.easeFactor - b.card.easeFactor;
        break;
      case "tags":
        // Note: tags are on the note, not directly accessible here
        // Using deck name as a fallback sort
        comparison = a.deckName.localeCompare(b.deckName);
        break;
    }

    return order === "asc" ? comparison : -comparison;
  });

  return sorted;
}
