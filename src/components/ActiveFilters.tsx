// Active Filters component - displays active filters as removable pills
// Task 8.2.7: Display active filters as removable pills

import { useBrowserStore } from "../stores/browserStore";
import { useDeckStore } from "../stores/deckStore";
import type { CardState } from "../types";

// State label map
const stateLabels: Record<CardState, string> = {
  new: "New",
  learning: "Learning",
  review: "Review",
  suspended: "Suspended",
};

// State color map
const stateColors: Record<CardState, string> = {
  new: "var(--state-new)",
  learning: "var(--state-learning)",
  review: "var(--state-review)",
  suspended: "var(--state-suspended)",
};

export function ActiveFilters() {
  const { searchQuery, filters, setSearchQuery, setFilters, clearFilters, searchCards } =
    useBrowserStore();
  const { decks } = useDeckStore();

  // Get deck name by ID
  const getDeckName = (deckId: number) => {
    const deck = decks.find((d) => d.id === deckId);
    return deck?.name || `Deck ${deckId}`;
  };

  // Count active filters
  const hasActiveFilters =
    searchQuery ||
    filters.deckIds.length > 0 ||
    filters.states.length > 0 ||
    filters.tags.length > 0;

  // Remove search query
  const handleRemoveSearch = () => {
    setSearchQuery("");
    searchCards("", 500);
  };

  // Remove deck filter
  const handleRemoveDeck = (deckId: number) => {
    const newDeckIds = filters.deckIds.filter((id) => id !== deckId);
    setFilters({ deckIds: newDeckIds });
  };

  // Remove state filter
  const handleRemoveState = (state: CardState) => {
    const newStates = filters.states.filter((s) => s !== state);
    setFilters({ states: newStates });
  };

  // Remove tag filter
  const handleRemoveTag = (tag: string) => {
    const newTags = filters.tags.filter((t) => t !== tag);
    setFilters({ tags: newTags });
  };

  // Clear all filters
  const handleClearAll = () => {
    clearFilters();
    setSearchQuery("");
    searchCards("", 500);
  };

  if (!hasActiveFilters) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
      <span className="text-caption text-[var(--text-tertiary)]">
        Active filters:
      </span>

      {/* Search query pill */}
      {searchQuery && (
        <FilterPill
          label={`Search: "${searchQuery}"`}
          onRemove={handleRemoveSearch}
        />
      )}

      {/* Deck filter pills */}
      {filters.deckIds.map((deckId) => (
        <FilterPill
          key={`deck-${deckId}`}
          label={`Deck: ${getDeckName(deckId).split("::").pop()}`}
          onRemove={() => handleRemoveDeck(deckId)}
          icon={
            <svg
              className="w-3 h-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
          }
        />
      ))}

      {/* State filter pills */}
      {filters.states.map((state) => (
        <FilterPill
          key={`state-${state}`}
          label={stateLabels[state]}
          onRemove={() => handleRemoveState(state)}
          icon={
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: stateColors[state] }}
            />
          }
        />
      ))}

      {/* Tag filter pills */}
      {filters.tags.map((tag) => (
        <FilterPill
          key={`tag-${tag}`}
          label={`#${tag.split("::").pop()}`}
          onRemove={() => handleRemoveTag(tag)}
          icon={
            <svg
              className="w-3 h-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z"
              />
            </svg>
          }
        />
      ))}

      {/* Clear all button */}
      <button
        onClick={handleClearAll}
        className="text-caption text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline ml-2"
      >
        Clear all
      </button>
    </div>
  );
}

// Filter pill component
function FilterPill({
  label,
  onRemove,
  icon,
}: {
  label: string;
  onRemove: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] rounded-full text-caption">
      {icon}
      <span className="max-w-[150px] truncate">{label}</span>
      <button
        onClick={onRemove}
        className="p-0.5 hover:bg-[var(--brand-primary)]/20 rounded-full transition-colors"
        aria-label={`Remove filter: ${label}`}
      >
        <svg
          className="w-3 h-3"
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
    </span>
  );
}
