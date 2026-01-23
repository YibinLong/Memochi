// CSV Import Dialog
// Multi-step dialog for importing CSV files with field mapping

import { useState, useEffect, useMemo } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { useCsvImport } from "../hooks/useCsvImport";
import type { Deck, NoteType, DuplicateMode, CsvImportResult } from "../types";

interface CsvImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
}

type Step = "select" | "mapping" | "options" | "importing" | "result";

export function CsvImportDialog({
  isOpen,
  onClose,
  onComplete,
}: CsvImportDialogProps) {
  const csv = useCsvImport();
  const [step, setStep] = useState<Step>("select");
  const [decks, setDecks] = useState<Deck[]>([]);
  const [noteTypes, setNoteTypes] = useState<NoteType[]>([]);

  // Load decks and note types when dialog opens
  useEffect(() => {
    if (isOpen) {
      csv.getDecks().then(setDecks);
      csv.getNoteTypes().then(setNoteTypes);
    }
  }, [isOpen, csv]);

  // Reset when dialog closes
  useEffect(() => {
    if (!isOpen) {
      csv.reset();
      setStep("select");
    }
  }, [isOpen, csv]);

  // Handle file selection
  const handleSelectFile = async () => {
    const path = await csv.selectFile();
    if (path) {
      const preview = await csv.loadPreview(path);
      if (preview) {
        setStep("mapping");
      }
    }
  };

  // Handle config change and reload preview
  const handleConfigChange = async (config: {
    hasHeader?: boolean;
    delimiter?: string;
  }) => {
    csv.updateConfig(config);
    if (csv.filePath) {
      await csv.loadPreview(csv.filePath, {
        hasHeader: config.hasHeader ?? csv.hasHeader,
        delimiter: config.delimiter ?? csv.delimiter,
      });
    }
  };

  // Handle import
  const handleImport = async () => {
    setStep("importing");
    const result = await csv.importCsv();
    if (result) {
      setStep("result");
    } else {
      setStep("options");
    }
  };

  // Handle close
  const handleClose = () => {
    if (step === "result") {
      onComplete?.();
    }
    onClose();
  };

  // Selected note type
  const selectedNoteType = useMemo(() => {
    return noteTypes.find((nt) => nt.id === csv.noteTypeId);
  }, [noteTypes, csv.noteTypeId]);

  // Render step content
  const renderContent = () => {
    switch (step) {
      case "select":
        return <SelectFileStep onSelect={handleSelectFile} />;

      case "mapping":
        return (
          <FieldMappingStep
            preview={csv.preview}
            noteTypes={noteTypes}
            selectedNoteTypeId={csv.noteTypeId}
            columnToField={csv.columnToField}
            tagsColumn={csv.tagsColumn}
            hasHeader={csv.hasHeader}
            delimiter={csv.delimiter}
            isLoadingPreview={csv.isLoadingPreview}
            onNoteTypeChange={csv.setNoteTypeId}
            onColumnMappingChange={csv.setColumnMapping}
            onTagsColumnChange={csv.setTagsColumn}
            onConfigChange={handleConfigChange}
          />
        );

      case "options":
        return (
          <ImportOptionsStep
            decks={decks}
            selectedDeckId={csv.deckId}
            duplicateMode={csv.duplicateMode}
            duplicateFieldIndex={csv.duplicateFieldIndex}
            noteTypeFields={selectedNoteType?.fields || []}
            onDeckChange={csv.setDeckId}
            onDuplicateModeChange={csv.setDuplicateMode}
            onDuplicateFieldChange={csv.setDuplicateFieldIndex}
            error={csv.error}
          />
        );

      case "importing":
        return <ImportingStep />;

      case "result":
        return <ResultStep result={csv.importResult} />;
    }
  };

  // Render footer buttons
  const renderFooter = () => {
    switch (step) {
      case "select":
        return (
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
        );

      case "mapping":
        return (
          <>
            <Button variant="secondary" onClick={() => setStep("select")}>
              Back
            </Button>
            <Button
              onClick={() => setStep("options")}
              disabled={csv.noteTypeId === null}
            >
              Next
            </Button>
          </>
        );

      case "options":
        return (
          <>
            <Button variant="secondary" onClick={() => setStep("mapping")}>
              Back
            </Button>
            <Button
              onClick={handleImport}
              disabled={csv.deckId === null || csv.isImporting}
            >
              Import
            </Button>
          </>
        );

      case "importing":
        return null;

      case "result":
        return <Button onClick={handleClose}>Done</Button>;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={step === "importing" ? () => {} : handleClose}
      title={getStepTitle(step)}
      footer={renderFooter()}
      maxWidth="lg"
    >
      {renderContent()}
    </Modal>
  );
}

function getStepTitle(step: Step): string {
  switch (step) {
    case "select":
      return "Import CSV";
    case "mapping":
      return "Map Fields";
    case "options":
      return "Import Options";
    case "importing":
      return "Importing...";
    case "result":
      return "Import Complete";
  }
}

// Step 1: Select File
function SelectFileStep({ onSelect }: { onSelect: () => void }) {
  return (
    <div className="space-y-4">
      <p className="text-body text-[var(--text-secondary)]">
        Import cards from a CSV (comma-separated) or TSV (tab-separated) file.
      </p>

      <div className="bg-[var(--bg-secondary)] rounded-lg p-4">
        <h3 className="text-body font-medium text-[var(--text-primary)] mb-2">
          Expected format:
        </h3>
        <ul className="text-body-sm text-[var(--text-secondary)] space-y-1">
          <li>- First row should contain column headers</li>
          <li>- Each row represents one note (card)</li>
          <li>- Fields can be mapped to note type fields</li>
          <li>- Tags can be comma-separated in a single column</li>
        </ul>
      </div>

      <div className="flex justify-center py-4">
        <Button onClick={onSelect} size="lg">
          Select CSV File
        </Button>
      </div>
    </div>
  );
}

// Step 2: Field Mapping
interface FieldMappingStepProps {
  preview: {
    headers: string[];
    previewRows: string[][];
    totalRows: number;
    detectedDelimiter: string;
  } | null;
  noteTypes: NoteType[];
  selectedNoteTypeId: number | null;
  columnToField: number[];
  tagsColumn: number;
  hasHeader: boolean;
  delimiter: string;
  isLoadingPreview: boolean;
  onNoteTypeChange: (id: number) => void;
  onColumnMappingChange: (columnIndex: number, fieldIndex: number) => void;
  onTagsColumnChange: (columnIndex: number) => void;
  onConfigChange: (config: { hasHeader?: boolean; delimiter?: string }) => void;
}

function FieldMappingStep({
  preview,
  noteTypes,
  selectedNoteTypeId,
  columnToField,
  tagsColumn,
  hasHeader,
  delimiter,
  isLoadingPreview,
  onNoteTypeChange,
  onColumnMappingChange,
  onTagsColumnChange,
  onConfigChange,
}: FieldMappingStepProps) {
  const selectedNoteType = noteTypes.find((nt) => nt.id === selectedNoteTypeId);

  if (isLoadingPreview) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin h-8 w-8 border-2 border-[var(--primary)] border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!preview) {
    return <p className="text-body text-[var(--text-secondary)]">No preview available</p>;
  }

  return (
    <div className="space-y-4">
      {/* CSV Config */}
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={hasHeader}
            onChange={(e) => onConfigChange({ hasHeader: e.target.checked })}
            className="rounded border-[var(--border)] bg-[var(--bg-primary)]"
          />
          <span className="text-body-sm text-[var(--text-secondary)]">
            First row is header
          </span>
        </label>

        <div className="flex items-center gap-2">
          <span className="text-body-sm text-[var(--text-secondary)]">Delimiter:</span>
          <select
            value={delimiter}
            onChange={(e) => onConfigChange({ delimiter: e.target.value })}
            className="px-2 py-1 text-body-sm bg-[var(--bg-secondary)] border border-[var(--border)] rounded"
          >
            <option value=",">Comma (,)</option>
            <option value="	">Tab</option>
            <option value=";">Semicolon (;)</option>
          </select>
        </div>
      </div>

      {/* Note Type Selection */}
      <div>
        <label className="block text-body-sm font-medium text-[var(--text-primary)] mb-1">
          Note Type
        </label>
        <select
          value={selectedNoteTypeId ?? ""}
          onChange={(e) => onNoteTypeChange(Number(e.target.value))}
          className="w-full px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-lg text-body"
        >
          <option value="">Select a note type...</option>
          {noteTypes.map((nt) => (
            <option key={nt.id} value={nt.id}>
              {nt.name} ({nt.fields.length} fields)
            </option>
          ))}
        </select>
      </div>

      {/* Preview Table with Mapping */}
      <div className="border border-[var(--border)] rounded-lg overflow-hidden">
        <div className="bg-[var(--bg-secondary)] px-3 py-2 border-b border-[var(--border)]">
          <span className="text-body-sm text-[var(--text-secondary)]">
            Preview ({preview.totalRows} rows total)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-body-sm">
            <thead>
              {/* Column headers */}
              <tr className="bg-[var(--bg-tertiary)]">
                {preview.headers.map((header, i) => (
                  <th
                    key={i}
                    className="px-3 py-2 text-left font-medium text-[var(--text-primary)] border-b border-[var(--border)]"
                  >
                    {header}
                  </th>
                ))}
              </tr>

              {/* Field mapping row */}
              <tr className="bg-[var(--bg-secondary)]">
                {preview.headers.map((_, colIdx) => (
                  <th key={colIdx} className="px-2 py-2 border-b border-[var(--border)]">
                    <select
                      value={
                        tagsColumn === colIdx
                          ? "tags"
                          : columnToField[colIdx] ?? -1
                      }
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === "tags") {
                          onTagsColumnChange(colIdx);
                          onColumnMappingChange(colIdx, -1);
                        } else if (value === "-1") {
                          if (tagsColumn === colIdx) {
                            onTagsColumnChange(-1);
                          }
                          onColumnMappingChange(colIdx, -1);
                        } else {
                          if (tagsColumn === colIdx) {
                            onTagsColumnChange(-1);
                          }
                          onColumnMappingChange(colIdx, Number(value));
                        }
                      }}
                      className="w-full px-2 py-1 text-caption bg-[var(--bg-primary)] border border-[var(--border)] rounded"
                    >
                      <option value="-1">Ignore</option>
                      {selectedNoteType?.fields.map((field, fieldIdx) => (
                        <option key={field.name} value={fieldIdx}>
                          {field.name}
                        </option>
                      ))}
                      <option value="tags">Tags</option>
                    </select>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {preview.previewRows.slice(0, 5).map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className={
                    rowIdx % 2 === 0
                      ? "bg-[var(--bg-primary)]"
                      : "bg-[var(--bg-secondary)]"
                  }
                >
                  {row.map((cell, cellIdx) => (
                    <td
                      key={cellIdx}
                      className="px-3 py-2 text-[var(--text-secondary)] max-w-[200px] truncate"
                      title={cell}
                    >
                      {cell || <span className="text-[var(--text-tertiary)]">(empty)</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mapping summary */}
      {selectedNoteType && (
        <div className="bg-[var(--info-bg)] border border-[var(--info)] rounded-lg p-3">
          <p className="text-body-sm text-[var(--info)]">
            <strong>Mapped fields:</strong>{" "}
            {columnToField.filter((f) => f >= 0).length} of{" "}
            {selectedNoteType.fields.length}
            {tagsColumn >= 0 && " + Tags column"}
          </p>
        </div>
      )}
    </div>
  );
}

// Step 3: Import Options
interface ImportOptionsStepProps {
  decks: Deck[];
  selectedDeckId: number | null;
  duplicateMode: DuplicateMode;
  duplicateFieldIndex: number;
  noteTypeFields: { name: string; ord: number }[];
  onDeckChange: (id: number) => void;
  onDuplicateModeChange: (mode: DuplicateMode) => void;
  onDuplicateFieldChange: (index: number) => void;
  error: string | null;
}

function ImportOptionsStep({
  decks,
  selectedDeckId,
  duplicateMode,
  duplicateFieldIndex,
  noteTypeFields,
  onDeckChange,
  onDuplicateModeChange,
  onDuplicateFieldChange,
  error,
}: ImportOptionsStepProps) {
  return (
    <div className="space-y-4">
      {/* Target Deck */}
      <div>
        <label className="block text-body-sm font-medium text-[var(--text-primary)] mb-1">
          Target Deck
        </label>
        <select
          value={selectedDeckId ?? ""}
          onChange={(e) => onDeckChange(Number(e.target.value))}
          className="w-full px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-lg text-body"
        >
          <option value="">Select a deck...</option>
          {decks.map((deck) => (
            <option key={deck.id} value={deck.id}>
              {deck.name}
            </option>
          ))}
        </select>
      </div>

      {/* Duplicate Handling */}
      <div>
        <label className="block text-body-sm font-medium text-[var(--text-primary)] mb-2">
          Duplicate Handling
        </label>
        <div className="space-y-2">
          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="duplicateMode"
              value="skipDuplicates"
              checked={duplicateMode === "skipDuplicates"}
              onChange={() => onDuplicateModeChange("skipDuplicates")}
              className="mt-1"
            />
            <div>
              <span className="text-body-sm text-[var(--text-primary)]">
                Skip duplicates
              </span>
              <p className="text-caption text-[var(--text-tertiary)]">
                Skip rows that match existing notes
              </p>
            </div>
          </label>

          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="duplicateMode"
              value="updateExisting"
              checked={duplicateMode === "updateExisting"}
              onChange={() => onDuplicateModeChange("updateExisting")}
              className="mt-1"
            />
            <div>
              <span className="text-body-sm text-[var(--text-primary)]">
                Update existing
              </span>
              <p className="text-caption text-[var(--text-tertiary)]">
                Update existing notes with new values
              </p>
            </div>
          </label>

          <label className="flex items-start gap-2">
            <input
              type="radio"
              name="duplicateMode"
              value="importAll"
              checked={duplicateMode === "importAll"}
              onChange={() => onDuplicateModeChange("importAll")}
              className="mt-1"
            />
            <div>
              <span className="text-body-sm text-[var(--text-primary)]">
                Import all
              </span>
              <p className="text-caption text-[var(--text-tertiary)]">
                Import all rows, even if duplicates exist
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Duplicate Detection Field */}
      {duplicateMode !== "importAll" && noteTypeFields.length > 0 && (
        <div>
          <label className="block text-body-sm font-medium text-[var(--text-primary)] mb-1">
            Match duplicates by
          </label>
          <select
            value={duplicateFieldIndex}
            onChange={(e) => onDuplicateFieldChange(Number(e.target.value))}
            className="w-full px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border)] rounded-lg text-body"
          >
            <option value="-1">First field</option>
            {noteTypeFields.map((field, idx) => (
              <option key={field.name} value={idx}>
                {field.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Backup notice */}
      <div className="bg-[var(--info-bg)] border border-[var(--info)] rounded-lg p-4">
        <p className="text-body-sm text-[var(--info)]">
          <strong>Note:</strong> A backup of your database will be created
          automatically before importing.
        </p>
      </div>

      {/* Error display */}
      {error && (
        <div className="bg-[var(--error-bg)] border border-[var(--error)] rounded-lg p-4">
          <p className="text-body-sm text-[var(--error)]">{error}</p>
        </div>
      )}
    </div>
  );
}

// Step 4: Importing
function ImportingStep() {
  return (
    <div className="flex flex-col items-center justify-center py-8">
      <div className="animate-spin h-12 w-12 border-3 border-[var(--primary)] border-t-transparent rounded-full mb-4" />
      <p className="text-body text-[var(--text-secondary)]">
        Importing cards...
      </p>
      <p className="text-caption text-[var(--text-tertiary)]">
        Please wait, this may take a moment for large files.
      </p>
    </div>
  );
}

// Step 5: Result
function ResultStep({ result }: { result: CsvImportResult | null }) {
  if (!result) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Success stats */}
      <div className="bg-[var(--success-bg)] border border-[var(--success)] rounded-lg p-4">
        <h3 className="text-body font-medium text-[var(--success)] mb-3">
          Import Summary
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <StatItem label="Notes Imported" value={result.notesImported} />
          <StatItem label="Cards Created" value={result.cardsCreated} />
          <StatItem label="Notes Skipped" value={result.notesSkipped} />
          <StatItem label="Notes Updated" value={result.notesUpdated} />
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="bg-[var(--warning-bg)] border border-[var(--warning)] rounded-lg p-4">
          <h3 className="text-body font-medium text-[var(--warning)] mb-2">
            Warnings ({result.warnings.length})
          </h3>
          <ul className="text-body-sm text-[var(--text-secondary)] space-y-1 max-h-32 overflow-y-auto">
            {result.warnings.slice(0, 10).map((warning, i) => (
              <li key={i}>- {warning}</li>
            ))}
            {result.warnings.length > 10 && (
              <li className="text-[var(--text-tertiary)]">
                ... and {result.warnings.length - 10} more
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Errors */}
      {result.errors.length > 0 && (
        <div className="bg-[var(--error-bg)] border border-[var(--error)] rounded-lg p-4">
          <h3 className="text-body font-medium text-[var(--error)] mb-2">
            Errors ({result.errors.length})
          </h3>
          <ul className="text-body-sm text-[var(--text-secondary)] space-y-1 max-h-32 overflow-y-auto">
            {result.errors.slice(0, 10).map((err, i) => (
              <li key={i}>- {err}</li>
            ))}
            {result.errors.length > 10 && (
              <li className="text-[var(--text-tertiary)]">
                ... and {result.errors.length - 10} more
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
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
