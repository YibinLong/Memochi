// Zustand store for NoteType management

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type {
  NoteType,
  CreateNoteTypeRequest,
  UpdateNoteTypeRequest,
  FieldDefinition,
  CardTemplate,
} from "../types";

// Store state interface
interface NoteTypeState {
  noteTypes: NoteType[];
  selectedNoteType: NoteType | null;
  isLoading: boolean;
  error: string | null;
}

// Store actions interface
interface NoteTypeActions {
  // Fetch all note types
  fetchNoteTypes: () => Promise<void>;
  // Get a specific note type by ID
  getNoteType: (id: number) => Promise<NoteType | null>;
  // Create a new note type
  createNoteType: (request: CreateNoteTypeRequest) => Promise<number | null>;
  // Update an existing note type
  updateNoteType: (request: UpdateNoteTypeRequest) => Promise<boolean>;
  // Delete a note type
  deleteNoteType: (id: number) => Promise<boolean>;
  // Select a note type
  selectNoteType: (noteType: NoteType | null) => void;
  // Clear error
  clearError: () => void;
}

type NoteTypeStore = NoteTypeState & NoteTypeActions;

export const useNoteTypeStore = create<NoteTypeStore>()((set, get) => ({
  // Initial state
  noteTypes: [],
  selectedNoteType: null,
  isLoading: false,
  error: null,

  // Actions
  fetchNoteTypes: async () => {
    set({ isLoading: true, error: null });
    try {
      const noteTypes = await invoke<NoteType[]>("get_note_types");
      set({ noteTypes, isLoading: false });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
    }
  },

  getNoteType: async (id: number) => {
    try {
      const noteType = await invoke<NoteType | null>("get_note_type", { id });
      return noteType;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage });
      return null;
    }
  },

  createNoteType: async (request: CreateNoteTypeRequest) => {
    set({ isLoading: true, error: null });
    try {
      const id = await invoke<number>("create_note_type", { request });
      // Refresh the list
      await get().fetchNoteTypes();
      return id;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return null;
    }
  },

  updateNoteType: async (request: UpdateNoteTypeRequest) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("update_note_type", { request });
      // Refresh the list
      await get().fetchNoteTypes();
      // Update selected if it's the one being updated
      const { selectedNoteType } = get();
      if (selectedNoteType && selectedNoteType.id === request.id) {
        const updated = await get().getNoteType(request.id);
        if (updated) {
          set({ selectedNoteType: updated });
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

  deleteNoteType: async (id: number) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("delete_note_type", { id });
      // Refresh the list
      await get().fetchNoteTypes();
      // Clear selection if the deleted one was selected
      const { selectedNoteType } = get();
      if (selectedNoteType && selectedNoteType.id === id) {
        set({ selectedNoteType: null });
      }
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  selectNoteType: (noteType: NoteType | null) => {
    set({ selectedNoteType: noteType });
  },

  clearError: () => {
    set({ error: null });
  },
}));

// Helper functions for creating note types

/**
 * Creates a basic note type with Front and Back fields
 */
export function createBasicNoteTypeRequest(name: string): CreateNoteTypeRequest {
  const fields: FieldDefinition[] = [
    { name: "Front", ord: 0 },
    { name: "Back", ord: 1 },
  ];

  const templates: CardTemplate[] = [
    {
      name: "Card 1",
      qfmt: "{{Front}}",
      afmt: "{{FrontSide}}<hr id=answer>{{Back}}",
      ord: 0,
    },
  ];

  return {
    name,
    fields,
    templates,
    css: DEFAULT_CSS,
  };
}

/**
 * Creates a Basic (and reversed card) note type
 */
export function createReversedNoteTypeRequest(
  name: string
): CreateNoteTypeRequest {
  const fields: FieldDefinition[] = [
    { name: "Front", ord: 0 },
    { name: "Back", ord: 1 },
  ];

  const templates: CardTemplate[] = [
    {
      name: "Card 1",
      qfmt: "{{Front}}",
      afmt: "{{FrontSide}}<hr id=answer>{{Back}}",
      ord: 0,
    },
    {
      name: "Card 2",
      qfmt: "{{Back}}",
      afmt: "{{FrontSide}}<hr id=answer>{{Front}}",
      ord: 1,
    },
  ];

  return {
    name,
    fields,
    templates,
    css: DEFAULT_CSS,
  };
}

/**
 * Creates a Cloze note type
 */
export function createClozeNoteTypeRequest(name: string): CreateNoteTypeRequest {
  const fields: FieldDefinition[] = [
    { name: "Text", ord: 0 },
    { name: "Extra", ord: 1 },
  ];

  const templates: CardTemplate[] = [
    {
      name: "Cloze",
      qfmt: "{{cloze:Text}}",
      afmt: "{{cloze:Text}}<br>{{Extra}}",
      ord: 0,
    },
  ];

  return {
    name,
    fields,
    templates,
    css: DEFAULT_CSS,
  };
}

// Default CSS for note types (matches Rust defaults)
export const DEFAULT_CSS = `.card {
    font-family: arial;
    font-size: 20px;
    text-align: center;
    color: black;
    background-color: white;
}

.cloze {
    font-weight: bold;
    color: blue;
}

.nightMode .card {
    color: white;
    background-color: #2f2f2f;
}

.nightMode .cloze {
    color: lightblue;
}`;
