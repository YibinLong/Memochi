// DeckDialog - Dialog for creating, renaming, and deleting decks

import { useState, useEffect } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import {
  useDeckStore,
  flattenDeckTree,
  getDeckDisplayName,
} from "../stores/deckStore";
import { useToast } from "../stores/toastStore";
import type { Deck } from "../types";

type DialogMode = "create" | "rename" | "delete";

interface DeckDialogProps {
  isOpen: boolean;
  onClose: () => void;
  mode: DialogMode;
  deck?: Deck | null; // The deck being renamed/deleted
  parentDeck?: Deck | null; // Parent deck when creating a subdeck
  onSuccess?: () => void;
}

export function DeckDialog({
  isOpen,
  onClose,
  mode,
  deck,
  parentDeck,
  onSuccess,
}: DeckDialogProps) {
  const {
    decks,
    deckTree,
    createDeck,
    renameDeck,
    deleteDeckWithOptions,
    isLoading,
    error,
    clearError,
  } = useDeckStore();
  const toast = useToast();

  const [name, setName] = useState("");
  const [deleteChildren, setDeleteChildren] = useState(false);
  const [reassignToId, setReassignToId] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // Reset form when dialog opens
  useEffect(() => {
    if (isOpen) {
      clearError();
      setLocalError(null);

      if (mode === "create") {
        setName("");
      } else if (mode === "rename" && deck) {
        // Show only the display name for editing
        setName(getDeckDisplayName(deck.name));
      } else if (mode === "delete") {
        setDeleteChildren(false);
        setReassignToId(null);
      }
    }
  }, [isOpen, mode, deck, clearError]);

  const handleSubmit = async () => {
    setLocalError(null);

    if (mode === "create") {
      if (!name.trim()) {
        setLocalError("Deck name is required");
        return;
      }

      // Build full name including parent path
      const fullName = parentDeck
        ? `${parentDeck.name}::${name.trim()}`
        : name.trim();

      // Check for duplicate
      if (decks.some((d) => d.name === fullName)) {
        setLocalError("A deck with this name already exists");
        return;
      }

      const id = await createDeck({ name: fullName });
      if (id) {
        toast.success(`Deck "${name.trim()}" created`);
        onClose();
        onSuccess?.();
      }
    } else if (mode === "rename" && deck) {
      if (!name.trim()) {
        setLocalError("Deck name is required");
        return;
      }

      // Build new full name preserving parent path
      const parts = deck.name.split("::");
      parts[parts.length - 1] = name.trim();
      const newFullName = parts.join("::");

      // Check for duplicate (ignoring the current deck)
      if (
        decks.some((d) => d.name === newFullName && d.id !== deck.id)
      ) {
        setLocalError("A deck with this name already exists");
        return;
      }

      const count = await renameDeck({
        id: deck.id,
        oldName: deck.name,
        newName: newFullName,
      });

      if (count > 0) {
        toast.success(`Deck renamed to "${name.trim()}"`);
        onClose();
        onSuccess?.();
      }
    } else if (mode === "delete" && deck) {
      const [decksDeleted] = await deleteDeckWithOptions({
        id: deck.id,
        targetDeckId: reassignToId ?? undefined,
        deleteChildren,
        deckName: deleteChildren ? deck.name : undefined,
      });

      if (decksDeleted > 0) {
        toast.success(`Deck "${getDeckDisplayName(deck.name)}" deleted`);
        onClose();
        onSuccess?.();
      }
    }
  };

  const getTitle = () => {
    switch (mode) {
      case "create":
        return parentDeck ? `Create Subdeck of ${getDeckDisplayName(parentDeck.name)}` : "Create Deck";
      case "rename":
        return `Rename "${deck ? getDeckDisplayName(deck.name) : ""}"`;
      case "delete":
        return `Delete "${deck ? getDeckDisplayName(deck.name) : ""}"`;
    }
  };

  // Get available decks to reassign cards to (excluding the deck being deleted and its children)
  const getReassignOptions = () => {
    if (!deck) return [];
    const flatDecks = flattenDeckTree(deckTree);
    return flatDecks.filter(
      (node) =>
        node.deck.id !== deck.id &&
        !node.deck.name.startsWith(deck.name + "::")
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={getTitle()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant={mode === "delete" ? "danger" : "primary"}
            onClick={handleSubmit}
            disabled={isLoading}
          >
            {isLoading
              ? "..."
              : mode === "create"
              ? "Create"
              : mode === "rename"
              ? "Rename"
              : "Delete"}
          </Button>
        </>
      }
    >
      {(error || localError) && (
        <div className="mb-4 p-3 bg-[var(--rating-again)]/10 border border-[var(--rating-again)] rounded-lg text-[var(--rating-again)] text-sm">
          {error || localError}
        </div>
      )}

      {(mode === "create" || mode === "rename") && (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="deck-name"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
            >
              Deck Name
            </label>
            <input
              id="deck-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter deck name"
              className="w-full px-3 py-2 border border-[var(--border-primary)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
            />
            {mode === "create" && parentDeck && (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Full path: {parentDeck.name}::{name || "..."}
              </p>
            )}
          </div>
        </div>
      )}

      {mode === "delete" && deck && (
        <div className="space-y-4">
          <p className="text-[var(--text-secondary)]">
            Are you sure you want to delete this deck?
          </p>

          {/* Check if deck has children */}
          {decks.some((d) => d.name.startsWith(deck.name + "::")) && (
            <div className="p-3 bg-[var(--bg-secondary)] rounded-lg">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteChildren}
                  onChange={(e) => setDeleteChildren(e.target.checked)}
                  className="w-4 h-4 rounded border-[var(--border-primary)]"
                />
                <span className="text-sm text-[var(--text-primary)]">
                  Also delete all subdecks
                </span>
              </label>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                This deck has subdecks. Enable this to delete them as well.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="reassign-deck"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
            >
              Move cards to (optional)
            </label>
            <select
              id="reassign-deck"
              value={reassignToId ?? ""}
              onChange={(e) =>
                setReassignToId(e.target.value ? Number(e.target.value) : null)
              }
              className="w-full px-3 py-2 border border-[var(--border-primary)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="">Delete cards with deck</option>
              {getReassignOptions().map((node) => (
                <option key={node.deck.id} value={node.deck.id}>
                  {"  ".repeat(node.depth)}
                  {getDeckDisplayName(node.deck.name)}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {reassignToId
                ? "Cards will be moved to the selected deck before deletion."
                : "Cards will be permanently deleted along with the deck."}
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
