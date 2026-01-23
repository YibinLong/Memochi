import { useState } from "react";
import { ImportDialog, ExportDialog, Button } from "./components";
import { useImportExport } from "./hooks/useImportExport";

function App() {
  const [showImport, setShowImport] = useState(false);
  const [showExport, setShowExport] = useState(false);

  const {
    isImporting,
    isExporting,
    error,
    lastImportResult,
    lastExportResult,
    lastBackupResult,
    importApkg,
    exportApkg,
    getDecks,
    clearError,
  } = useImportExport();

  const handleCloseImport = () => {
    setShowImport(false);
    clearError();
  };

  const handleCloseExport = () => {
    setShowExport(false);
    clearError();
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center p-8">
      <div className="text-center mb-12">
        <h1 className="text-display-lg text-[var(--text-primary)] mb-4">
          Memochi
        </h1>
        <p className="text-body text-[var(--text-secondary)]">
          A modern, keyboard-first spaced repetition flashcard app
        </p>
      </div>

      <div className="flex gap-4">
        <Button
          variant="primary"
          onClick={() => setShowImport(true)}
          leftIcon={
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
          }
        >
          Import APKG
        </Button>

        <Button
          variant="secondary"
          onClick={() => setShowExport(true)}
          leftIcon={
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
          }
        >
          Export APKG
        </Button>
      </div>

      {/* Import Dialog */}
      <ImportDialog
        isOpen={showImport}
        onClose={handleCloseImport}
        onImport={importApkg}
        isImporting={isImporting}
        lastResult={lastImportResult}
        lastBackup={lastBackupResult}
        error={error}
      />

      {/* Export Dialog */}
      <ExportDialog
        isOpen={showExport}
        onClose={handleCloseExport}
        onExport={exportApkg}
        onGetDecks={getDecks}
        isExporting={isExporting}
        lastResult={lastExportResult}
        error={error}
      />
    </div>
  );
}

export default App;
