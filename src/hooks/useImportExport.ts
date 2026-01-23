// Import/Export hooks for APKG files
// Updated with toast notifications for Story 10.3

import { useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { useToastStore } from "../stores/toastStore";
import type {
  ImportResult,
  ExportResult,
  ExportRequest,
  BackupResult,
  Deck,
} from "../types";

export interface ImportExportState {
  isImporting: boolean;
  isExporting: boolean;
  isBacking: boolean;
  error: string | null;
  lastImportResult: ImportResult | null;
  lastExportResult: ExportResult | null;
  lastBackupResult: BackupResult | null;
}

export function useImportExport() {
  const toast = useToastStore();
  const [state, setState] = useState<ImportExportState>({
    isImporting: false,
    isExporting: false,
    isBacking: false,
    error: null,
    lastImportResult: null,
    lastExportResult: null,
    lastBackupResult: null,
  });

  // Open file dialog and import APKG
  const importApkg = useCallback(async (): Promise<ImportResult | null> => {
    setState((s) => ({ ...s, isImporting: true, error: null }));

    try {
      // Open file dialog
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "Anki Package",
            extensions: ["apkg"],
          },
        ],
      });

      if (!selected) {
        setState((s) => ({ ...s, isImporting: false }));
        return null;
      }

      const filePath = typeof selected === "string" ? selected : selected;

      // Create backup before import
      const backupResult = await invoke<BackupResult>("backup_database");
      setState((s) => ({ ...s, lastBackupResult: backupResult }));

      // Perform import
      const result = await invoke<ImportResult>("import_apkg", {
        path: filePath,
      });

      setState((s) => ({
        ...s,
        isImporting: false,
        lastImportResult: result,
      }));

      // Show success toast
      const cardCount = result.notesImported || 0;
      toast.success(`Imported ${cardCount} note${cardCount !== 1 ? "s" : ""} successfully`);

      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      setState((s) => ({
        ...s,
        isImporting: false,
        error: errorMessage,
      }));
      toast.error(`Import failed: ${errorMessage}`);
      return null;
    }
  }, [toast]);

  // Export decks to APKG
  const exportApkg = useCallback(
    async (options?: {
      deckIds?: number[];
      includeScheduling?: boolean;
      includeReviews?: boolean;
      includeMedia?: boolean;
    }): Promise<ExportResult | null> => {
      setState((s) => ({ ...s, isExporting: true, error: null }));

      try {
        // Open save dialog
        const filePath = await save({
          filters: [
            {
              name: "Anki Package",
              extensions: ["apkg"],
            },
          ],
          defaultPath: "export.apkg",
        });

        if (!filePath) {
          setState((s) => ({ ...s, isExporting: false }));
          return null;
        }

        const request: ExportRequest = {
          path: filePath,
          deckIds: options?.deckIds,
          includeScheduling: options?.includeScheduling ?? true,
          includeReviews: options?.includeReviews ?? false,
          includeMedia: options?.includeMedia ?? true,
        };

        const result = await invoke<ExportResult>("export_apkg", { request });

        setState((s) => ({
          ...s,
          isExporting: false,
          lastExportResult: result,
        }));

        // Show success toast
        const cardCount = result.cardsExported || 0;
        toast.success(`Exported ${cardCount} card${cardCount !== 1 ? "s" : ""} successfully`);

        return result;
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        setState((s) => ({
          ...s,
          isExporting: false,
          error: errorMessage,
        }));
        toast.error(`Export failed: ${errorMessage}`);
        return null;
      }
    },
    [toast]
  );

  // Create database backup
  const createBackup = useCallback(async (): Promise<BackupResult | null> => {
    setState((s) => ({ ...s, isBacking: true, error: null }));

    try {
      const result = await invoke<BackupResult>("backup_database");
      setState((s) => ({
        ...s,
        isBacking: false,
        lastBackupResult: result,
      }));
      toast.success("Backup created successfully");
      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      setState((s) => ({
        ...s,
        isBacking: false,
        error: errorMessage,
      }));
      toast.error(`Backup failed: ${errorMessage}`);
      return null;
    }
  }, [toast]);

  // List available backups
  const listBackups = useCallback(async (): Promise<BackupResult[]> => {
    try {
      return await invoke<BackupResult[]>("list_backups");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      setState((s) => ({ ...s, error: errorMessage }));
      return [];
    }
  }, []);

  // Restore from backup
  const restoreBackup = useCallback(
    async (backupPath: string): Promise<boolean> => {
      setState((s) => ({ ...s, error: null }));

      try {
        await invoke("restore_backup", { backupPath });
        toast.success("Backup restored successfully");
        return true;
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        setState((s) => ({ ...s, error: errorMessage }));
        toast.error(`Restore failed: ${errorMessage}`);
        return false;
      }
    },
    [toast]
  );

  // Get available decks for export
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

  const clearError = useCallback(() => {
    setState((s) => ({ ...s, error: null }));
  }, []);

  const clearResults = useCallback(() => {
    setState((s) => ({
      ...s,
      lastImportResult: null,
      lastExportResult: null,
      lastBackupResult: null,
    }));
  }, []);

  return {
    ...state,
    importApkg,
    exportApkg,
    createBackup,
    listBackups,
    restoreBackup,
    getDecks,
    clearError,
    clearResults,
  };
}
