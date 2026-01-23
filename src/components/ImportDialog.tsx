// Import dialog for APKG files

import { useState } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import type { ImportResult, BackupResult } from "../types";

interface ImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: () => Promise<ImportResult | null>;
  isImporting: boolean;
  lastResult: ImportResult | null;
  lastBackup: BackupResult | null;
  error: string | null;
}

export function ImportDialog({
  isOpen,
  onClose,
  onImport,
  isImporting,
  lastResult,
  lastBackup,
  error,
}: ImportDialogProps) {
  const [showResult, setShowResult] = useState(false);

  const handleImport = async () => {
    const result = await onImport();
    if (result) {
      setShowResult(true);
    }
  };

  const handleClose = () => {
    setShowResult(false);
    onClose();
  };

  // Show import result summary
  if (showResult && lastResult) {
    return (
      <Modal isOpen={isOpen} onClose={handleClose} title="Import Complete">
        <div className="space-y-4">
          {/* Success stats */}
          <div className="bg-[var(--success-bg)] border border-[var(--success)] rounded-lg p-4">
            <h3 className="text-body font-medium text-[var(--success)] mb-3">
              Successfully Imported
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <StatItem label="Note Types" value={lastResult.noteTypesImported} />
              <StatItem label="Decks" value={lastResult.decksImported} />
              <StatItem label="Notes" value={lastResult.notesImported} />
              <StatItem label="Cards" value={lastResult.cardsImported} />
              <StatItem label="Media Files" value={lastResult.mediaImported} />
              <StatItem label="Reviews" value={lastResult.reviewsImported} />
            </div>
          </div>

          {/* Backup info */}
          {lastBackup && (
            <div className="bg-[var(--info-bg)] border border-[var(--info)] rounded-lg p-4">
              <h3 className="text-body font-medium text-[var(--info)] mb-2">
                Backup Created
              </h3>
              <p className="text-body-sm text-[var(--text-secondary)]">
                A backup of your database was created before import:
              </p>
              <p className="text-caption font-mono text-[var(--text-tertiary)] mt-1 break-all">
                {lastBackup.path}
              </p>
            </div>
          )}

          {/* Warnings */}
          {lastResult.warnings.length > 0 && (
            <div className="bg-[var(--warning-bg)] border border-[var(--warning)] rounded-lg p-4">
              <h3 className="text-body font-medium text-[var(--warning)] mb-2">
                Warnings ({lastResult.warnings.length})
              </h3>
              <ul className="text-body-sm text-[var(--text-secondary)] space-y-1 max-h-32 overflow-y-auto">
                {lastResult.warnings.map((warning, i) => (
                  <li key={i}>- {warning}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Errors */}
          {lastResult.errors.length > 0 && (
            <div className="bg-[var(--error-bg)] border border-[var(--error)] rounded-lg p-4">
              <h3 className="text-body font-medium text-[var(--error)] mb-2">
                Errors ({lastResult.errors.length})
              </h3>
              <ul className="text-body-sm text-[var(--text-secondary)] space-y-1 max-h-32 overflow-y-auto">
                {lastResult.errors.map((err, i) => (
                  <li key={i}>- {err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={handleClose}>Done</Button>
        </div>
      </Modal>
    );
  }

  // Show import dialog
  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import APKG"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isImporting}>
            Cancel
          </Button>
          <Button onClick={handleImport} isLoading={isImporting}>
            {isImporting ? "Importing..." : "Select File & Import"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-body text-[var(--text-secondary)]">
          Import an Anki deck package (.apkg) file. This will add all cards,
          notes, decks, and media to your collection.
        </p>

        <div className="bg-[var(--bg-secondary)] rounded-lg p-4">
          <h3 className="text-body font-medium text-[var(--text-primary)] mb-2">
            What will be imported:
          </h3>
          <ul className="text-body-sm text-[var(--text-secondary)] space-y-1">
            <li>- All decks and their hierarchy</li>
            <li>- All notes with their content and fields</li>
            <li>- All cards with scheduling data</li>
            <li>- Note types (templates)</li>
            <li>- Media files (images)</li>
            <li>- Review history</li>
          </ul>
        </div>

        <div className="bg-[var(--info-bg)] border border-[var(--info)] rounded-lg p-4">
          <p className="text-body-sm text-[var(--info)]">
            <strong>Note:</strong> A backup of your current database will be
            created automatically before importing.
          </p>
        </div>

        {error && (
          <div className="bg-[var(--error-bg)] border border-[var(--error)] rounded-lg p-4">
            <p className="text-body-sm text-[var(--error)]">{error}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function StatItem({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <span className="text-caption text-[var(--text-tertiary)]">{label}</span>
      <p className="font-mono text-body font-medium text-[var(--text-primary)]">
        {value.toLocaleString()}
      </p>
    </div>
  );
}
