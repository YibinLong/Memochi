// DeckCard component for dashboard display

import type { Deck, DeckStats } from "../types";
import { getDeckDisplayName } from "../stores/deckStore";

interface DeckCardProps {
  deck: Deck;
  stats?: DeckStats;
  depth: number;
  isSelected: boolean;
  hasMostDue: boolean;
  isLastChild: boolean;
  parentHasMoreChildren: boolean[];
  onClick: () => void;
  onDoubleClick: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

export function DeckCard({
  deck,
  stats,
  depth,
  isSelected,
  hasMostDue,
  isLastChild,
  parentHasMoreChildren,
  onClick,
  onDoubleClick,
  onContextMenu,
}: DeckCardProps) {
  const displayName = getDeckDisplayName(deck.name);
  const dueCount = stats?.dueCards ?? 0;
  const newCount = stats?.newCards ?? 0;
  const learningCount = stats?.learningCards ?? 0;
  const totalCards = stats?.totalCards ?? 0;
  const reviewedCards = totalCards - newCount - learningCount;
  const progress = totalCards > 0 ? (reviewedCards / totalCards) * 100 : 0;

  const hasDue = dueCount > 0;

  return (
    <div className="flex items-stretch">
      {/* Tree connectors for nested decks */}
      {depth > 0 && (
        <div className="flex">
          {/* Vertical lines for parent hierarchy */}
          {parentHasMoreChildren.map((hasMore, idx) => (
            <div
              key={idx}
              className="w-6 flex-shrink-0 relative"
            >
              {hasMore && (
                <div
                  className="absolute left-3 top-0 bottom-0 w-px bg-[var(--border-primary)]"
                />
              )}
            </div>
          ))}
          {/* Current level connector */}
          <div className="w-6 flex-shrink-0 relative">
            {/* Vertical line */}
            <div
              className={`absolute left-3 top-0 w-px bg-[var(--border-primary)] ${
                isLastChild ? "h-1/2" : "h-full"
              }`}
            />
            {/* Horizontal line */}
            <div
              className="absolute left-3 top-1/2 w-3 h-px bg-[var(--border-primary)]"
            />
          </div>
        </div>
      )}

      {/* Deck card content */}
      <div
        className={`
          deck-card flex-1 min-w-0
          ${hasDue || hasMostDue ? "has-due" : ""}
          ${isSelected ? "bg-[var(--bg-hover)] border-[var(--border-secondary)]" : ""}
          ${hasMostDue ? "border-l-[var(--brand-primary)]" : ""}
        `}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onDoubleClick();
          }
        }}
      >
        <div className="flex-1 min-w-0">
          <div className="deck-card-name truncate">{displayName}</div>
          {totalCards > 0 && (
            <div className="mt-2">
              <div className="progress-bar">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="deck-card-counts flex-shrink-0">
          {newCount > 0 && (
            <span className="count-new" title="New cards">
              {newCount}
            </span>
          )}
          {learningCount > 0 && (
            <span className="count-learning" title="Learning">
              {learningCount}
            </span>
          )}
          {dueCount > 0 && (
            <span className="count-due" title="Due for review">
              {dueCount}
            </span>
          )}
          {dueCount === 0 && newCount === 0 && learningCount === 0 && (
            <span className="text-[var(--text-tertiary)]">0</span>
          )}
        </div>
      </div>
    </div>
  );
}
