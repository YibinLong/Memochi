// Card Editor modal component for creating and editing cards

import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { TagInput } from "./TagInput";
import { RichTextToolbar, handleRichTextShortcut } from "./RichTextToolbar";
import { useNoteTypeStore, useDeckStore, useCardStore, flattenDeckTree } from "../stores";
import type { Note, CreateNoteRequest, UpdateNoteRequest } from "../types";

interface CardEditorProps {
  isOpen: boolean;
  onClose: () => void;
  note?: Note | null; // null = creating new
  initialDeckId?: number;
  initialNoteTypeId?: number;
  onSaveSuccess?: () => void;
}

export function CardEditor({
  isOpen,
  onClose,
  note,
  initialDeckId,
  initialNoteTypeId,
  onSaveSuccess,
}: CardEditorProps) {
  // Stores
  const { noteTypes, fetchNoteTypes } = useNoteTypeStore();
  const { decks, deckTree, fetchDecks } = useDeckStore();
  const { createNote, updateNote } = useCardStore();

  // Form state
  const [selectedNoteTypeId, setSelectedNoteTypeId] = useState<number | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null);
  const [fieldValues, setFieldValues] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFieldIndex, setActiveFieldIndex] = useState(0);

  // Refs for field inputs
  const fieldRefs = useRef<(HTMLTextAreaElement | null)[]>([]);

  // Get selected note type
  const selectedNoteType = noteTypes.find((nt) => nt.id === selectedNoteTypeId) || null;

  // Get all existing tags for autocomplete
  const [allTags, setAllTags] = useState<string[]>([]);

  // Flatten deck tree for dropdown
  const flatDecks = flattenDeckTree(deckTree);

  // Load data on mount
  useEffect(() => {
    if (isOpen) {
      fetchNoteTypes();
      fetchDecks();
      loadExistingTags();
    }
  }, [isOpen, fetchNoteTypes, fetchDecks]);

  // Load existing tags for autocomplete
  const loadExistingTags = async () => {
    try {
      // Get unique tags from all notes (simplified - in real app would have dedicated endpoint)
      // For now, we'll use a placeholder
      setAllTags([
        "vocabulary",
        "grammar",
        "reading",
        "listening",
        "speaking",
        "writing",
        "important",
        "difficult",
        "review",
      ]);
    } catch (err) {
      console.error("Failed to load tags:", err);
    }
  };

  // Initialize form when opening or when note changes
  useEffect(() => {
    if (isOpen) {
      if (note) {
        // Editing existing note
        setSelectedNoteTypeId(note.noteTypeId);
        setFieldValues([...note.fields]);
        setTags([...note.tags]);
        // Note doesn't store deckId directly, need to get from associated card
        // For simplicity, use initialDeckId if provided
        setSelectedDeckId(initialDeckId || null);
      } else {
        // Creating new note
        const defaultNoteType = initialNoteTypeId ?? (noteTypes.length > 0 ? noteTypes[0]?.id ?? null : null);
        const defaultDeck = initialDeckId ?? (decks.length > 0 ? decks[0]?.id ?? null : null);
        setSelectedNoteTypeId(defaultNoteType);
        setSelectedDeckId(defaultDeck);
        setFieldValues([]);
        setTags([]);
      }
      setError(null);
      setActiveFieldIndex(0);
    }
  }, [isOpen, note, noteTypes, decks, initialDeckId, initialNoteTypeId]);

  // Update field values when note type changes
  useEffect(() => {
    if (selectedNoteType && !note) {
      // Only reset for new notes
      const newFields = selectedNoteType.fields.map(() => "");
      setFieldValues(newFields);
    }
  }, [selectedNoteType, note]);

  // Handle field value change
  const handleFieldChange = useCallback((index: number, value: string) => {
    setFieldValues((prev) => {
      const newValues = [...prev];
      newValues[index] = value;
      return newValues;
    });
  }, []);

  // Handle keyboard shortcuts in field inputs
  const handleFieldKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>, fieldIndex: number) => {
      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const modKey = isMac ? e.metaKey : e.ctrlKey;

      // Handle rich text shortcuts
      const handled = handleRichTextShortcut(
        e,
        fieldValues[fieldIndex] || "",
        (newValue) => handleFieldChange(fieldIndex, newValue)
      );
      if (handled) return;

      // Cmd+Enter to save
      if (modKey && e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSave();
        return;
      }

      // Tab to move to next field
      if (e.key === "Tab" && !e.shiftKey && selectedNoteType) {
        const nextIndex = fieldIndex + 1;
        if (nextIndex < selectedNoteType.fields.length) {
          e.preventDefault();
          setActiveFieldIndex(nextIndex);
          fieldRefs.current[nextIndex]?.focus();
        }
      }

      // Shift+Tab to move to previous field
      if (e.key === "Tab" && e.shiftKey) {
        const prevIndex = fieldIndex - 1;
        if (prevIndex >= 0) {
          e.preventDefault();
          setActiveFieldIndex(prevIndex);
          fieldRefs.current[prevIndex]?.focus();
        }
      }
    },
    [fieldValues, selectedNoteType, handleFieldChange]
  );

  // Handle image insertion
  const handleImageInsert = useCallback(async () => {
    try {
      const selected = await openDialog({
        multiple: false,
        filters: [
          {
            name: "Images",
            extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg"],
          },
        ],
      });

      if (selected && typeof selected === "string") {
        // Store the image and get the reference
        const result = await invoke<{ id: number; filename: string }>("store_media_from_path", {
          request: { path: selected },
        });

        // Insert image tag into current field
        const imgTag = `<img src="${result.filename}">`;
        handleFieldChange(activeFieldIndex, fieldValues[activeFieldIndex] + imgTag);
      }
    } catch (err) {
      console.error("Failed to insert image:", err);
      setError("Failed to insert image");
    }
  }, [activeFieldIndex, fieldValues, handleFieldChange]);

  // Validate form
  const isValid = (): boolean => {
    if (!selectedNoteTypeId) return false;
    if (!selectedDeckId) return false;
    if (!selectedNoteType) return false;

    // At least the first field must have content
    if (!fieldValues[0]?.trim()) return false;

    return true;
  };

  // Save handler
  const handleSave = async (addAnother = false) => {
    if (!isValid()) return;

    setIsSaving(true);
    setError(null);

    try {
      if (note) {
        // Update existing note
        const request: UpdateNoteRequest = {
          id: note.id,
          fields: fieldValues,
          tags: tags.length > 0 ? tags : undefined,
        };
        const success = await updateNote(request);
        if (!success) {
          setError("Failed to update note");
          return;
        }
      } else {
        // Create new note
        const request: CreateNoteRequest = {
          noteTypeId: selectedNoteTypeId!,
          deckId: selectedDeckId!,
          fields: fieldValues,
          tags: tags.length > 0 ? tags : undefined,
        };
        const response = await createNote(request);
        if (!response) {
          setError("Failed to create note");
          return;
        }
      }

      onSaveSuccess?.();

      if (addAnother) {
        // Reset form for adding another
        const newFields = selectedNoteType!.fields.map(() => "");
        setFieldValues(newFields);
        setTags([]);
        setActiveFieldIndex(0);
        fieldRefs.current[0]?.focus();
      } else {
        onClose();
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  // Render note type selector
  const renderNoteTypeSelector = () => (
    <div className="mb-4">
      <label className="block text-caption text-[var(--text-secondary)] mb-1.5 font-medium">
        Note Type
      </label>
      <select
        value={selectedNoteTypeId || ""}
        onChange={(e) => setSelectedNoteTypeId(Number(e.target.value))}
        className="w-full px-3 py-2.5 border border-[var(--border-primary)] rounded-lg
                   bg-[var(--bg-primary)] text-[var(--text-primary)] text-body
                   hover:border-[var(--border-secondary)]
                   focus:outline-none focus:border-[var(--border-focus)]
                   focus:ring-2 focus:ring-[var(--brand-primary)] focus:ring-opacity-20
                   transition-colors duration-fast appearance-none cursor-pointer"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='%235F6368'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5'/%3E%3C/svg%3E")`,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "right 12px center",
          paddingRight: "36px",
        }}
      >
        {noteTypes.map((nt) => (
          <option key={nt.id} value={nt.id}>
            {nt.name}
          </option>
        ))}
      </select>
    </div>
  );

  // Render deck selector with hierarchy
  const renderDeckSelector = () => (
    <div className="mb-4">
      <label className="block text-caption text-[var(--text-secondary)] mb-1.5 font-medium">
        Deck
      </label>
      <select
        value={selectedDeckId || ""}
        onChange={(e) => setSelectedDeckId(Number(e.target.value))}
        className="w-full px-3 py-2.5 border border-[var(--border-primary)] rounded-lg
                   bg-[var(--bg-primary)] text-[var(--text-primary)] text-body
                   hover:border-[var(--border-secondary)]
                   focus:outline-none focus:border-[var(--border-focus)]
                   focus:ring-2 focus:ring-[var(--brand-primary)] focus:ring-opacity-20
                   transition-colors duration-fast appearance-none cursor-pointer"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='%235F6368'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5'/%3E%3C/svg%3E")`,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "right 12px center",
          paddingRight: "36px",
        }}
      >
        {flatDecks.map((node) => (
          <option key={node.deck.id} value={node.deck.id}>
            {"  ".repeat(node.depth)}{node.depth > 0 ? "└ " : ""}{node.deck.name.split("::").pop()}
          </option>
        ))}
      </select>
    </div>
  );

  // Render proper field inputs with stored refs
  const renderFieldsWithRefs = () => {
    if (!selectedNoteType) {
      return (
        <div className="text-center text-[var(--text-secondary)] py-8">
          Select a note type to add fields
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {selectedNoteType.fields.map((field, index) => {
          // Create ref for this field
          const textareaRef = {
            current: null as HTMLTextAreaElement | null,
          };

          return (
            <div key={field.name}>
              {/* Show toolbar for active field */}
              {index === activeFieldIndex && (
                <div className="mb-2">
                  <RichTextToolbar
                    textareaRef={textareaRef}
                    currentValue={fieldValues[index] || ""}
                    onTextChange={(value) => handleFieldChange(index, value)}
                    onImageInsert={handleImageInsert}
                  />
                </div>
              )}
              <FieldInputWithRef
                label={field.name}
                value={fieldValues[index] || ""}
                onChange={(value) => handleFieldChange(index, value)}
                placeholder={`Enter ${field.name.toLowerCase()}...`}
                autoFocus={index === 0}
                onKeyDown={(e) => handleFieldKeyDown(e, index)}
                onFocus={() => setActiveFieldIndex(index)}
                refCallback={(el) => {
                  fieldRefs.current[index] = el;
                  textareaRef.current = el;
                }}
              />
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={note ? "Edit Card" : "Add Card"}
      maxWidth="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          {!note && (
            <Button
              variant="secondary"
              onClick={() => handleSave(true)}
              disabled={isSaving || !isValid()}
            >
              Save & Add Another
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => handleSave(false)}
            disabled={isSaving || !isValid()}
            isLoading={isSaving}
          >
            {note ? "Update" : "Save"}
          </Button>
        </>
      }
    >
      {error && (
        <div className="mb-4 p-3 bg-[var(--error-bg)] text-[var(--error)] rounded-lg text-body">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 mb-6">
        {renderNoteTypeSelector()}
        {renderDeckSelector()}
      </div>

      {renderFieldsWithRefs()}

      <div className="mt-6">
        <TagInput tags={tags} onChange={setTags} suggestions={allTags} />
      </div>

      {/* Keyboard shortcut hints */}
      <div className="mt-6 flex flex-wrap gap-4 text-caption text-[var(--text-tertiary)]">
        <span>
          <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">⌘B</kbd> Bold
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">⌘I</kbd> Italic
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">⌘⇧C</kbd> Cloze
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">⌘↵</kbd> Save
        </span>
      </div>
    </Modal>
  );
}

// Helper component with proper ref handling
interface FieldInputWithRefProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocus?: () => void;
  refCallback: (el: HTMLTextAreaElement | null) => void;
}

function FieldInputWithRef({
  label,
  value,
  onChange,
  placeholder,
  autoFocus = false,
  onKeyDown,
  onFocus,
  refCallback,
}: FieldInputWithRefProps) {
  const adjustHeight = useCallback((textarea: HTMLTextAreaElement | null) => {
    if (textarea) {
      textarea.style.height = "auto";
      const newHeight = Math.max(60, textarea.scrollHeight);
      textarea.style.height = `${newHeight}px`;
    }
  }, []);

  useEffect(() => {
    // Trigger height adjustment when value changes
    const textareas = document.querySelectorAll("textarea");
    textareas.forEach((ta) => {
      if (ta.value === value) {
        adjustHeight(ta as HTMLTextAreaElement);
      }
    });
  }, [value, adjustHeight]);

  return (
    <div className="field-input">
      <label className="block text-caption text-[var(--text-secondary)] mb-1.5 font-medium">
        {label}
      </label>
      <textarea
        ref={(el) => {
          refCallback(el);
          adjustHeight(el);
        }}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          adjustHeight(e.target);
        }}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full px-3 py-2.5 border border-[var(--border-primary)] rounded-lg
                   bg-[var(--bg-primary)] text-[var(--text-primary)] text-body
                   resize-none overflow-hidden
                   transition-colors duration-fast
                   hover:border-[var(--border-secondary)]
                   focus:outline-none focus:border-[var(--border-focus)]
                   focus:ring-2 focus:ring-[var(--brand-primary)] focus:ring-opacity-20
                   placeholder:text-[var(--text-tertiary)]"
        style={{ minHeight: "60px" }}
      />
    </div>
  );
}
