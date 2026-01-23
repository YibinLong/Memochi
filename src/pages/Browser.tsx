// Browser page - Card browser with three-panel layout
// Story 8.1: Browser Layout
// Story 8.2: Search and Filter
// Story 8.4: Card Preview (Edit button and Enter key support)
// Story 8.5: Bulk Operations

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDeckStore } from "../stores/deckStore";
import { useBrowserStore } from "../stores/browserStore";
import { useCardStore } from "../stores/cardStore";
import {
  BrowserFilterPanel,
  type BrowserFilterPanelRef,
} from "../components/BrowserFilterPanel";
import { BrowserPreviewPanel } from "../components/BrowserPreviewPanel";
import { BrowserCardList } from "../components/BrowserCardList";
import { ActiveFilters } from "../components/ActiveFilters";
import { BulkActionToolbar } from "../components/BulkActionToolbar";
import { CardEditor } from "../components/CardEditor";
import { Button } from "../components/Button";
import { ThemeToggle } from "../components/ThemeToggle";
import type { CardWithContent, Deck, Note } from "../types";

export function Browser() {
  const navigate = useNavigate();
  const { deckId } = useParams<{ deckId?: string }>();

  // Ref for filter panel
  const filterPanelRef = useRef<BrowserFilterPanelRef>(null);

  // Deck store
  const { decks, fetchDecks } = useDeckStore();

  // Card store for fetching notes
  const { getNote } = useCardStore();

  // Browser store
  const {
    cards,
    selectedCardIds,
    sortField,
    sortOrder,
    isFilterPanelCollapsed,
    isPreviewPanelCollapsed,
    isLoading,
    error,
    selectCard,
    clearSelection,
    toggleSort,
    toggleFilterPanel,
    togglePreviewPanel,
    setFilterPanelCollapsed,
    setPreviewPanelCollapsed,
    fetchCardsByDeck,
    searchCards,
    clearError,
  } = useBrowserStore();

  // Local state for selected deck
  const [selectedDeck, setSelectedDeck] = useState<Deck | null>(null);

  // Card editor state - Task 8.4.4
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [editingDeckId, setEditingDeckId] = useState<number | null>(null);

  // Get selected card for preview
  const selectedCard = useMemo(() => {
    if (selectedCardIds.size !== 1) return null;
    const selectedId = Array.from(selectedCardIds)[0];
    return cards.find((c) => c.card.id === selectedId) || null;
  }, [cards, selectedCardIds]);

  // Get all selected cards for bulk operations - Story 8.5
  const selectedCards = useMemo(() => {
    return cards.filter((c) => selectedCardIds.has(c.card.id));
  }, [cards, selectedCardIds]);

  // Card action handlers - Task 8.4.4: Open card editor
  // Defined early so it can be used in the keyboard shortcuts useEffect
  const handleCardEdit = useCallback(async (card: CardWithContent) => {
    try {
      // Fetch the note for this card
      const note = await getNote(card.card.noteId);
      if (note) {
        setEditingNote(note);
        setEditingDeckId(card.card.deckId);
        setIsEditorOpen(true);
      }
    } catch (err) {
      console.error("Failed to fetch note for editing:", err);
    }
  }, [getNote]);

  // Close editor and refresh cards
  const handleEditorClose = useCallback(() => {
    setIsEditorOpen(false);
    setEditingNote(null);
    setEditingDeckId(null);
  }, []);

  // Handle successful save from editor
  const handleEditorSaveSuccess = useCallback(() => {
    // Refresh the card list to show updated content
    if (selectedDeck) {
      fetchCardsByDeck(selectedDeck.id);
    } else {
      searchCards("", 500);
    }
  }, [selectedDeck, fetchCardsByDeck, searchCards]);

  // Initialize: fetch decks and cards
  useEffect(() => {
    fetchDecks();
  }, [fetchDecks]);

  // Load cards when deck changes
  useEffect(() => {
    if (deckId) {
      const deck = decks.find((d) => d.id === parseInt(deckId));
      if (deck) {
        setSelectedDeck(deck);
        fetchCardsByDeck(deck.id);
      }
    } else if (decks.length > 0) {
      // Default to showing all cards (search with empty query)
      searchCards("", 500);
    }
  }, [deckId, decks, fetchCardsByDeck, searchCards]);

  // Handle responsive behavior
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      // Collapse preview on tablet
      if (width < 1024) {
        setPreviewPanelCollapsed(true);
      }
      // Collapse both on mobile
      if (width < 640) {
        setFilterPanelCollapsed(true);
      }
    };

    // Initial check
    handleResize();

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [setFilterPanelCollapsed, setPreviewPanelCollapsed]);

  // Handle keyboard shortcuts - Task 8.2.10
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        // Allow Escape to blur input
        if (e.key === "Escape") {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      // Escape to clear selection
      if (e.key === "Escape") {
        clearSelection();
      }

      // Cmd+A to select all
      if ((e.metaKey || e.ctrlKey) && e.key === "a") {
        e.preventDefault();
        const { selectAll } = useBrowserStore.getState();
        selectAll();
      }

      // Cmd+F to focus search - Task 8.2.10
      if ((e.metaKey || e.ctrlKey) && e.key === "f") {
        e.preventDefault();
        // Expand filter panel if collapsed
        if (isFilterPanelCollapsed) {
          toggleFilterPanel();
        }
        // Focus the search input
        setTimeout(() => {
          filterPanelRef.current?.focusSearch();
        }, 100);
      }

      // Arrow keys for navigation - Task 8.3.7
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const { selectNextCard } = useBrowserStore.getState();
        selectNextCard();
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        const { selectPreviousCard } = useBrowserStore.getState();
        selectPreviousCard();
      }

      // Enter to open editor for selected card - Task 8.4.5
      if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        const { cards, selectedCardIds } = useBrowserStore.getState();
        if (selectedCardIds.size === 1) {
          const selectedId = Array.from(selectedCardIds)[0];
          const selectedCard = cards.find((c) => c.card.id === selectedId);
          if (selectedCard) {
            handleCardEdit(selectedCard);
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clearSelection, isFilterPanelCollapsed, toggleFilterPanel, handleCardEdit]);

  // Navigation handlers
  const handleBackToDashboard = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const handleDeckChange = useCallback(
    (deck: Deck | null) => {
      setSelectedDeck(deck);
      clearSelection();
      if (deck) {
        navigate(`/browser/${deck.id}`);
        fetchCardsByDeck(deck.id);
      } else {
        navigate("/browser");
        searchCards("", 500);
      }
    },
    [navigate, clearSelection, fetchCardsByDeck, searchCards]
  );

  const handleCardDoubleClick = useCallback(
    (card: CardWithContent) => {
      handleCardEdit(card);
    },
    [handleCardEdit]
  );

  // Clear error after a delay
  useEffect(() => {
    if (error) {
      const timer = setTimeout(clearError, 5000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [error, clearError]);

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col">
      {/* Header */}
      <header className="flex-shrink-0 border-b border-[var(--border-primary)] bg-[var(--bg-primary)]">
        <div className="px-4 py-3 flex items-center justify-between gap-4">
          {/* Left section: Back button and title */}
          <div className="flex items-center gap-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleBackToDashboard}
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
                    d="M10 19l-7-7m0 0l7-7m-7 7h18"
                  />
                </svg>
              }
            >
              Back
            </Button>
            <div>
              <h1 className="text-heading text-[var(--text-primary)]">
                Card Browser
              </h1>
              {selectedDeck && (
                <p className="text-body-sm text-[var(--text-secondary)]">
                  {selectedDeck.name}
                </p>
              )}
            </div>
          </div>

          {/* Center section: Deck selector */}
          <div className="flex-1 max-w-xs">
            <select
              value={selectedDeck?.id || ""}
              onChange={(e) => {
                const id = e.target.value;
                if (id === "") {
                  handleDeckChange(null);
                } else {
                  const deck = decks.find((d) => d.id === parseInt(id));
                  if (deck) handleDeckChange(deck);
                }
              }}
              className="input w-full"
            >
              <option value="">All Decks</option>
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
          </div>

          {/* Right section: Panel toggles */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleFilterPanel}
              className={`p-2 rounded-md transition-colors duration-100 ${
                isFilterPanelCollapsed
                  ? "bg-[var(--bg-tertiary)] text-[var(--text-secondary)]"
                  : "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
              }`}
              aria-label={isFilterPanelCollapsed ? "Show filters" : "Hide filters"}
              title={isFilterPanelCollapsed ? "Show filters" : "Hide filters"}
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                />
              </svg>
            </button>
            <button
              onClick={togglePreviewPanel}
              className={`p-2 rounded-md transition-colors duration-100 ${
                isPreviewPanelCollapsed
                  ? "bg-[var(--bg-tertiary)] text-[var(--text-secondary)]"
                  : "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
              }`}
              aria-label={isPreviewPanelCollapsed ? "Show preview" : "Hide preview"}
              title={isPreviewPanelCollapsed ? "Show preview" : "Hide preview"}
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Bulk action toolbar - Story 8.5 */}
      {selectedCards.length > 0 && (
        <BulkActionToolbar
          selectedCards={selectedCards}
          onActionComplete={handleEditorSaveSuccess}
        />
      )}

      {/* Active filters bar - Task 8.2.7 */}
      <ActiveFilters />

      {/* Main content - Three panel layout */}
      <main className="flex-1 flex overflow-hidden">
        {/* Left filter panel */}
        <BrowserFilterPanel
          ref={filterPanelRef}
          isCollapsed={isFilterPanelCollapsed}
          onToggleCollapse={toggleFilterPanel}
        />

        {/* Center card list */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[var(--bg-primary)]">
          <BrowserCardList
            cards={cards}
            selectedCardIds={selectedCardIds}
            sortField={sortField}
            sortOrder={sortOrder}
            isLoading={isLoading}
            onSelectCard={selectCard}
            onSortChange={toggleSort}
            onCardDoubleClick={handleCardDoubleClick}
          />
        </div>

        {/* Right preview panel */}
        <BrowserPreviewPanel
          isCollapsed={isPreviewPanelCollapsed}
          onToggleCollapse={togglePreviewPanel}
          selectedCard={selectedCard}
          onEdit={handleCardEdit}
        />
      </main>

      {/* Error toast */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-[var(--error-bg)] border border-[var(--error)] text-[var(--error)] px-4 py-3 rounded-lg shadow-lg">
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span className="text-body">{error}</span>
            <button
              onClick={clearError}
              className="ml-2 hover:opacity-70"
              aria-label="Dismiss error"
            >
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Keyboard hints */}
      <div className="fixed bottom-4 left-4 flex items-center gap-4 text-body-sm text-[var(--text-tertiary)]">
        <span className="flex items-center gap-1">
          <span className="kbd">↑↓</span>
          <span>Navigate</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="kbd">Enter</span>
          <span>Edit</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="kbd">Esc</span>
          <span>Clear selection</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="kbd">⌘</span>
          <span className="kbd">A</span>
          <span>Select all</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="kbd">⌘</span>
          <span className="kbd">F</span>
          <span>Search</span>
        </span>
      </div>

      {/* Card Editor Modal - Task 8.4.4 */}
      <CardEditor
        isOpen={isEditorOpen}
        onClose={handleEditorClose}
        note={editingNote}
        initialDeckId={editingDeckId ?? undefined}
        onSaveSuccess={handleEditorSaveSuccess}
      />
    </div>
  );
}
