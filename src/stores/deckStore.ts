// Zustand store for Deck management

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { Deck, CreateDeckRequest, UpdateDeckRequest } from "../types";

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
  // Create a new deck
  createDeck: (request: CreateDeckRequest) => Promise<number | null>;
  // Update an existing deck
  updateDeck: (request: UpdateDeckRequest) => Promise<boolean>;
  // Delete a deck
  deleteDeck: (id: number) => Promise<boolean>;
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

export const useDeckStore = create<DeckStore>()((set, get) => ({
  // Initial state
  decks: [],
  deckTree: [],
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
      const { selectedDeck } = get();
      if (selectedDeck && selectedDeck.id === id) {
        set({ selectedDeck: null });
      }
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  selectDeck: (deck: Deck | null) => {
    set({ selectedDeck: deck });
  },

  clearError: () => {
    set({ error: null });
  },
}));
