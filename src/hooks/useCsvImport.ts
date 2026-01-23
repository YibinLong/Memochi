// CSV Import hook
// Handles CSV file import with field mapping and preview

import { useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useToastStore } from "../stores/toastStore";
import type {
  CsvPreviewResult,
  CsvConfigRequest,
  CsvImportRequest,
  CsvImportResult,
  DuplicateMode,
  Deck,
  NoteType,
  BackupResult,
} from "../types";

export interface CsvImportState {
  // File selection state
  filePath: string | null;

  // CSV configuration
  hasHeader: boolean;
  delimiter: string;

  // Preview data
  preview: CsvPreviewResult | null;
  isLoadingPreview: boolean;

  // Field mapping
  columnToField: number[];
  tagsColumn: number;

  // Import options
  deckId: number | null;
  noteTypeId: number | null;
  duplicateMode: DuplicateMode;
  duplicateFieldIndex: number;

  // Import status
  isImporting: boolean;
  importResult: CsvImportResult | null;
  error: string | null;
}

const initialState: CsvImportState = {
  filePath: null,
  hasHeader: true,
  delimiter: ",",
  preview: null,
  isLoadingPreview: false,
  columnToField: [],
  tagsColumn: -1,
  deckId: null,
  noteTypeId: null,
  duplicateMode: "skipDuplicates",
  duplicateFieldIndex: -1,
  isImporting: false,
  importResult: null,
  error: null,
};

export function useCsvImport() {
  const toast = useToastStore();
  const [state, setState] = useState<CsvImportState>(initialState);

  // Reset state to initial
  const reset = useCallback(() => {
    setState(initialState);
  }, []);

  // Select CSV file
  const selectFile = useCallback(async (): Promise<string | null> => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "CSV/TSV Files",
            extensions: ["csv", "tsv", "txt"],
          },
        ],
      });

      if (!selected) {
        return null;
      }

      const filePath = typeof selected === "string" ? selected : selected;
      setState((s) => ({ ...s, filePath, error: null }));
      return filePath;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      setState((s) => ({ ...s, error: errorMessage }));
      toast.error(`Failed to select file: ${errorMessage}`);
      return null;
    }
  }, [toast]);

  // Load CSV preview
  const loadPreview = useCallback(
    async (
      filePath: string,
      config?: Partial<CsvConfigRequest>
    ): Promise<CsvPreviewResult | null> => {
      setState((s) => ({ ...s, isLoadingPreview: true, error: null }));

      try {
        const csvConfig: CsvConfigRequest = {
          hasHeader: config?.hasHeader ?? state.hasHeader,
          delimiter: config?.delimiter ?? state.delimiter,
        };

        const preview = await invoke<CsvPreviewResult>("preview_csv", {
          path: filePath,
          config: csvConfig,
        });

        // Initialize column mapping based on headers
        const columnCount = preview.headers.length;
        const defaultMapping = Array(columnCount)
          .fill(0)
          .map((_, i) => (i < 2 ? i : -1)); // Map first two columns to fields, ignore rest

        setState((s) => ({
          ...s,
          preview,
          isLoadingPreview: false,
          delimiter: preview.detectedDelimiter,
          columnToField: defaultMapping,
        }));

        return preview;
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        setState((s) => ({
          ...s,
          isLoadingPreview: false,
          error: errorMessage,
        }));
        toast.error(`Failed to preview CSV: ${errorMessage}`);
        return null;
      }
    },
    [state.hasHeader, state.delimiter, toast]
  );

  // Update CSV configuration
  const updateConfig = useCallback(
    (config: Partial<{ hasHeader: boolean; delimiter: string }>) => {
      setState((s) => ({
        ...s,
        hasHeader: config.hasHeader ?? s.hasHeader,
        delimiter: config.delimiter ?? s.delimiter,
      }));
    },
    []
  );

  // Update field mapping for a column
  const setColumnMapping = useCallback(
    (columnIndex: number, fieldIndex: number) => {
      setState((s) => {
        const newMapping = [...s.columnToField];
        newMapping[columnIndex] = fieldIndex;
        return { ...s, columnToField: newMapping };
      });
    },
    []
  );

  // Set tags column
  const setTagsColumn = useCallback((columnIndex: number) => {
    setState((s) => ({ ...s, tagsColumn: columnIndex }));
  }, []);

  // Set target deck
  const setDeckId = useCallback((deckId: number) => {
    setState((s) => ({ ...s, deckId }));
  }, []);

  // Set note type
  const setNoteTypeId = useCallback((noteTypeId: number) => {
    setState((s) => ({ ...s, noteTypeId }));
  }, []);

  // Set duplicate mode
  const setDuplicateMode = useCallback((mode: DuplicateMode) => {
    setState((s) => ({ ...s, duplicateMode: mode }));
  }, []);

  // Set duplicate detection field
  const setDuplicateFieldIndex = useCallback((index: number) => {
    setState((s) => ({ ...s, duplicateFieldIndex: index }));
  }, []);

  // Perform the import
  const importCsv = useCallback(async (): Promise<CsvImportResult | null> => {
    // Validation
    if (!state.filePath) {
      toast.error("No file selected");
      return null;
    }

    if (state.deckId === null) {
      toast.error("Please select a target deck");
      return null;
    }

    if (state.noteTypeId === null) {
      toast.error("Please select a note type");
      return null;
    }

    setState((s) => ({ ...s, isImporting: true, error: null }));

    try {
      // Create backup before import
      await invoke<BackupResult>("backup_database");

      const request: CsvImportRequest = {
        path: state.filePath,
        config: {
          hasHeader: state.hasHeader,
          delimiter: state.delimiter,
        },
        mapping: {
          columnToField: state.columnToField,
          tagsColumn: state.tagsColumn,
        },
        deckId: state.deckId,
        noteTypeId: state.noteTypeId,
        duplicateMode: state.duplicateMode,
        duplicateFieldIndex: state.duplicateFieldIndex,
      };

      const result = await invoke<CsvImportResult>("import_csv", { request });

      setState((s) => ({
        ...s,
        isImporting: false,
        importResult: result,
      }));

      // Show success toast
      const count = result.notesImported;
      toast.success(
        `Imported ${count} note${count !== 1 ? "s" : ""} successfully`
      );

      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      setState((s) => ({
        ...s,
        isImporting: false,
        error: errorMessage,
      }));
      toast.error(`CSV import failed: ${errorMessage}`);
      return null;
    }
  }, [state, toast]);

  // Get available decks
  const getDecks = useCallback(async (): Promise<Deck[]> => {
    try {
      return await invoke<Deck[]>("get_decks");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      setState((s) => ({ ...s, error: errorMessage }));
      return [];
    }
  }, []);

  // Get available note types
  const getNoteTypes = useCallback(async (): Promise<NoteType[]> => {
    try {
      return await invoke<NoteType[]>("get_note_types");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      setState((s) => ({ ...s, error: errorMessage }));
      return [];
    }
  }, []);

  const clearError = useCallback(() => {
    setState((s) => ({ ...s, error: null }));
  }, []);

  const clearResult = useCallback(() => {
    setState((s) => ({ ...s, importResult: null }));
  }, []);

  return {
    ...state,
    reset,
    selectFile,
    loadPreview,
    updateConfig,
    setColumnMapping,
    setTagsColumn,
    setDeckId,
    setNoteTypeId,
    setDuplicateMode,
    setDuplicateFieldIndex,
    importCsv,
    getDecks,
    getNoteTypes,
    clearError,
    clearResult,
  };
}
