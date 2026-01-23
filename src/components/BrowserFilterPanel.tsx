// Browser Filter Panel component - left panel with search and filters
// Story 8.2: Search and Filter

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  forwardRef,
  useImperativeHandle,
  type ReactNode,
} from "react";
import { useDeckStore, flattenDeckTree } from "../stores/deckStore";
import { useTagStore, flattenTagTree } from "../stores/tagStore";
import { useBrowserStore } from "../stores/browserStore";
import { useDebounce } from "../hooks/useDebounce";
import type { CardState } from "../types";

// Exposed methods for external control
export interface BrowserFilterPanelRef {
  focusSearch: () => void;
}

interface BrowserFilterPanelProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  children?: ReactNode;
}

export const BrowserFilterPanel = forwardRef<
  BrowserFilterPanelRef,
  BrowserFilterPanelProps
>(function BrowserFilterPanel({ isCollapsed, onToggleCollapse, children }, ref) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Store hooks
  const { deckTree, fetchDecks } = useDeckStore();
  const { tags, fetchTags } = useTagStore();
  const {
    searchQuery,
    filters,
    setSearchQuery,
    setFilters,
    searchCards,
  } = useBrowserStore();

  // Local search state with debouncing
  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery);
  const debouncedSearchQuery = useDebounce(localSearchQuery, 150);

  // Search hints visibility
  const [showSearchHints, setShowSearchHints] = useState(false);

  // Initialize data
  useEffect(() => {
    fetchDecks();
    fetchTags();
  }, [fetchDecks, fetchTags]);

  // Perform search when debounced query changes
  useEffect(() => {
    setSearchQuery(debouncedSearchQuery);
    searchCards(debouncedSearchQuery, 500);
  }, [debouncedSearchQuery, setSearchQuery, searchCards]);

  // Expose focusSearch method
  useImperativeHandle(ref, () => ({
    focusSearch: () => {
      searchInputRef.current?.focus();
    },
  }));

  // Handle search input change
  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setLocalSearchQuery(e.target.value);
    },
    []
  );

  // Handle search input focus
  const handleSearchFocus = useCallback(() => {
    setShowSearchHints(true);
  }, []);

  // Handle search input blur
  const handleSearchBlur = useCallback(() => {
    // Delay hiding hints to allow clicking on them
    setTimeout(() => setShowSearchHints(false), 200);
  }, []);

  // Handle deck filter change
  const handleDeckFilterChange = useCallback(
    (deckId: number, checked: boolean) => {
      const newDeckIds = checked
        ? [...filters.deckIds, deckId]
        : filters.deckIds.filter((id) => id !== deckId);
      setFilters({ deckIds: newDeckIds });
    },
    [filters.deckIds, setFilters]
  );

  // Handle state filter change
  const handleStateFilterChange = useCallback(
    (state: CardState, checked: boolean) => {
      const newStates = checked
        ? [...filters.states, state]
        : filters.states.filter((s) => s !== state);
      setFilters({ states: newStates });
    },
    [filters.states, setFilters]
  );

  // Handle tag filter change
  const handleTagFilterChange = useCallback(
    (tag: string, checked: boolean) => {
      const newTags = checked
        ? [...filters.tags, tag]
        : filters.tags.filter((t) => t !== tag);
      setFilters({ tags: newTags });
    },
    [filters.tags, setFilters]
  );

  // Insert search syntax hint
  const insertSearchSyntax = useCallback((syntax: string) => {
    const input = searchInputRef.current;
    if (input) {
      const newValue = localSearchQuery
        ? `${localSearchQuery} ${syntax}`
        : syntax;
      setLocalSearchQuery(newValue);
      input.focus();
    }
  }, [localSearchQuery]);

  // Flatten deck tree for display
  const flatDecks = flattenDeckTree(deckTree);

  // Flatten tag tree for display
  const flatTags = flattenTagTree(
    useTagStore.getState().buildTagTree(tags)
  );

  return (
    <aside
      className={`
        bg-[var(--bg-secondary)] border-r border-[var(--border-primary)]
        transition-all duration-200 ease-out overflow-hidden
        ${isCollapsed ? "w-0" : "w-60"}
      `}
      aria-label="Filter panel"
    >
      <div
        className={`w-60 h-full flex flex-col ${isCollapsed ? "invisible" : "visible"}`}
      >
        {/* Panel header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-primary)]">
          <h2 className="text-subheading text-[var(--text-primary)]">Filters</h2>
          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] transition-colors duration-100"
            aria-label="Collapse filter panel"
            title="Collapse filters"
          >
            <svg
              className="w-4 h-4 text-[var(--text-secondary)]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
              />
            </svg>
          </button>
        </div>

        {/* Filter content */}
        <div className="flex-1 overflow-y-auto p-4">
          {children || (
            <div className="space-y-6">
              {/* Search input - Task 8.2.1 */}
              <FilterSection title="Search">
                <div className="relative">
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search cards..."
                    value={localSearchQuery}
                    onChange={handleSearchChange}
                    onFocus={handleSearchFocus}
                    onBlur={handleSearchBlur}
                    className="input w-full pl-9 pr-8"
                    aria-label="Search cards"
                  />
                  <svg
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-tertiary)]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                  {localSearchQuery && (
                    <button
                      onClick={() => setLocalSearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-[var(--bg-hover)] rounded"
                      aria-label="Clear search"
                    >
                      <svg
                        className="w-4 h-4 text-[var(--text-tertiary)]"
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
                  )}
                </div>

                {/* Search syntax hints - Task 8.2.9 */}
                {showSearchHints && (
                  <div className="mt-2 p-2 bg-[var(--bg-tertiary)] rounded-md text-caption">
                    <p className="text-[var(--text-secondary)] mb-2">
                      Search syntax:
                    </p>
                    <div className="space-y-1">
                      <SearchHint
                        syntax="deck:name"
                        description="Filter by deck"
                        onClick={() => insertSearchSyntax("deck:")}
                      />
                      <SearchHint
                        syntax="tag:name"
                        description="Filter by tag"
                        onClick={() => insertSearchSyntax("tag:")}
                      />
                      <SearchHint
                        syntax="is:new"
                        description="New cards"
                        onClick={() => insertSearchSyntax("is:new")}
                      />
                      <SearchHint
                        syntax="is:due"
                        description="Due cards"
                        onClick={() => insertSearchSyntax("is:due")}
                      />
                      <SearchHint
                        syntax="is:suspended"
                        description="Suspended cards"
                        onClick={() => insertSearchSyntax("is:suspended")}
                      />
                    </div>
                  </div>
                )}
              </FilterSection>

              {/* Deck filter - Task 8.2.4 */}
              <FilterSection title="Decks">
                {flatDecks.length === 0 ? (
                  <p className="text-body-sm text-[var(--text-tertiary)]">
                    No decks available
                  </p>
                ) : (
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {flatDecks.map((node) => (
                      <DeckFilterCheckbox
                        key={node.deck.id}
                        deckId={node.deck.id}
                        name={node.deck.name}
                        depth={node.depth}
                        checked={filters.deckIds.includes(node.deck.id)}
                        onChange={handleDeckFilterChange}
                      />
                    ))}
                  </div>
                )}
              </FilterSection>

              {/* State filter - Task 8.2.5 */}
              <FilterSection title="Card State">
                <div className="space-y-2">
                  <StateFilterCheckbox
                    state="new"
                    label="New"
                    color="var(--state-new)"
                    checked={filters.states.includes("new")}
                    onChange={handleStateFilterChange}
                  />
                  <StateFilterCheckbox
                    state="learning"
                    label="Learning"
                    color="var(--state-learning)"
                    checked={filters.states.includes("learning")}
                    onChange={handleStateFilterChange}
                  />
                  <StateFilterCheckbox
                    state="review"
                    label="Review"
                    color="var(--state-review)"
                    checked={filters.states.includes("review")}
                    onChange={handleStateFilterChange}
                  />
                  <StateFilterCheckbox
                    state="suspended"
                    label="Suspended"
                    color="var(--state-suspended)"
                    checked={filters.states.includes("suspended")}
                    onChange={handleStateFilterChange}
                  />
                </div>
              </FilterSection>

              {/* Tag filter - Task 8.2.6 */}
              <FilterSection title="Tags">
                {flatTags.length === 0 ? (
                  <p className="text-body-sm text-[var(--text-tertiary)]">
                    No tags available
                  </p>
                ) : (
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {flatTags.map(({ node, depth }) => (
                      <TagFilterCheckbox
                        key={node.name}
                        tag={node.name}
                        displayName={node.displayName}
                        count={node.count}
                        depth={depth}
                        checked={filters.tags.includes(node.name)}
                        onChange={handleTagFilterChange}
                      />
                    ))}
                  </div>
                )}
              </FilterSection>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
});

// Filter section wrapper
function FilterSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h3 className="text-caption font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-2">
        {title}
      </h3>
      {children}
    </div>
  );
}

// Search hint component
function SearchHint({
  syntax,
  description,
  onClick,
}: {
  syntax: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 w-full text-left hover:bg-[var(--bg-hover)] p-1 rounded transition-colors"
    >
      <code className="text-[var(--brand-primary)] font-mono text-xs">
        {syntax}
      </code>
      <span className="text-[var(--text-tertiary)]">- {description}</span>
    </button>
  );
}

// Deck filter checkbox component
function DeckFilterCheckbox({
  deckId,
  name,
  depth,
  checked,
  onChange,
}: {
  deckId: number;
  name: string;
  depth: number;
  checked: boolean;
  onChange: (deckId: number, checked: boolean) => void;
}) {
  // Get display name (last part after ::)
  const displayName = name.split("::").pop() || name;

  return (
    <label
      className="flex items-center gap-2 text-body-sm cursor-pointer hover:bg-[var(--bg-hover)] p-1 rounded transition-colors"
      style={{ paddingLeft: `${depth * 12 + 4}px` }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(deckId, e.target.checked)}
        className="w-4 h-4 rounded border-[var(--border-primary)] accent-[var(--brand-primary)]"
      />
      <span className="text-[var(--text-primary)] truncate" title={name}>
        {displayName}
      </span>
    </label>
  );
}

// State filter checkbox component
function StateFilterCheckbox({
  state,
  label,
  color,
  checked,
  onChange,
}: {
  state: CardState;
  label: string;
  color: string;
  checked: boolean;
  onChange: (state: CardState, checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-body-sm cursor-pointer hover:bg-[var(--bg-hover)] p-1 rounded transition-colors">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(state, e.target.checked)}
        className="w-4 h-4 rounded border-[var(--border-primary)] accent-[var(--brand-primary)]"
      />
      <span
        className="w-2 h-2 rounded-full flex-shrink-0"
        style={{ backgroundColor: color }}
      />
      <span className="text-[var(--text-primary)]">{label}</span>
    </label>
  );
}

// Tag filter checkbox component
function TagFilterCheckbox({
  tag,
  displayName,
  count,
  depth,
  checked,
  onChange,
}: {
  tag: string;
  displayName: string;
  count: number;
  depth: number;
  checked: boolean;
  onChange: (tag: string, checked: boolean) => void;
}) {
  return (
    <label
      className="flex items-center gap-2 text-body-sm cursor-pointer hover:bg-[var(--bg-hover)] p-1 rounded transition-colors"
      style={{ paddingLeft: `${depth * 12 + 4}px` }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(tag, e.target.checked)}
        className="w-4 h-4 rounded border-[var(--border-primary)] accent-[var(--brand-primary)]"
      />
      <span className="text-[var(--text-primary)] truncate flex-1" title={tag}>
        {displayName}
      </span>
      <span className="text-[var(--text-tertiary)] text-xs">{count}</span>
    </label>
  );
}

// Collapse button for when panel is collapsed
export function FilterPanelToggle({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="fixed left-0 top-1/2 -translate-y-1/2 z-10 p-2 bg-[var(--bg-secondary)] border border-l-0 border-[var(--border-primary)] rounded-r-md hover:bg-[var(--bg-hover)] transition-colors duration-100"
      aria-label="Expand filter panel"
      title="Show filters"
    >
      <svg
        className="w-4 h-4 text-[var(--text-secondary)]"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M13 5l7 7-7 7M5 5l7 7-7 7"
        />
      </svg>
    </button>
  );
}
