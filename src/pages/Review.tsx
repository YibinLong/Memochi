// Review Session Page
// Implements Story 7.1: Card Display

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { invoke } from "@tauri-apps/api/core";
import type {
  DueCardsResponse,
  ReviewWithContentResponse,
} from "../types";
import { useDeckStore } from "../stores/deckStore";
import { processMediaInHtml } from "../utils/mediaLoader";

// Card state types
type CardSide = "front" | "back";

interface ReviewState {
  cards: ReviewWithContentResponse[];
  currentIndex: number;
  totalDue: number;
  cardSide: CardSide;
  isFlipping: boolean;
  isLoading: boolean;
  error: string | null;
  startTime: number | null;
}

export function Review() {
  const { deckId } = useParams<{ deckId: string }>();
  const navigate = useNavigate();
  const { getDeck } = useDeckStore();
  const [deckName, setDeckName] = useState<string>("");

  const [state, setState] = useState<ReviewState>({
    cards: [],
    currentIndex: 0,
    totalDue: 0,
    cardSide: "front",
    isFlipping: false,
    isLoading: true,
    error: null,
    startTime: null,
  });

  // Processed content with media embedded as data URLs
  const [processedFront, setProcessedFront] = useState<string>("");
  const [processedBack, setProcessedBack] = useState<string>("");

  // Ref to track card start time for each card
  const cardStartTimeRef = useRef<number>(Date.now());

  // Fetch due cards on mount
  useEffect(() => {
    const fetchDueCards = async () => {
      if (!deckId) {
        setState((s) => ({ ...s, error: "No deck selected", isLoading: false }));
        return;
      }

      try {
        const deck = await getDeck(parseInt(deckId, 10));
        if (deck) {
          setDeckName(deck.name);
        }

        const response = await invoke<DueCardsResponse>("get_due_cards", {
          deckId: parseInt(deckId, 10),
          limit: 100,
        });

        setState((s) => ({
          ...s,
          cards: response.cards,
          totalDue: response.totalDue,
          isLoading: false,
          startTime: Date.now(),
        }));
        cardStartTimeRef.current = Date.now();
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        setState((s) => ({ ...s, error: errorMessage, isLoading: false }));
      }
    };

    fetchDueCards();
  }, [deckId, getDeck]);

  // Current card data
  const currentCard = state.cards[state.currentIndex] ?? null;

  // Process media in card content when current card changes
  useEffect(() => {
    if (!currentCard) {
      setProcessedFront("");
      setProcessedBack("");
      return;
    }

    // Process media in parallel for front and back
    const processContent = async () => {
      try {
        const [front, back] = await Promise.all([
          processMediaInHtml(currentCard.card.front),
          processMediaInHtml(currentCard.card.back),
        ]);
        setProcessedFront(front);
        setProcessedBack(back);
      } catch {
        // Fall back to unprocessed content on error
        setProcessedFront(currentCard.card.front);
        setProcessedBack(currentCard.card.back);
      }
    };

    processContent();
  }, [currentCard]);

  // Handle card flip
  const flipCard = useCallback(() => {
    if (state.cardSide === "front" && !state.isFlipping && currentCard) {
      setState((s) => ({ ...s, isFlipping: true }));
      // Wait for flip animation to complete (200ms)
      setTimeout(() => {
        setState((s) => ({ ...s, cardSide: "back", isFlipping: false }));
      }, 200);
    }
  }, [state.cardSide, state.isFlipping, currentCard]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if loading or no cards
      if (state.isLoading || !currentCard) return;

      // Space to flip card
      if (e.code === "Space" && state.cardSide === "front") {
        e.preventDefault();
        flipCard();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [state.isLoading, state.cardSide, currentCard, flipCard]);

  // Go back to dashboard
  const goBack = useCallback(() => {
    navigate("/");
  }, [navigate]);

  // Render loading state
  if (state.isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[var(--brand-primary)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-body text-[var(--text-secondary)]">
            Loading cards...
          </p>
        </div>
      </div>
    );
  }

  // Render error state
  if (state.error) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-12 h-12 rounded-full bg-[var(--error-bg)] flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-6 h-6 text-[var(--error)]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="text-heading text-[var(--text-primary)] mb-2">
            Error Loading Cards
          </h2>
          <p className="text-body text-[var(--text-secondary)] mb-6">
            {state.error}
          </p>
          <button onClick={goBack} className="btn-primary">
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // Render empty state (no due cards)
  if (state.cards.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-[var(--success-bg)] flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-[var(--success)]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h2 className="text-display-md text-[var(--text-primary)] mb-2">
            All Done!
          </h2>
          <p className="text-body-lg text-[var(--text-secondary)] mb-6">
            {deckName
              ? `No cards due for "${deckName}" right now.`
              : "No cards due right now."}
          </p>
          <button onClick={goBack} className="btn-primary">
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // Calculate progress
  const progress = state.totalDue > 0
    ? ((state.currentIndex) / state.totalDue) * 100
    : 0;

  return (
    <div className="review-session min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center p-[var(--space-8)]">
      {/* Progress Bar */}
      <div className="review-progress fixed top-0 left-0 right-0 p-[var(--space-4)] px-[var(--space-6)] bg-[var(--bg-primary)] border-b border-[var(--border-primary)] z-10">
        <div className="max-w-[640px] mx-auto">
          <div className="flex items-center justify-between mb-2">
            <button
              onClick={goBack}
              className="flex items-center gap-2 text-body text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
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
                  d="M10 19l-7-7m0 0l7-7m-7 7h18"
                />
              </svg>
              <span className="hidden sm:inline">{deckName || "Back"}</span>
            </button>
            <span className="text-mono text-[var(--text-secondary)]">
              {state.currentIndex + 1} / {state.totalDue}
            </span>
          </div>
          <div className="progress-bar">
            <div
              className="progress-bar-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Card Area */}
      <div className="review-card-area flex-1 flex items-center justify-center w-full max-w-[640px] pt-20">
        {/* Card Container with 3D perspective */}
        <div
          className="card-container w-full cursor-pointer"
          onClick={state.cardSide === "front" ? flipCard : undefined}
          style={{ perspective: "1000px" }}
        >
          {/* Flipping Card */}
          <div
            className={`card-flip relative w-full ${state.isFlipping || state.cardSide === "back" ? "flipped" : ""}`}
            style={{
              transformStyle: "preserve-3d",
              transition: "transform var(--duration-normal) var(--ease-out)",
              transform: state.cardSide === "back" || state.isFlipping ? "rotateY(180deg)" : "rotateY(0deg)",
            }}
          >
            {/* Front of Card */}
            <div
              className="card-front flashcard bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-[var(--space-8)] min-h-[300px] w-full"
              style={{
                backfaceVisibility: "hidden",
              }}
            >
              <div className="flashcard-label text-[0.75rem] font-medium uppercase tracking-[0.05em] text-[var(--text-tertiary)] mb-[var(--space-4)]">
                Front
              </div>
              <div
                className="flashcard-content text-[1.25rem] leading-[1.6] text-[var(--text-primary)]"
                dangerouslySetInnerHTML={{ __html: processedFront }}
              />
            </div>

            {/* Back of Card */}
            <div
              className="card-back flashcard bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-[var(--space-8)] min-h-[300px] w-full absolute inset-0"
              style={{
                backfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
              }}
            >
              <div className="flashcard-label text-[0.75rem] font-medium uppercase tracking-[0.05em] text-[var(--text-tertiary)] mb-[var(--space-4)]">
                Back
              </div>
              <div
                className="flashcard-content text-[1.25rem] leading-[1.6] text-[var(--text-primary)]"
                dangerouslySetInnerHTML={{ __html: processedBack }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Actions / Hints */}
      <div className="review-actions p-[var(--space-6)]">
        {state.cardSide === "front" ? (
          <div className="text-center">
            <div className="shortcut-hint flex items-center justify-center gap-[var(--space-2)] text-[0.75rem] text-[var(--text-tertiary)]">
              <span>Press</span>
              <kbd className="kbd">Space</kbd>
              <span>to flip card</span>
            </div>
          </div>
        ) : (
          <div className="text-center">
            <p className="text-body text-[var(--text-secondary)] mb-2">
              Rating buttons coming in Story 7.2
            </p>
            <div className="shortcut-hint flex items-center justify-center gap-[var(--space-2)] text-[0.75rem] text-[var(--text-tertiary)]">
              <span>Press</span>
              <kbd className="kbd">1</kbd>
              <kbd className="kbd">2</kbd>
              <kbd className="kbd">3</kbd>
              <kbd className="kbd">4</kbd>
              <span>to rate</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
