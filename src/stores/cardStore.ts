// Zustand store for Card and Note management

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type {
  Card,
  Note,
  CreateNoteRequest,
  UpdateNoteRequest,
  CreateNoteResponse,
} from "../types";

// Store state interface
interface CardState {
  cards: Card[];
  notes: Note[];
  selectedCard: Card | null;
  selectedNote: Note | null;
  isLoading: boolean;
  error: string | null;
}

// Store actions interface
interface CardActions {
  // Fetch cards by note
  getCardsByNote: (noteId: number) => Promise<Card[]>;
  // Get a specific note by ID
  getNote: (id: number) => Promise<Note | null>;
  // Get notes by deck
  getNotesByDeck: (deckId: number) => Promise<Note[]>;
  // Create a new note (which generates cards)
  createNote: (request: CreateNoteRequest) => Promise<CreateNoteResponse | null>;
  // Update an existing note
  updateNote: (request: UpdateNoteRequest) => Promise<boolean>;
  // Delete a note (and its cards)
  deleteNote: (id: number) => Promise<boolean>;
  // Select a card
  selectCard: (card: Card | null) => void;
  // Select a note
  selectNote: (note: Note | null) => void;
  // Clear error
  clearError: () => void;
}

type CardStore = CardState & CardActions;

export const useCardStore = create<CardStore>()((set, get) => ({
  // Initial state
  cards: [],
  notes: [],
  selectedCard: null,
  selectedNote: null,
  isLoading: false,
  error: null,

  // Actions
  getCardsByNote: async (noteId: number) => {
    try {
      const cards = await invoke<Card[]>("get_cards_by_note", { noteId });
      return cards;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage });
      return [];
    }
  },

  getNote: async (id: number) => {
    try {
      const note = await invoke<Note | null>("get_note", { id });
      return note;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage });
      return null;
    }
  },

  getNotesByDeck: async (deckId: number) => {
    set({ isLoading: true, error: null });
    try {
      const notes = await invoke<Note[]>("get_notes_by_deck", { deckId });
      set({ notes, isLoading: false });
      return notes;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return [];
    }
  },

  createNote: async (request: CreateNoteRequest) => {
    set({ isLoading: true, error: null });
    try {
      const response = await invoke<CreateNoteResponse>("create_note", { request });
      set({ isLoading: false });
      return response;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return null;
    }
  },

  updateNote: async (request: UpdateNoteRequest) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("update_note", { request });
      set({ isLoading: false });
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  deleteNote: async (id: number) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("delete_note", { id });
      // Clear selection if deleted note was selected
      const { selectedNote } = get();
      if (selectedNote && selectedNote.id === id) {
        set({ selectedNote: null, selectedCard: null });
      }
      set({ isLoading: false });
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  selectCard: (card: Card | null) => {
    set({ selectedCard: card });
  },

  selectNote: (note: Note | null) => {
    set({ selectedNote: note });
  },

  clearError: () => {
    set({ error: null });
  },
}));
