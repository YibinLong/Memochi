// Zustand store for Deck management

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type {
  Deck,
  DeckStats,
  CreateDeckRequest,
  UpdateDeckRequest,
  RenameDeckRequest,
  DeleteDeckRequest,
  BulkMoveCardsRequest,
} from "../types";

// Hierarchical deck node for tree display
export interface DeckTreeNode {
  deck: Deck;
  children: DeckTreeNode[];
  depth: number;
}

// Store state interface
interface DeckState {
  decks: Deck[];
  deckTree: DeckTreeNode[];
  deckStats: Map<number, DeckStats>;
  selectedDeck: Deck | null;
  isLoading: boolean;
  error: string | null;
}

// Store actions interface
interface DeckActions {
  // Fetch all decks
  fetchDecks: () => Promise<void>;
  // Get a specific deck by ID
  getDeck: (id: number) => Promise<Deck | null>;
  // Get deck statistics
  getDeckStats: (deckId: number) => Promise<DeckStats | null>;
  // Get recursive deck statistics (includes children)
  getDeckStatsRecursive: (deckName: string) => Promise<DeckStats | null>;
  // Get child deck names
  getChildDecks: (parentName: string) => Promise<string[]>;
  // Create a new deck
  createDeck: (request: CreateDeckRequest) => Promise<number | null>;
  // Update an existing deck
  updateDeck: (request: UpdateDeckRequest) => Promise<boolean>;
  // Delete a deck (simple)
  deleteDeck: (id: number) => Promise<boolean>;
  // Rename a deck and cascade to children
  renameDeck: (request: RenameDeckRequest) => Promise<number>;
  // Delete a deck with options (reassign cards, delete children)
  deleteDeckWithOptions: (request: DeleteDeckRequest) => Promise<[number, number]>;
  // Move multiple cards to a deck
  bulkMoveCards: (request: BulkMoveCardsRequest) => Promise<number>;
  // Select a deck
  selectDeck: (deck: Deck | null) => void;
  // Clear error
  clearError: () => void;
}

type DeckStore = DeckState & DeckActions;

/**
 * Build a hierarchical tree structure from flat deck list
 * Decks use "::" as separator for hierarchy (e.g., "Languages::Japanese::Vocab")
 */
function buildDeckTree(decks: Deck[]): DeckTreeNode[] {
  // Sort decks by name for consistent ordering
  const sortedDecks = [...decks].sort((a, b) => a.name.localeCompare(b.name));

  // Create a map of deck names to their nodes
  const nodeMap = new Map<string, DeckTreeNode>();
  const rootNodes: DeckTreeNode[] = [];

  for (const deck of sortedDecks) {
    const parts = deck.name.split("::");
    const depth = parts.length - 1;

    const node: DeckTreeNode = {
      deck,
      children: [],
      depth,
    };

    nodeMap.set(deck.name, node);

    if (depth === 0) {
      // Top-level deck
      rootNodes.push(node);
    } else {
      // Find parent by reconstructing parent name
      const parentName = parts.slice(0, -1).join("::");
      const parentNode = nodeMap.get(parentName);

      if (parentNode) {
        parentNode.children.push(node);
      } else {
        // Parent doesn't exist as a real deck, add to root
        // This handles cases where intermediate decks don't exist
        rootNodes.push(node);
      }
    }
  }

  return rootNodes;
}

/**
 * Flatten deck tree for dropdown display with indentation info
 */
export function flattenDeckTree(nodes: DeckTreeNode[], result: DeckTreeNode[] = []): DeckTreeNode[] {
  for (const node of nodes) {
    result.push(node);
    if (node.children.length > 0) {
      flattenDeckTree(node.children, result);
    }
  }
  return result;
}

/**
 * Get the display name (last part) of a hierarchical deck name
 */
export function getDeckDisplayName(deckName: string): string {
  const parts = deckName.split("::");
  return parts[parts.length - 1] ?? deckName;
}

/**
 * Get the parent deck name, or null if top-level
 */
export function getParentDeckName(deckName: string): string | null {
  const parts = deckName.split("::");
  if (parts.length <= 1) return null;
  return parts.slice(0, -1).join("::");
}

/**
 * Check if a deck is a child of another deck
 */
export function isChildOf(childName: string, parentName: string): boolean {
  return childName.startsWith(parentName + "::");
}

export const useDeckStore = create<DeckStore>()((set, get) => ({
  // Initial state
  decks: [],
  deckTree: [],
  deckStats: new Map(),
  selectedDeck: null,
  isLoading: false,
  error: null,

  // Actions
  fetchDecks: async () => {
    set({ isLoading: true, error: null });
    try {
      const decks = await invoke<Deck[]>("get_decks");
      const deckTree = buildDeckTree(decks);
      set({ decks, deckTree, isLoading: false });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
    }
  },

  getDeck: async (id: number) => {
    const { decks } = get();
    // Try to find in cache first
    const cached = decks.find((d) => d.id === id);
    if (cached) return cached;

    // Otherwise fetch fresh
    try {
      await get().fetchDecks();
      const { decks: freshDecks } = get();
      return freshDecks.find((d) => d.id === id) || null;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage });
      return null;
    }
  },

  getDeckStats: async (deckId: number) => {
    try {
      const stats = await invoke<DeckStats>("get_deck_stats", { deckId });
      const { deckStats } = get();
      const newStats = new Map(deckStats);
      newStats.set(deckId, stats);
      set({ deckStats: newStats });
      return stats;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage });
      return null;
    }
  },

  getDeckStatsRecursive: async (deckName: string) => {
    try {
      const stats = await invoke<DeckStats>("get_deck_stats_recursive", { deckName });
      const { deckStats } = get();
      const newStats = new Map(deckStats);
      newStats.set(stats.deckId, stats);
      set({ deckStats: newStats });
      return stats;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage });
      return null;
    }
  },

  getChildDecks: async (parentName: string) => {
    try {
      return await invoke<string[]>("get_child_decks", { parentName });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage });
      return [];
    }
  },

  createDeck: async (request: CreateDeckRequest) => {
    set({ isLoading: true, error: null });
    try {
      const id = await invoke<number>("create_deck", { request });
      // Refresh the list
      await get().fetchDecks();
      return id;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return null;
    }
  },

  updateDeck: async (request: UpdateDeckRequest) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("update_deck", { request });
      // Refresh the list
      await get().fetchDecks();
      // Update selected if it's the one being updated
      const { selectedDeck } = get();
      if (selectedDeck && selectedDeck.id === request.id) {
        const updated = get().decks.find((d) => d.id === request.id);
        if (updated) {
          set({ selectedDeck: updated });
        }
      }
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  deleteDeck: async (id: number) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("delete_deck", { id });
      // Refresh the list
      await get().fetchDecks();
      // Clear selection if the deleted one was selected
      const { selectedDeck, deckStats } = get();
      if (selectedDeck && selectedDeck.id === id) {
        set({ selectedDeck: null });
      }
      // Remove stats for deleted deck
      const newStats = new Map(deckStats);
      newStats.delete(id);
      set({ deckStats: newStats });
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  renameDeck: async (request: RenameDeckRequest) => {
    set({ isLoading: true, error: null });
    try {
      const count = await invoke<number>("rename_deck", { request });
      // Refresh the list
      await get().fetchDecks();
      // Update selected if it was renamed
      const { selectedDeck } = get();
      if (selectedDeck && selectedDeck.id === request.id) {
        const updated = get().decks.find((d) => d.id === request.id);
        if (updated) {
          set({ selectedDeck: updated });
        }
      }
      return count;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return 0;
    }
  },

  deleteDeckWithOptions: async (request: DeleteDeckRequest) => {
    set({ isLoading: true, error: null });
    try {
      const result = await invoke<[number, number]>("delete_deck_with_options", { request });
      // Refresh the list
      await get().fetchDecks();
      // Clear selection if the deleted one was selected
      const { selectedDeck, deckStats } = get();
      if (selectedDeck && selectedDeck.id === request.id) {
        set({ selectedDeck: null });
      }
      // Remove stats for deleted deck
      const newStats = new Map(deckStats);
      newStats.delete(request.id);
      set({ deckStats: newStats });
      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return [0, 0];
    }
  },

  bulkMoveCards: async (request: BulkMoveCardsRequest) => {
    set({ isLoading: true, error: null });
    try {
      const count = await invoke<number>("bulk_move_cards", { request });
      // Refresh deck stats as card counts may have changed
      set({ isLoading: false, deckStats: new Map() });
      return count;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return 0;
    }
  },

  selectDeck: (deck: Deck | null) => {
    set({ selectedDeck: deck });
  },

  clearError: () => {
    set({ error: null });
  },
}));
