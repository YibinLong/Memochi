// Dashboard page - main view with deck list and summary panel

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import type { Deck } from "../types";
import { useDeckStore } from "../stores/deckStore";
import { DeckList } from "../components/DeckList";
import { SummaryPanel } from "../components/SummaryPanel";
import { ContextMenu, type MenuItem } from "../components/ContextMenu";
import { DeckDialog } from "../components/DeckDialog";
import { Button } from "../components/Button";
import { ThemeToggle } from "../components/ThemeToggle";

type DeckDialogMode = "create" | "rename" | "delete";

export function Dashboard() {
  const navigate = useNavigate();
  const { deckStats, selectedDeck, selectDeck, decks } = useDeckStore();

  // Context menu state
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
    deck: Deck | null;
  }>({ isOpen: false, position: { x: 0, y: 0 }, deck: null });

  // Dialog state
  const [dialog, setDialog] = useState<{
    isOpen: boolean;
    mode: DeckDialogMode;
    deck: Deck | null;
  }>({ isOpen: false, mode: "create", deck: null });

  // Handle deck selection
  const handleSelectDeck = useCallback(
    (deck: Deck) => {
      selectDeck(deck);
    },
    [selectDeck]
  );

  // Handle starting a review session
  const handleStartReview = useCallback(
    (deck: Deck) => {
      selectDeck(deck);
      // Navigate to review page (to be implemented in Story 7)
      navigate(`/review/${deck.id}`);
    },
    [selectDeck, navigate]
  );

  // Handle context menu
  const handleContextMenu = useCallback(
    (deck: Deck, position: { x: number; y: number }) => {
      setContextMenu({ isOpen: true, position, deck });
    },
    []
  );

  // Close context menu
  const closeContextMenu = useCallback(() => {
    setContextMenu((prev) => ({ ...prev, isOpen: false }));
  }, []);

  // Context menu items
  const getContextMenuItems = (deck: Deck): MenuItem[] => [
    {
      label: "Start Review",
      icon: (
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
      shortcut: "Enter",
      onClick: () => handleStartReview(deck),
    },
    {
      label: "Rename",
      icon: (
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
          />
        </svg>
      ),
      onClick: () => setDialog({ isOpen: true, mode: "rename", deck }),
    },
    {
      label: "Delete",
      icon: (
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
          />
        </svg>
      ),
      danger: true,
      onClick: () => setDialog({ isOpen: true, mode: "delete", deck }),
    },
  ];

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // Enter to start review of selected deck
      if (e.key === "Enter" && selectedDeck) {
        e.preventDefault();
        handleStartReview(selectedDeck);
      }

      // Cmd+N to create new deck
      if ((e.metaKey || e.ctrlKey) && e.key === "n") {
        e.preventDefault();
        setDialog({ isOpen: true, mode: "create", deck: null });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedDeck, handleStartReview]);

  // Calculate if there are any due cards
  const hasDueCards = Array.from(deckStats.values()).some(
    (s) => s.dueCards > 0
  );

  return (
    <div className="min-h-screen bg-[var(--bg-primary)]">
      {/* Header */}
      <header className="border-b border-[var(--border-primary)] bg-[var(--bg-primary)]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-display-md text-[var(--text-primary)]">
            Memochi
          </h1>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/statistics")}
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
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                  />
                </svg>
              }
            >
              Stats
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/browser")}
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
                    d="M4 6h16M4 10h16M4 14h16M4 18h16"
                  />
                </svg>
              }
            >
              Browse
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDialog({ isOpen: true, mode: "create", deck: null })}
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
                    d="M12 4v16m8-8H4"
                  />
                </svg>
              }
            >
              New Deck
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="dashboard grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
          {/* Deck list */}
          <section>
            <h2 className="text-heading text-[var(--text-primary)] mb-4">
              Decks
            </h2>
            <DeckList
              onSelectDeck={handleSelectDeck}
              onStartReview={handleStartReview}
              onContextMenu={handleContextMenu}
            />
          </section>

          {/* Summary panel */}
          <aside>
            <SummaryPanel deckStats={deckStats} />
          </aside>
        </div>
      </main>

      {/* Floating action button - Start Review */}
      {hasDueCards && (
        <button
          className="fixed bottom-8 right-8 w-14 h-14 rounded-full bg-[var(--brand-primary)] text-[var(--text-inverse)] shadow-lg hover:bg-[var(--brand-primary-hover)] transition-colors duration-100 flex items-center justify-center"
          onClick={() => {
            // Find deck with most due cards
            let maxDue = 0;
            let targetDeck: Deck | null = null;
            for (const [id, stats] of deckStats) {
              if (stats.dueCards > maxDue) {
                maxDue = stats.dueCards;
                const deck = decks.find((d) => d.id === id);
                if (deck) {
                  targetDeck = deck;
                }
              }
            }
            if (targetDeck) {
              handleStartReview(targetDeck);
            }
          }}
          title="Start Review"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </button>
      )}

      {/* Keyboard hint */}
      <div className="fixed bottom-8 left-8 flex items-center gap-2 text-body-sm text-[var(--text-tertiary)]">
        <span className="kbd">Enter</span>
        <span>Start Review</span>
      </div>

      {/* Context menu */}
      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        items={contextMenu.deck ? getContextMenuItems(contextMenu.deck) : []}
        onClose={closeContextMenu}
      />

      {/* Deck dialog */}
      <DeckDialog
        isOpen={dialog.isOpen}
        mode={dialog.mode}
        deck={dialog.deck ?? undefined}
        onClose={() => setDialog((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
