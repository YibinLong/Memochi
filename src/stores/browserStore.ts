// Zustand store for Browser state management

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { CardWithContent, CardState, SearchResponse } from "../types";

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
  fetchCardsByDeck: (deckId: number) => Promise<void>;

  // Selection
  selectCard: (cardId: number, multi?: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  toggleCardSelection: (cardId: number) => void;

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

  // Search cards
  searchCards: async (query: string, limit = 100) => {
    set({ isLoading: true, error: null, searchQuery: query });
    try {
      const response = await invoke<SearchResponse>("search_cards", {
        request: { query, limit },
      });
      set({
        cards: response.results,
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
      const cards = await invoke<CardWithContent[]>("get_cards_by_deck_with_content", {
        deckId,
      });
      set({
        cards,
        totalCards: cards.length,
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

  // Filter actions
  setSearchQuery: (query: string) => {
    set({ searchQuery: query });
  },

  setFilters: (filters: Partial<BrowserFilters>) => {
    const { filters: currentFilters } = get();
    set({ filters: { ...currentFilters, ...filters } });
  },

  clearFilters: () => {
    set({ filters: initialFilters });
  },

  // Sorting actions
  setSortField: (field: SortField) => {
    set({ sortField: field });
  },

  setSortOrder: (order: SortOrder) => {
    set({ sortOrder: order });
  },

  toggleSort: (field: SortField) => {
    const { sortField, sortOrder } = get();
    if (sortField === field) {
      // Toggle order if same field
      set({ sortOrder: sortOrder === "asc" ? "desc" : "asc" });
    } else {
      // New field, default to ascending
      set({ sortField: field, sortOrder: "asc" });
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
