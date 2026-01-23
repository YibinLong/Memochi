// Review Session Page
// Implements Story 7.1: Card Display
// Implements Story 7.2: Rating Interface
// Implements Story 7.3: Review Progress
// Implements Story 7.4: Undo Functionality

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { invoke } from "@tauri-apps/api/core";
import type {
  DueCardsResponse,
  ReviewWithContentResponse,
  Rating,
  CardWithContent,
  SubmitReviewRequest,
  UndoReviewResponse,
  MilestoneCheckResult,
} from "../types";
import { useDeckStore } from "../stores/deckStore";
import { processMediaInHtml } from "../utils/mediaLoader";
import { RatingButtonBar } from "../components/RatingButtonBar";
import { LegacyToast as Toast } from "../components/Toast";
import { ThemeToggle } from "../components/ThemeToggle";
import { MilestoneCelebration } from "../components/MilestoneCelebration";

// Card state types
type CardSide = "front" | "back";

// Transition state for card animations
type TransitionState = "idle" | "exiting" | "entering";

// Rating distribution for accuracy tracking
interface RatingCounts {
  again: number;
  hard: number;
  good: number;
  easy: number;
}

// Undo state to track the last reviewed card
interface UndoState {
  cardId: number;
  rating: Rating;
  previousIndex: number;
}

interface ReviewState {
  cards: ReviewWithContentResponse[];
  currentIndex: number;
  totalDue: number;
  cardSide: CardSide;
  isFlipping: boolean;
  isLoading: boolean;
  error: string | null;
  startTime: number | null;
  isSubmitting: boolean;
  transitionState: TransitionState;
  cardsReviewed: number; // Track how many cards have been reviewed for hint fading
  ratingCounts: RatingCounts; // Track rating distribution for accuracy
  canUndo: boolean; // Whether undo is available
  lastUndo: UndoState | null; // Track last review for undo
}

// Number of cards after which to hide keyboard hints
const HINT_FADE_THRESHOLD = 3;

// Time in ms before progress bar fades on inactivity
const PROGRESS_FADE_DELAY = 3000;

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
    isSubmitting: false,
    transitionState: "idle",
    cardsReviewed: 0,
    ratingCounts: { again: 0, hard: 0, good: 0, easy: 0 },
    canUndo: false,
    lastUndo: null,
  });

  // Toast notification state
  const [toast, setToast] = useState<{
    message: string;
    isVisible: boolean;
    type: "success" | "info" | "error";
  }>({
    message: "",
    isVisible: false,
    type: "success",
  });

  // Milestone celebration state
  const [celebratingMilestone, setCelebratingMilestone] = useState<number | null>(null);

  // Show toast notification
  const showToast = useCallback(
    (message: string, type: "success" | "info" | "error" = "success") => {
      setToast({ message, isVisible: true, type });
    },
    []
  );

  // Hide toast notification
  const hideToast = useCallback(() => {
    setToast((t) => ({ ...t, isVisible: false }));
  }, []);

  // Check for milestone after review
  const checkMilestone = useCallback(async () => {
    try {
      const result = await invoke<MilestoneCheckResult>("check_milestone");
      if (result.newMilestone !== null) {
        setCelebratingMilestone(result.newMilestone);
      }
    } catch {
      // Silently fail - milestone notification is not critical
    }
  }, []);

  // Progress bar fade state
  const [progressVisible, setProgressVisible] = useState(true);
  const progressFadeTimeoutRef = useRef<number | null>(null);

  // Processed content with media embedded as data URLs
  const [processedFront, setProcessedFront] = useState<string>("");
  const [processedBack, setProcessedBack] = useState<string>("");

  // Ref to track card start time for each card
  const cardStartTimeRef = useRef<number>(Date.now());

  // Reset progress bar fade timer on activity
  const resetProgressFade = useCallback(() => {
    setProgressVisible(true);
    if (progressFadeTimeoutRef.current) {
      clearTimeout(progressFadeTimeoutRef.current);
    }
    progressFadeTimeoutRef.current = window.setTimeout(() => {
      setProgressVisible(false);
    }, PROGRESS_FADE_DELAY);
  }, []);

  // Initialize and cleanup progress fade timer
  useEffect(() => {
    resetProgressFade();
    return () => {
      if (progressFadeTimeoutRef.current) {
        clearTimeout(progressFadeTimeoutRef.current);
      }
    };
  }, [resetProgressFade]);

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
      resetProgressFade();
      setState((s) => ({ ...s, isFlipping: true }));
      // Wait for flip animation to complete (200ms)
      setTimeout(() => {
        setState((s) => ({ ...s, cardSide: "back", isFlipping: false }));
      }, 200);
    }
  }, [state.cardSide, state.isFlipping, currentCard, resetProgressFade]);

  // Handle rating submission
  const submitRating = useCallback(
    async (rating: Rating) => {
      if (!currentCard || state.isSubmitting || state.cardSide !== "back") {
        return;
      }

      setState((s) => ({ ...s, isSubmitting: true }));

      // Calculate time taken for this card
      const timeTakenMs = Date.now() - cardStartTimeRef.current;

      // Store current card ID and index for undo
      const cardId = currentCard.card.card.id;
      const previousIndex = state.currentIndex;

      // Reset progress bar visibility on rating
      resetProgressFade();

      try {
        // Submit the review to the backend
        await invoke<CardWithContent>("submit_review", {
          request: {
            cardId: currentCard.card.card.id,
            rating,
            timeTakenMs,
          } as SubmitReviewRequest,
        });

        // Check for milestone after successful review
        checkMilestone();

        // Start exit animation
        setState((s) => ({ ...s, transitionState: "exiting" }));

        // Wait for exit animation, then move to next card
        setTimeout(() => {
          const nextIndex = state.currentIndex + 1;
          const cardsReviewed = state.cardsReviewed + 1;

          // Update rating counts
          const newRatingCounts = { ...state.ratingCounts };
          newRatingCounts[rating]++;

          if (nextIndex >= state.cards.length) {
            // All cards reviewed - navigate to completion
            setState((s) => ({
              ...s,
              currentIndex: nextIndex,
              isSubmitting: false,
              transitionState: "idle",
              cardsReviewed,
              ratingCounts: newRatingCounts,
              canUndo: true,
              lastUndo: { cardId, rating, previousIndex },
            }));
          } else {
            // Move to next card with enter animation
            setState((s) => ({
              ...s,
              currentIndex: nextIndex,
              cardSide: "front",
              isSubmitting: false,
              transitionState: "entering",
              cardsReviewed,
              ratingCounts: newRatingCounts,
              canUndo: true,
              lastUndo: { cardId, rating, previousIndex },
            }));

            // Reset card start time for next card
            cardStartTimeRef.current = Date.now();

            // End enter animation after a short delay
            setTimeout(() => {
              setState((s) => ({ ...s, transitionState: "idle" }));
            }, 200);
          }
        }, 150); // Exit animation duration
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        setState((s) => ({
          ...s,
          error: `Failed to submit review: ${errorMessage}`,
          isSubmitting: false,
          transitionState: "idle",
        }));
      }
    },
    [currentCard, state.isSubmitting, state.cardSide, state.currentIndex, state.cards.length, state.cardsReviewed, state.ratingCounts, resetProgressFade, checkMilestone]
  );

  // Handle undo - restore the last reviewed card
  const handleUndo = useCallback(async () => {
    if (!state.canUndo || !state.lastUndo || state.isSubmitting) {
      return;
    }

    setState((s) => ({ ...s, isSubmitting: true }));

    try {
      // Call the backend to undo the review
      const response = await invoke<UndoReviewResponse>("undo_review", {
        cardId: state.lastUndo.cardId,
      });

      // Restore the card to the cards array at the previous position
      const previousIndex = state.lastUndo.previousIndex;
      const restoredCard = response.card;
      const undoneRating = response.ratingUndone;

      // Update the cards array with the restored card
      const newCards = [...state.cards];
      newCards[previousIndex] = restoredCard;

      // Update rating counts (decrement the undone rating)
      const newRatingCounts = { ...state.ratingCounts };
      newRatingCounts[undoneRating] = Math.max(0, newRatingCounts[undoneRating] - 1);

      // Transition back to the previous card
      setState((s) => ({
        ...s,
        cards: newCards,
        currentIndex: previousIndex,
        cardSide: "front",
        isSubmitting: false,
        transitionState: "entering",
        cardsReviewed: Math.max(0, s.cardsReviewed - 1),
        ratingCounts: newRatingCounts,
        canUndo: false, // Can only undo once
        lastUndo: null,
      }));

      // Reset card start time
      cardStartTimeRef.current = Date.now();

      // End enter animation
      setTimeout(() => {
        setState((s) => ({ ...s, transitionState: "idle" }));
      }, 200);

      // Show toast notification
      showToast(`Undo: ${undoneRating} rating removed`, "info");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      showToast(`Failed to undo: ${errorMessage}`, "error");
      setState((s) => ({ ...s, isSubmitting: false }));
    }
  }, [state.canUndo, state.lastUndo, state.isSubmitting, state.cards, state.ratingCounts, showToast]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if loading or submitting
      if (state.isLoading || state.isSubmitting) return;

      // U or Cmd+Z to undo (works anytime when undo is available)
      if (
        (e.code === "KeyU" || ((e.metaKey || e.ctrlKey) && e.code === "KeyZ")) &&
        state.canUndo
      ) {
        e.preventDefault();
        handleUndo();
        return;
      }

      // Remaining shortcuts require a current card
      if (!currentCard) return;

      // Space to flip card
      if (e.code === "Space" && state.cardSide === "front") {
        e.preventDefault();
        flipCard();
        return;
      }

      // 1-4 keys for ratings (only when card is flipped)
      if (state.cardSide === "back") {
        const ratingMap: Record<string, Rating> = {
          Digit1: "again",
          Digit2: "hard",
          Digit3: "good",
          Digit4: "easy",
          Numpad1: "again",
          Numpad2: "hard",
          Numpad3: "good",
          Numpad4: "easy",
        };

        const rating = ratingMap[e.code];
        if (rating) {
          e.preventDefault();
          submitRating(rating);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [state.isLoading, state.isSubmitting, state.cardSide, state.canUndo, currentCard, flipCard, submitRating, handleUndo]);

  // Go back to dashboard
  const goBack = useCallback(() => {
    navigate("/");
  }, [navigate]);

  // Determine if hints should be shown
  const showHints = state.cardsReviewed < HINT_FADE_THRESHOLD;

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

  // Render empty state (no due cards) or session complete
  if (state.cards.length === 0 || state.currentIndex >= state.cards.length) {
    const isComplete = state.cardsReviewed > 0;

    // Calculate accuracy (good + easy as % of total)
    const totalRatings = state.ratingCounts.again + state.ratingCounts.hard + state.ratingCounts.good + state.ratingCounts.easy;
    const correctRatings = state.ratingCounts.good + state.ratingCounts.easy;
    const accuracyPercent = totalRatings > 0 ? Math.round((correctRatings / totalRatings) * 100) : 0;

    // Session duration
    const sessionDuration = state.startTime ? Date.now() - state.startTime : 0;

    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-[var(--space-4)]">
        <div className="text-center max-w-md w-full">
          {/* Success Icon */}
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

          {/* Title */}
          <h2 className="text-display-md text-[var(--text-primary)] mb-2">
            {isComplete ? "Session Complete!" : "All Done!"}
          </h2>

          {/* Subtitle */}
          <p className="text-body-lg text-[var(--text-secondary)] mb-6">
            {isComplete
              ? `You reviewed ${state.cardsReviewed} card${state.cardsReviewed !== 1 ? "s" : ""}.`
              : deckName
              ? `No cards due for "${deckName}" right now.`
              : "No cards due right now."}
          </p>

          {/* Session Stats */}
          {isComplete && (
            <div className="bg-[var(--bg-secondary)] rounded-[var(--radius-lg)] p-[var(--space-5)] mb-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-[var(--space-4)] mb-[var(--space-5)]">
                {/* Cards Reviewed */}
                <div className="text-center">
                  <div className="text-mono text-[1.5rem] font-semibold text-[var(--text-primary)]">
                    {state.cardsReviewed}
                  </div>
                  <div className="text-caption text-[var(--text-tertiary)]">
                    Cards
                  </div>
                </div>

                {/* Time */}
                <div className="text-center">
                  <div className="text-mono text-[1.5rem] font-semibold text-[var(--text-primary)]">
                    {formatDuration(sessionDuration)}
                  </div>
                  <div className="text-caption text-[var(--text-tertiary)]">
                    Time
                  </div>
                </div>

                {/* Accuracy */}
                <div className="text-center">
                  <div className="text-mono text-[1.5rem] font-semibold text-[var(--text-primary)]">
                    {accuracyPercent}%
                  </div>
                  <div className="text-caption text-[var(--text-tertiary)]">
                    Accuracy
                  </div>
                </div>
              </div>

              {/* Rating Breakdown */}
              {totalRatings > 0 && (
                <div className="border-t border-[var(--border-primary)] pt-[var(--space-4)]">
                  <div className="text-caption text-[var(--text-tertiary)] mb-[var(--space-3)] text-left">
                    Rating Breakdown
                  </div>
                  <div className="flex justify-between gap-[var(--space-2)]">
                    {/* Again */}
                    <div className="flex-1 text-center">
                      <div className="text-mono text-[var(--rating-again)] font-medium">
                        {state.ratingCounts.again}
                      </div>
                      <div className="text-[0.625rem] text-[var(--text-tertiary)] uppercase tracking-wider">
                        Again
                      </div>
                    </div>

                    {/* Hard */}
                    <div className="flex-1 text-center">
                      <div className="text-mono text-[var(--rating-hard)] font-medium">
                        {state.ratingCounts.hard}
                      </div>
                      <div className="text-[0.625rem] text-[var(--text-tertiary)] uppercase tracking-wider">
                        Hard
                      </div>
                    </div>

                    {/* Good */}
                    <div className="flex-1 text-center">
                      <div className="text-mono text-[var(--rating-good)] font-medium">
                        {state.ratingCounts.good}
                      </div>
                      <div className="text-[0.625rem] text-[var(--text-tertiary)] uppercase tracking-wider">
                        Good
                      </div>
                    </div>

                    {/* Easy */}
                    <div className="flex-1 text-center">
                      <div className="text-mono text-[var(--rating-easy)] font-medium">
                        {state.ratingCounts.easy}
                      </div>
                      <div className="text-[0.625rem] text-[var(--text-tertiary)] uppercase tracking-wider">
                        Easy
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {!isComplete && <div className="mb-6" />}

          {/* Return to Dashboard Button */}
          <button onClick={goBack} className="btn-primary px-8 py-3">
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // Calculate progress
  const progress = state.totalDue > 0
    ? ((state.currentIndex) / state.totalDue) * 100
    : 0;

  // Determine card transition class
  const getCardTransitionClass = () => {
    switch (state.transitionState) {
      case "exiting":
        return "card-transition-exit";
      case "entering":
        return "card-transition-enter";
      default:
        return "";
    }
  };

  return (
    <div
      className="review-session min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center p-[var(--space-8)]"
      onMouseMove={resetProgressFade}
      onTouchStart={resetProgressFade}
    >
      {/* Progress Bar */}
      <div
        className={`review-progress fixed top-0 left-0 right-0 p-[var(--space-4)] px-[var(--space-6)] bg-[var(--bg-primary)] border-b border-[var(--border-primary)] z-10 transition-opacity duration-300 ${
          progressVisible ? "opacity-100" : "opacity-0"
        }`}
        onMouseEnter={() => setProgressVisible(true)}
      >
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
            <div className="flex items-center gap-3">
              <span className="text-mono text-[var(--text-secondary)]">
                {state.currentIndex + 1} / {state.totalDue}
              </span>
              <ThemeToggle />
            </div>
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
          className={`card-container w-full ${state.cardSide === "front" ? "cursor-pointer" : ""} ${getCardTransitionClass()}`}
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

      {/* Actions / Rating Buttons */}
      <div className="review-actions p-[var(--space-6)] min-h-[120px]">
        {state.cardSide === "front" ? (
          <div className="text-center">
            {showHints && (
              <div className="shortcut-hint flex items-center justify-center gap-[var(--space-2)] text-[0.75rem] text-[var(--text-tertiary)]">
                <span>Press</span>
                <kbd className="kbd">Space</kbd>
                <span>to flip card</span>
              </div>
            )}
            {!showHints && (
              <button
                onClick={flipCard}
                className="btn-secondary px-8 py-3"
              >
                Show Answer
              </button>
            )}
          </div>
        ) : currentCard ? (
          <div className="text-center">
            <RatingButtonBar
              intervals={currentCard.intervals}
              onRate={submitRating}
              disabled={state.isSubmitting}
              showHints={showHints}
            />
            {showHints && (
              <div className="shortcut-hint flex items-center justify-center gap-[var(--space-2)] text-[0.75rem] text-[var(--text-tertiary)] mt-[var(--space-4)]">
                <span>Press</span>
                <kbd className="kbd">1</kbd>
                <kbd className="kbd">2</kbd>
                <kbd className="kbd">3</kbd>
                <kbd className="kbd">4</kbd>
                <span>to rate</span>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Undo Button - shown when undo is available */}
      {state.canUndo && (
        <button
          onClick={handleUndo}
          disabled={state.isSubmitting}
          className="fixed bottom-6 left-6 flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-secondary)] transition-colors shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          title="Undo last rating (U or Cmd+Z)"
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
              d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
            />
          </svg>
          <span className="text-body">Undo</span>
          <kbd className="kbd text-[0.625rem]">U</kbd>
        </button>
      )}

      {/* Toast Notification */}
      <Toast
        message={toast.message}
        isVisible={toast.isVisible}
        onClose={hideToast}
        type={toast.type}
      />

      {/* Milestone Celebration */}
      {celebratingMilestone !== null && (
        <MilestoneCelebration
          milestone={celebratingMilestone}
          onClose={() => setCelebratingMilestone(null)}
        />
      )}
    </div>
  );
}

// Helper function to format duration
function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes === 0) {
    return `${seconds}s`;
  }
  return `${minutes}m ${remainingSeconds}s`;
}
