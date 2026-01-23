// Bulk Action Toolbar component
// Story 8.5: Bulk Operations

import { useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useBrowserStore } from "../stores/browserStore";
import { useDeckStore } from "../stores/deckStore";
import { useTagStore } from "../stores/tagStore";
import { Button } from "./Button";
import type { CardWithContent, Deck } from "../types";

interface BulkActionToolbarProps {
  selectedCards: CardWithContent[];
  onActionComplete: () => void;
}

export function BulkActionToolbar({
  selectedCards,
  onActionComplete,
}: BulkActionToolbarProps) {
  const { clearSelection } = useBrowserStore();
  const { decks, fetchDecks } = useDeckStore();
  const { tags, fetchTags } = useTagStore();

  // Modal states
  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const [showTagDialog, setShowTagDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Get unique note IDs from selected cards
  const selectedNoteIds = [...new Set(selectedCards.map((c) => c.card.noteId))];
  const selectedCardIds = selectedCards.map((c) => c.card.id);

  // Check if any selected cards are suspended
  const hasSuspendedCards = selectedCards.some(
    (c) => c.card.state === "suspended"
  );
  const hasNonSuspendedCards = selectedCards.some(
    (c) => c.card.state !== "suspended"
  );

  // Handle bulk move to deck
  const handleMove = useCallback(
    async (deckId: number) => {
      setIsLoading(true);
      try {
        const count = await invoke<number>("bulk_move_cards", {
          request: { cardIds: selectedCardIds, deckId },
        });
        setActionMessage(`Moved ${count} cards`);
        onActionComplete();
      } catch (error) {
        console.error("Failed to move cards:", error);
        setActionMessage("Failed to move cards");
      } finally {
        setIsLoading(false);
        setShowMoveDialog(false);
      }
    },
    [selectedCardIds, onActionComplete]
  );

  // Handle bulk suspend
  const handleSuspend = useCallback(async () => {
    setIsLoading(true);
    try {
      const count = await invoke<number>("bulk_suspend_cards", {
        cardIds: selectedCardIds,
      });
      setActionMessage(`Suspended ${count} cards`);
      onActionComplete();
    } catch (error) {
      console.error("Failed to suspend cards:", error);
      setActionMessage("Failed to suspend cards");
    } finally {
      setIsLoading(false);
    }
  }, [selectedCardIds, onActionComplete]);

  // Handle bulk unsuspend
  const handleUnsuspend = useCallback(async () => {
    setIsLoading(true);
    try {
      const count = await invoke<number>("bulk_unsuspend_cards", {
        cardIds: selectedCardIds,
      });
      setActionMessage(`Unsuspended ${count} cards`);
      onActionComplete();
    } catch (error) {
      console.error("Failed to unsuspend cards:", error);
      setActionMessage("Failed to unsuspend cards");
    } finally {
      setIsLoading(false);
    }
  }, [selectedCardIds, onActionComplete]);

  // Handle bulk delete
  const handleDelete = useCallback(async () => {
    setIsLoading(true);
    try {
      const count = await invoke<number>("bulk_delete_notes", {
        noteIds: selectedNoteIds,
      });
      setActionMessage(`Deleted ${count} notes`);
      clearSelection();
      onActionComplete();
    } catch (error) {
      console.error("Failed to delete notes:", error);
      setActionMessage("Failed to delete notes");
    } finally {
      setIsLoading(false);
      setShowDeleteConfirm(false);
    }
  }, [selectedNoteIds, clearSelection, onActionComplete]);

  // Handle bulk tag update
  const handleTagUpdate = useCallback(
    async (tagsToAdd: string[], tagsToRemove: string[]) => {
      setIsLoading(true);
      try {
        await invoke<number>("bulk_update_tags", {
          request: {
            noteIds: selectedNoteIds,
            tagsToAdd: tagsToAdd.length > 0 ? tagsToAdd : null,
            tagsToRemove: tagsToRemove.length > 0 ? tagsToRemove : null,
          },
        });
        setActionMessage("Updated tags");
        fetchTags();
        onActionComplete();
      } catch (error) {
        console.error("Failed to update tags:", error);
        setActionMessage("Failed to update tags");
      } finally {
        setIsLoading(false);
        setShowTagDialog(false);
      }
    },
    [selectedNoteIds, fetchTags, onActionComplete]
  );

  // Handle bulk reset
  const handleReset = useCallback(async () => {
    setIsLoading(true);
    try {
      const count = await invoke<number>("bulk_reset_cards", {
        cardIds: selectedCardIds,
      });
      setActionMessage(`Reset ${count} cards`);
      onActionComplete();
    } catch (error) {
      console.error("Failed to reset cards:", error);
      setActionMessage("Failed to reset cards");
    } finally {
      setIsLoading(false);
    }
  }, [selectedCardIds, onActionComplete]);

  // Clear action message after delay
  if (actionMessage) {
    setTimeout(() => setActionMessage(null), 3000);
  }

  return (
    <>
      {/* Main toolbar */}
      <div className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
        {/* Selection count - Task 8.5.2 */}
        <span className="text-body font-medium text-[var(--text-primary)] mr-2">
          {selectedCards.length} selected
        </span>

        <div className="h-4 w-px bg-[var(--border-primary)]" />

        {/* Move button - Task 8.5.3 */}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            fetchDecks();
            setShowMoveDialog(true);
          }}
          disabled={isLoading}
          leftIcon={
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
            </svg>
          }
        >
          Move
          <span className="kbd ml-2 text-xs">M</span>
        </Button>

        {/* Tags button - Task 8.5.4 */}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            fetchTags();
            setShowTagDialog(true);
          }}
          disabled={isLoading}
          leftIcon={
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
          }
        >
          Tags
          <span className="kbd ml-2 text-xs">T</span>
        </Button>

        {/* Suspend/Unsuspend button - Task 8.5.5 */}
        {hasSuspendedCards && (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleUnsuspend}
            disabled={isLoading}
            leftIcon={
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            Unsuspend
            <span className="kbd ml-2 text-xs">J</span>
          </Button>
        )}
        {hasNonSuspendedCards && (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleSuspend}
            disabled={isLoading}
            leftIcon={
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            Suspend
            <span className="kbd ml-2 text-xs">J</span>
          </Button>
        )}

        {/* Reset button */}
        <Button
          variant="secondary"
          size="sm"
          onClick={handleReset}
          disabled={isLoading}
          leftIcon={
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          }
        >
          Reset
          <span className="kbd ml-2 text-xs">R</span>
        </Button>

        <div className="flex-1" />

        {/* Delete button - Task 8.5.6 */}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowDeleteConfirm(true)}
          disabled={isLoading}
          className="text-[var(--error)] hover:bg-[var(--error-bg)]"
          leftIcon={
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          }
        >
          Delete
          <span className="kbd ml-2 text-xs">Del</span>
        </Button>

        {/* Clear selection */}
        <Button
          variant="secondary"
          size="sm"
          onClick={clearSelection}
          disabled={isLoading}
        >
          Clear
          <span className="kbd ml-2 text-xs">Esc</span>
        </Button>
      </div>

      {/* Action message toast */}
      {actionMessage && (
        <div className="fixed bottom-4 right-4 bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-primary)] px-4 py-2 rounded-lg shadow-lg z-50">
          {actionMessage}
        </div>
      )}

      {/* Move dialog */}
      {showMoveDialog && (
        <MoveDialog
          decks={decks}
          onMove={handleMove}
          onClose={() => setShowMoveDialog(false)}
          isLoading={isLoading}
        />
      )}

      {/* Tag dialog */}
      {showTagDialog && (
        <TagDialog
          existingTags={tags.map((t) => t.name)}
          onUpdate={handleTagUpdate}
          onClose={() => setShowTagDialog(false)}
          isLoading={isLoading}
        />
      )}

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <DeleteConfirmDialog
          count={selectedNoteIds.length}
          onConfirm={handleDelete}
          onCancel={() => setShowDeleteConfirm(false)}
          isLoading={isLoading}
        />
      )}
    </>
  );
}

// Move Dialog Component
interface MoveDialogProps {
  decks: Deck[];
  onMove: (deckId: number) => void;
  onClose: () => void;
  isLoading: boolean;
}

function MoveDialog({ decks, onMove, onClose, isLoading }: MoveDialogProps) {
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-[var(--bg-primary)] rounded-lg shadow-xl w-96 max-h-[80vh] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-primary)]">
          <h3 className="text-heading text-[var(--text-primary)]">Move to Deck</h3>
        </div>
        <div className="p-4 max-h-64 overflow-y-auto">
          {decks.map((deck) => (
            <button
              key={deck.id}
              onClick={() => setSelectedDeckId(deck.id)}
              className={`w-full text-left px-3 py-2 rounded-md mb-1 transition-colors ${
                selectedDeckId === deck.id
                  ? "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                  : "hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
              }`}
            >
              {deck.name}
            </button>
          ))}
        </div>
        <div className="px-4 py-3 border-t border-[var(--border-primary)] flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => selectedDeckId && onMove(selectedDeckId)}
            disabled={!selectedDeckId || isLoading}
          >
            {isLoading ? "Moving..." : "Move"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Tag Dialog Component
interface TagDialogProps {
  existingTags: string[];
  onUpdate: (tagsToAdd: string[], tagsToRemove: string[]) => void;
  onClose: () => void;
  isLoading: boolean;
}

function TagDialog({ existingTags, onUpdate, onClose, isLoading }: TagDialogProps) {
  const [tagsToAdd, setTagsToAdd] = useState<string[]>([]);
  const [tagsToRemove, setTagsToRemove] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");

  const handleAddTag = (tag: string) => {
    if (!tagsToAdd.includes(tag)) {
      setTagsToAdd([...tagsToAdd, tag]);
    }
    setTagsToRemove(tagsToRemove.filter((t) => t !== tag));
  };

  const handleRemoveTag = (tag: string) => {
    if (!tagsToRemove.includes(tag)) {
      setTagsToRemove([...tagsToRemove, tag]);
    }
    setTagsToAdd(tagsToAdd.filter((t) => t !== tag));
  };

  const handleNewTag = () => {
    if (newTagInput.trim() && !tagsToAdd.includes(newTagInput.trim())) {
      setTagsToAdd([...tagsToAdd, newTagInput.trim()]);
      setNewTagInput("");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-[var(--bg-primary)] rounded-lg shadow-xl w-96 max-h-[80vh] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-primary)]">
          <h3 className="text-heading text-[var(--text-primary)]">Manage Tags</h3>
        </div>
        <div className="p-4">
          {/* Add new tag */}
          <div className="mb-4">
            <label className="text-body-sm text-[var(--text-secondary)] mb-1 block">
              Add new tag
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleNewTag()}
                placeholder="Enter tag name"
                className="input flex-1"
              />
              <Button variant="secondary" onClick={handleNewTag}>
                Add
              </Button>
            </div>
          </div>

          {/* Tags to add */}
          {tagsToAdd.length > 0 && (
            <div className="mb-4">
              <label className="text-body-sm text-[var(--text-secondary)] mb-1 block">
                Tags to add
              </label>
              <div className="flex flex-wrap gap-1">
                {tagsToAdd.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-1 bg-[var(--success-bg)] text-[var(--success)] text-body-sm rounded-md flex items-center gap-1"
                  >
                    + {tag}
                    <button
                      onClick={() => setTagsToAdd(tagsToAdd.filter((t) => t !== tag))}
                      className="hover:opacity-70"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Tags to remove */}
          {tagsToRemove.length > 0 && (
            <div className="mb-4">
              <label className="text-body-sm text-[var(--text-secondary)] mb-1 block">
                Tags to remove
              </label>
              <div className="flex flex-wrap gap-1">
                {tagsToRemove.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-1 bg-[var(--error-bg)] text-[var(--error)] text-body-sm rounded-md flex items-center gap-1"
                  >
                    - {tag}
                    <button
                      onClick={() => setTagsToRemove(tagsToRemove.filter((t) => t !== tag))}
                      className="hover:opacity-70"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Existing tags */}
          <div>
            <label className="text-body-sm text-[var(--text-secondary)] mb-1 block">
              Existing tags (click to add/remove)
            </label>
            <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
              {existingTags
                .filter((tag) => !tagsToAdd.includes(tag) && !tagsToRemove.includes(tag))
                .map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-1 bg-[var(--bg-tertiary)] text-[var(--text-secondary)] text-body-sm rounded-md cursor-pointer hover:bg-[var(--bg-hover)]"
                  >
                    <button
                      onClick={() => handleAddTag(tag)}
                      className="hover:text-[var(--success)] mr-1"
                      title="Add to selected"
                    >
                      +
                    </button>
                    {tag}
                    <button
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:text-[var(--error)] ml-1"
                      title="Remove from selected"
                    >
                      -
                    </button>
                  </span>
                ))}
            </div>
          </div>
        </div>
        <div className="px-4 py-3 border-t border-[var(--border-primary)] flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => onUpdate(tagsToAdd, tagsToRemove)}
            disabled={(tagsToAdd.length === 0 && tagsToRemove.length === 0) || isLoading}
          >
            {isLoading ? "Updating..." : "Update Tags"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Delete Confirmation Dialog
interface DeleteConfirmDialogProps {
  count: number;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
}

function DeleteConfirmDialog({
  count,
  onConfirm,
  onCancel,
  isLoading,
}: DeleteConfirmDialogProps) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-[var(--bg-primary)] rounded-lg shadow-xl w-96">
        <div className="px-4 py-3 border-b border-[var(--border-primary)]">
          <h3 className="text-heading text-[var(--text-primary)]">Confirm Delete</h3>
        </div>
        <div className="p-4">
          <p className="text-body text-[var(--text-primary)]">
            Are you sure you want to delete {count} note{count !== 1 ? "s" : ""}? This action cannot be undone.
          </p>
          <p className="text-body-sm text-[var(--text-secondary)] mt-2">
            All associated cards will also be deleted.
          </p>
        </div>
        <div className="px-4 py-3 border-t border-[var(--border-primary)] flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={onConfirm}
            disabled={isLoading}
            className="bg-[var(--error)] hover:bg-[var(--error)]/90"
          >
            {isLoading ? "Deleting..." : "Delete"}
          </Button>
        </div>
      </div>
    </div>
  );
}
