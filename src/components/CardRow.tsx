// Card Row component for the browser list
// Part of Task 8.1.4: Create card list component with sortable columns
// Task 8.3.9: Updated to support virtual scrolling

import type { CSSProperties } from "react";
import type { CardWithContent, CardState } from "../types";

interface CardRowProps {
  card: CardWithContent;
  isSelected: boolean;
  showCheckbox: boolean;
  onSelect: (cardId: number, multi?: boolean) => void;
  onDoubleClick?: (card: CardWithContent) => void;
  style?: CSSProperties; // For virtual scrolling positioning
}

export function CardRow({
  card,
  isSelected,
  showCheckbox,
  onSelect,
  onDoubleClick,
  style,
}: CardRowProps) {
  // Strip HTML and truncate front content for display
  const frontText = stripHtml(card.front);
  const truncatedFront =
    frontText.length > 80 ? frontText.substring(0, 80) + "..." : frontText;

  const handleClick = (e: React.MouseEvent) => {
    const multi = e.metaKey || e.ctrlKey || e.shiftKey;
    onSelect(card.card.id, multi);
  };

  const handleDoubleClick = () => {
    onDoubleClick?.(card);
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    onSelect(card.card.id, true);
  };

  return (
    <tr
      className={`
        h-10 cursor-pointer transition-colors duration-100 flex items-center
        ${isSelected
          ? "bg-[var(--brand-primary)]/10 border-l-2 border-l-[var(--brand-primary)]"
          : "hover:bg-[var(--bg-hover)] border-l-2 border-l-transparent"
        }
      `}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      role="row"
      aria-selected={isSelected}
      style={style}
    >
      {/* Checkbox column */}
      <td className="w-10 px-2">
        <div
          className={`transition-opacity duration-100 ${
            showCheckbox || isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <input
            type="checkbox"
            checked={isSelected}
            onChange={handleCheckboxChange}
            onClick={(e) => e.stopPropagation()}
            className="w-4 h-4 rounded border-[var(--border-primary)] accent-[var(--brand-primary)]"
            aria-label={`Select card: ${truncatedFront}`}
          />
        </div>
      </td>

      {/* Front content column */}
      <td className="px-3 py-2">
        <span className="text-body text-[var(--text-primary)] line-clamp-1">
          {truncatedFront || <span className="text-[var(--text-tertiary)] italic">Empty</span>}
        </span>
      </td>

      {/* Due date column */}
      <td className="w-24 px-3 py-2 text-right">
        <span className="text-mono text-body-sm text-[var(--text-secondary)]">
          {card.card.due ? formatDueDate(card.card.due) : "-"}
        </span>
      </td>

      {/* Interval column */}
      <td className="w-20 px-3 py-2 text-right">
        <span className="text-mono text-body-sm text-[var(--text-secondary)]">
          {formatInterval(card.card.interval)}
        </span>
      </td>

      {/* Ease column */}
      <td className="w-16 px-3 py-2 text-right">
        <span className="text-mono text-body-sm text-[var(--text-secondary)]">
          {Math.round(card.card.easeFactor * 100)}%
        </span>
      </td>

      {/* State column */}
      <td className="w-24 px-3 py-2">
        <CardStateBadge state={card.card.state} />
      </td>
    </tr>
  );
}

// Card state badge
function CardStateBadge({ state }: { state: CardState }) {
  const stateConfig: Record<CardState, { color: string; label: string }> = {
    new: { color: "var(--state-new)", label: "New" },
    learning: { color: "var(--state-learning)", label: "Learning" },
    review: { color: "var(--state-review)", label: "Review" },
    suspended: { color: "var(--state-suspended)", label: "Suspended" },
  };

  const config = stateConfig[state];

  return (
    <span className="inline-flex items-center gap-1.5 text-caption">
      <span
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: config.color }}
      />
      <span className="text-[var(--text-secondary)]">{config.label}</span>
    </span>
  );
}

// Utility functions
function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.textContent || "";
}

function formatDueDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor(
      (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays < -1) return `${Math.abs(diffDays)}d ago`;
    if (diffDays === -1) return "Yesterday";
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Tomorrow";
    if (diffDays < 7) return `In ${diffDays}d`;
    if (diffDays < 30) return `In ${Math.round(diffDays / 7)}w`;
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function formatInterval(interval: number): string {
  if (interval === 0) return "-";
  if (interval < 30) return `${interval}d`;
  if (interval < 365) return `${Math.round(interval / 30)}mo`;
  return `${(interval / 365).toFixed(1)}y`;
}
