// Browser Card List component - center panel with card table
// Task 8.1.4: Create card list component with sortable columns
// Task 8.3.9: Implement virtual scrolling for performance with large lists

import { useCallback, useMemo, useRef, useEffect } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { CardWithContent } from "../types";
import type { SortField, SortOrder } from "../stores/browserStore";
import { CardRow } from "./CardRow";

interface BrowserCardListProps {
  cards: CardWithContent[];
  selectedCardIds: Set<number>;
  sortField: SortField;
  sortOrder: SortOrder;
  isLoading: boolean;
  onSelectCard: (cardId: number, multi?: boolean) => void;
  onSortChange: (field: SortField) => void;
  onCardDoubleClick?: (card: CardWithContent) => void;
}

// Fixed row height for virtual scrolling (40px as per Task 8.3.1)
const ROW_HEIGHT = 40;

export function BrowserCardList({
  cards,
  selectedCardIds,
  sortField,
  sortOrder,
  isLoading,
  onSelectCard,
  onSortChange,
  onCardDoubleClick,
}: BrowserCardListProps) {
  const showCheckbox = selectedCardIds.size > 0;
  const parentRef = useRef<HTMLDivElement>(null);

  // Sort cards based on current sort settings
  const sortedCards = useMemo(() => {
    const sorted = [...cards].sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case "front":
          comparison = stripHtml(a.front).localeCompare(stripHtml(b.front));
          break;
        case "due":
          const aDate = a.card.due ? new Date(a.card.due).getTime() : Infinity;
          const bDate = b.card.due ? new Date(b.card.due).getTime() : Infinity;
          comparison = aDate - bDate;
          break;
        case "interval":
          comparison = a.card.interval - b.card.interval;
          break;
        case "ease":
          comparison = a.card.easeFactor - b.card.easeFactor;
          break;
        case "tags":
          // Sort by state as a proxy for tags (will be enhanced later)
          comparison = a.card.state.localeCompare(b.card.state);
          break;
      }

      return sortOrder === "asc" ? comparison : -comparison;
    });

    return sorted;
  }, [cards, sortField, sortOrder]);

  // Virtual scrolling - Task 8.3.9
  const rowVirtualizer = useVirtualizer({
    count: sortedCards.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10, // Render 10 extra items above/below for smooth scrolling
  });

  // Scroll selected card into view when selection changes via keyboard
  useEffect(() => {
    if (selectedCardIds.size === 1) {
      const selectedId = Array.from(selectedCardIds)[0];
      const selectedIndex = sortedCards.findIndex((c) => c.card.id === selectedId);
      if (selectedIndex !== -1) {
        rowVirtualizer.scrollToIndex(selectedIndex, { align: "auto" });
      }
    }
  }, [selectedCardIds, sortedCards, rowVirtualizer]);

  const handleColumnClick = useCallback(
    (field: SortField) => {
      onSortChange(field);
    },
    [onSortChange]
  );

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <svg
            className="animate-spin h-8 w-8 text-[var(--brand-primary)]"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <span className="text-body text-[var(--text-secondary)]">
            Loading cards...
          </span>
        </div>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center py-12">
          <svg
            className="w-16 h-16 text-[var(--text-tertiary)]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <div>
            <h3 className="text-heading text-[var(--text-primary)] mb-1">
              No cards found
            </h3>
            <p className="text-body text-[var(--text-secondary)]">
              Select a deck or adjust your filters to see cards
            </p>
          </div>
        </div>
      </div>
    );
  }

  const virtualItems = rowVirtualizer.getVirtualItems();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Card count header */}
      <div className="px-4 py-2 border-b border-[var(--border-primary)] bg-[var(--bg-primary)]">
        <span className="text-body-sm text-[var(--text-secondary)]">
          {cards.length} {cards.length === 1 ? "card" : "cards"}
          {selectedCardIds.size > 0 && (
            <span className="ml-2 text-[var(--brand-primary)]">
              ({selectedCardIds.size} selected)
            </span>
          )}
        </span>
      </div>

      {/* Table container with virtual scrolling */}
      <div className="flex-1 overflow-hidden">
        {/* Fixed header */}
        <div className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
          <table className="w-full border-collapse" role="grid">
            <thead>
              <tr>
                {/* Checkbox header */}
                <th className="w-10 px-2 py-2">
                  <span className="sr-only">Select</span>
                </th>

                {/* Front column */}
                <SortableHeader
                  field="front"
                  label="Front"
                  currentField={sortField}
                  sortOrder={sortOrder}
                  onClick={handleColumnClick}
                  align="left"
                />

                {/* Due column */}
                <SortableHeader
                  field="due"
                  label="Due"
                  currentField={sortField}
                  sortOrder={sortOrder}
                  onClick={handleColumnClick}
                  align="right"
                  width="w-24"
                />

                {/* Interval column */}
                <SortableHeader
                  field="interval"
                  label="Interval"
                  currentField={sortField}
                  sortOrder={sortOrder}
                  onClick={handleColumnClick}
                  align="right"
                  width="w-20"
                />

                {/* Ease column */}
                <SortableHeader
                  field="ease"
                  label="Ease"
                  currentField={sortField}
                  sortOrder={sortOrder}
                  onClick={handleColumnClick}
                  align="right"
                  width="w-16"
                />

                {/* State column */}
                <th className="w-24 px-3 py-2 text-left">
                  <span className="text-caption font-medium text-[var(--text-tertiary)] uppercase tracking-wider">
                    State
                  </span>
                </th>
              </tr>
            </thead>
          </table>
        </div>

        {/* Virtualized scrollable body */}
        <div
          ref={parentRef}
          className="overflow-auto"
          style={{ height: "calc(100% - 41px)" }} // Subtract header height
        >
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            <table className="w-full border-collapse" role="grid">
              <tbody className="group">
                {virtualItems.map((virtualItem) => {
                  const card = sortedCards[virtualItem.index];
                  if (!card) return null;
                  return (
                    <CardRow
                      key={card.card.id}
                      card={card}
                      isSelected={selectedCardIds.has(card.card.id)}
                      showCheckbox={showCheckbox}
                      onSelect={onSelectCard}
                      onDoubleClick={onCardDoubleClick}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: `${virtualItem.size}px`,
                        transform: `translateY(${virtualItem.start}px)`,
                      }}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// Sortable column header component
interface SortableHeaderProps {
  field: SortField;
  label: string;
  currentField: SortField;
  sortOrder: SortOrder;
  onClick: (field: SortField) => void;
  align?: "left" | "right";
  width?: string;
}

function SortableHeader({
  field,
  label,
  currentField,
  sortOrder,
  onClick,
  align = "left",
  width = "",
}: SortableHeaderProps) {
  const isActive = currentField === field;

  return (
    <th
      className={`${width} px-3 py-2 cursor-pointer hover:bg-[var(--bg-hover)] transition-colors duration-100`}
      onClick={() => onClick(field)}
    >
      <div
        className={`flex items-center gap-1 ${
          align === "right" ? "justify-end" : "justify-start"
        }`}
      >
        <span
          className={`text-caption font-medium uppercase tracking-wider ${
            isActive ? "text-[var(--brand-primary)]" : "text-[var(--text-tertiary)]"
          }`}
        >
          {label}
        </span>
        <SortIndicator isActive={isActive} order={sortOrder} />
      </div>
    </th>
  );
}

// Sort indicator icon
function SortIndicator({
  isActive,
  order,
}: {
  isActive: boolean;
  order: SortOrder;
}) {
  if (!isActive) {
    return (
      <svg
        className="w-3 h-3 text-[var(--text-disabled)]"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
        />
      </svg>
    );
  }

  return (
    <svg
      className="w-3 h-3 text-[var(--brand-primary)]"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      {order === "asc" ? (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M5 15l7-7 7 7"
        />
      ) : (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M19 9l-7 7-7-7"
        />
      )}
    </svg>
  );
}

// Utility function
function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.textContent || "";
}
