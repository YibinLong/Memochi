// Global keyboard shortcuts provider
// Story 10.2: Global Navigation and Keyboard Shortcuts - Tasks 10.2.3, 10.2.4
// Story 11.2: Command Palette - Task 11.2.5
// Story 11.3: CSV Import - Integration

import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { KeyboardShortcutsModal } from "./KeyboardShortcutsModal";
import { CommandPalette } from "./CommandPalette";
import { CsvImportDialog } from "./CsvImportDialog";
import { ImportDialog } from "./ImportDialog";
import { useCommandPaletteStore } from "../stores";
import { useImportExport } from "../hooks/useImportExport";

interface GlobalShortcutsContextValue {
  showShortcutsModal: () => void;
  hideShortcutsModal: () => void;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  openCsvImport: () => void;
  closeCsvImport: () => void;
  openApkgImport: () => void;
  closeApkgImport: () => void;
}

const GlobalShortcutsContext = createContext<GlobalShortcutsContextValue | null>(null);

export function useGlobalShortcuts() {
  const context = useContext(GlobalShortcutsContext);
  if (!context) {
    throw new Error("useGlobalShortcuts must be used within GlobalShortcutsProvider");
  }
  return context;
}

interface GlobalShortcutsProviderProps {
  children: React.ReactNode;
}

export function GlobalShortcutsProvider({ children }: GlobalShortcutsProviderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);
  const [isApkgImportOpen, setIsApkgImportOpen] = useState(false);

  // Command palette state from store
  const { open: openCommandPalette, close: closeCommandPalette } = useCommandPaletteStore();

  // Import/export hook for APKG
  const importExport = useImportExport();

  const showShortcutsModal = useCallback(() => {
    setIsShortcutsModalOpen(true);
  }, []);

  const hideShortcutsModal = useCallback(() => {
    setIsShortcutsModalOpen(false);
  }, []);

  const openCsvImport = useCallback(() => {
    setIsCsvImportOpen(true);
  }, []);

  const closeCsvImport = useCallback(() => {
    setIsCsvImportOpen(false);
  }, []);

  const openApkgImport = useCallback(() => {
    setIsApkgImportOpen(true);
  }, []);

  const closeApkgImport = useCallback(() => {
    setIsApkgImportOpen(false);
  }, []);

  // Check if we're on a review page (shortcuts are handled locally there)
  const isReviewPage = location.pathname.startsWith("/review");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle shortcuts when typing in inputs
      const activeElement = document.activeElement;
      const isInputActive =
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        activeElement instanceof HTMLSelectElement;

      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const modKey = isMac ? e.metaKey : e.ctrlKey;

      // Always allow ? to show shortcuts help
      if (e.key === "?" && !isInputActive) {
        e.preventDefault();
        setIsShortcutsModalOpen(true);
        return;
      }

      // Skip navigation shortcuts during review session (handled by Review component)
      if (isReviewPage) {
        // Allow Escape to exit review
        if (e.key === "Escape" && !isInputActive) {
          e.preventDefault();
          navigate("/");
        }
        return;
      }

      // Handle global shortcuts
      if (!isInputActive) {
        // Number keys for navigation (only on non-review pages)
        if (e.key === "1" && !modKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          navigate("/");
          return;
        }

        if (e.key === "2" && !modKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          navigate("/browser");
          return;
        }

        if (e.key === "3" && !modKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          navigate("/statistics");
          return;
        }

        // Escape to go back (on non-home pages)
        if (e.key === "Escape") {
          e.preventDefault();
          if (location.pathname !== "/") {
            navigate("/");
          }
          return;
        }
      }

      // Cmd+K to open command palette
      if (modKey && e.key === "k") {
        e.preventDefault();
        openCommandPalette();
        return;
      }

      // Cmd+F to focus search (works even in inputs for some contexts)
      if (modKey && e.key === "f") {
        // Let the Browser page handle this
        if (location.pathname.startsWith("/browser")) {
          return;
        }
        // Navigate to browser with search focus
        e.preventDefault();
        navigate("/browser");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate, location.pathname, isReviewPage, openCommandPalette]);

  const contextValue: GlobalShortcutsContextValue = {
    showShortcutsModal,
    hideShortcutsModal,
    openCommandPalette,
    closeCommandPalette,
    openCsvImport,
    closeCsvImport,
    openApkgImport,
    closeApkgImport,
  };

  return (
    <GlobalShortcutsContext.Provider value={contextValue}>
      {children}
      <KeyboardShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={hideShortcutsModal}
      />
      <CommandPalette
        onShowKeyboardShortcuts={showShortcutsModal}
        onImportCsv={openCsvImport}
        onImportApkg={openApkgImport}
      />
      <CsvImportDialog
        isOpen={isCsvImportOpen}
        onClose={closeCsvImport}
      />
      <ImportDialog
        isOpen={isApkgImportOpen}
        onClose={closeApkgImport}
        onImport={importExport.importApkg}
        isImporting={importExport.isImporting}
        lastResult={importExport.lastImportResult}
        lastBackup={importExport.lastBackupResult}
        error={importExport.error}
      />
    </GlobalShortcutsContext.Provider>
  );
}
