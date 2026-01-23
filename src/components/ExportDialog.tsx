// Export dialog for APKG files

import { useState, useEffect } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import type { ExportResult, Deck } from "../types";

interface ExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onExport: (options: ExportOptions) => Promise<ExportResult | null>;
  onGetDecks: () => Promise<Deck[]>;
  isExporting: boolean;
  lastResult: ExportResult | null;
  error: string | null;
}

interface ExportOptions {
  deckIds?: number[];
  includeScheduling?: boolean;
  includeReviews?: boolean;
  includeMedia?: boolean;
}

export function ExportDialog({
  isOpen,
  onClose,
  onExport,
  onGetDecks,
  isExporting,
  lastResult,
  error,
}: ExportDialogProps) {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [selectedDeckIds, setSelectedDeckIds] = useState<number[]>([]);
  const [includeScheduling, setIncludeScheduling] = useState(true);
  const [includeReviews, setIncludeReviews] = useState(false);
  const [includeMedia, setIncludeMedia] = useState(true);
  const [showResult, setShowResult] = useState(false);
  const [isLoadingDecks, setIsLoadingDecks] = useState(false);

  // Load decks when dialog opens
  useEffect(() => {
    if (isOpen) {
      setIsLoadingDecks(true);
      onGetDecks()
        .then((loadedDecks) => {
          setDecks(loadedDecks);
          // Select all decks by default
          setSelectedDeckIds(loadedDecks.map((d) => d.id));
        })
        .finally(() => setIsLoadingDecks(false));
    }
  }, [isOpen, onGetDecks]);

  const handleExport = async () => {
    const options: ExportOptions = {
      deckIds: selectedDeckIds.length === decks.length ? undefined : selectedDeckIds,
      includeScheduling,
      includeReviews,
      includeMedia,
    };

    const result = await onExport(options);
    if (result) {
      setShowResult(true);
    }
  };

  const handleClose = () => {
    setShowResult(false);
    setSelectedDeckIds([]);
    onClose();
  };

  const toggleDeck = (deckId: number) => {
    setSelectedDeckIds((prev) =>
      prev.includes(deckId)
        ? prev.filter((id) => id !== deckId)
        : [...prev, deckId]
    );
  };

  const selectAllDecks = () => {
    setSelectedDeckIds(decks.map((d) => d.id));
  };

  const deselectAllDecks = () => {
    setSelectedDeckIds([]);
  };

  // Show export result
  if (showResult && lastResult) {
    return (
      <Modal isOpen={isOpen} onClose={handleClose} title="Export Complete">
        <div className="space-y-4">
          <div className="bg-[var(--success-bg)] border border-[var(--success)] rounded-lg p-4">
            <h3 className="text-body font-medium text-[var(--success)] mb-3">
              Successfully Exported
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <StatItem label="Note Types" value={lastResult.noteTypesExported} />
              <StatItem label="Decks" value={lastResult.decksExported} />
              <StatItem label="Notes" value={lastResult.notesExported} />
              <StatItem label="Cards" value={lastResult.cardsExported} />
              <StatItem label="Media Files" value={lastResult.mediaExported} />
              <StatItem label="Reviews" value={lastResult.reviewsExported} />
            </div>
            <div className="mt-3 pt-3 border-t border-[var(--success)] border-opacity-30">
              <span className="text-caption text-[var(--text-tertiary)]">File Size</span>
              <p className="font-mono text-body font-medium text-[var(--text-primary)]">
                {formatFileSize(lastResult.fileSizeBytes)}
              </p>
            </div>
          </div>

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

  // Show export options dialog
  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Export to APKG"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isExporting}>
            Cancel
          </Button>
          <Button
            onClick={handleExport}
            isLoading={isExporting}
            disabled={selectedDeckIds.length === 0}
          >
            {isExporting ? "Exporting..." : "Export"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Deck selection */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-body font-medium text-[var(--text-primary)]">
              Select Decks to Export
            </label>
            <div className="flex gap-2">
              <button
                className="text-caption text-[var(--brand-primary)] hover:underline"
                onClick={selectAllDecks}
              >
                Select All
              </button>
              <span className="text-caption text-[var(--text-tertiary)]">|</span>
              <button
                className="text-caption text-[var(--brand-primary)] hover:underline"
                onClick={deselectAllDecks}
              >
                Deselect All
              </button>
            </div>
          </div>

          <div className="border border-[var(--border-primary)] rounded-lg max-h-48 overflow-y-auto">
            {isLoadingDecks ? (
              <div className="p-4 text-center text-body-sm text-[var(--text-secondary)]">
                Loading decks...
              </div>
            ) : decks.length === 0 ? (
              <div className="p-4 text-center text-body-sm text-[var(--text-secondary)]">
                No decks found. Create a deck first.
              </div>
            ) : (
              <ul>
                {decks.map((deck) => (
                  <li
                    key={deck.id}
                    className="flex items-center gap-3 px-4 py-2 hover:bg-[var(--bg-hover)] cursor-pointer border-b border-[var(--border-primary)] last:border-b-0"
                    onClick={() => toggleDeck(deck.id)}
                  >
                    <input
                      type="checkbox"
                      checked={selectedDeckIds.includes(deck.id)}
                      onChange={() => toggleDeck(deck.id)}
                      className="w-4 h-4 rounded border-[var(--border-primary)]"
                    />
                    <span className="text-body text-[var(--text-primary)]">
                      {deck.name}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="mt-1 text-caption text-[var(--text-tertiary)]">
            {selectedDeckIds.length} of {decks.length} decks selected
          </p>
        </div>

        {/* Export options */}
        <div>
          <label className="text-body font-medium text-[var(--text-primary)] mb-3 block">
            Export Options
          </label>
          <div className="space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={includeScheduling}
                onChange={(e) => setIncludeScheduling(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--border-primary)]"
              />
              <div>
                <span className="text-body text-[var(--text-primary)]">
                  Include scheduling data
                </span>
                <p className="text-caption text-[var(--text-tertiary)]">
                  Due dates, intervals, and ease factors
                </p>
              </div>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={includeReviews}
                onChange={(e) => setIncludeReviews(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--border-primary)]"
              />
              <div>
                <span className="text-body text-[var(--text-primary)]">
                  Include review history
                </span>
                <p className="text-caption text-[var(--text-tertiary)]">
                  Past review logs for statistics
                </p>
              </div>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={includeMedia}
                onChange={(e) => setIncludeMedia(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--border-primary)]"
              />
              <div>
                <span className="text-body text-[var(--text-primary)]">
                  Include media files
                </span>
                <p className="text-caption text-[var(--text-tertiary)]">
                  Images and other media in cards
                </p>
              </div>
            </label>
          </div>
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

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
