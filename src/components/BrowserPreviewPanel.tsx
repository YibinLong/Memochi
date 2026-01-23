// Browser Preview Panel component - right panel with card preview
// Task 8.1.3: Implement collapsible preview panel (right)

import type { CardWithContent } from "../types";

interface BrowserPreviewPanelProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  selectedCard: CardWithContent | null;
  onEdit?: (card: CardWithContent) => void;
}

export function BrowserPreviewPanel({
  isCollapsed,
  onToggleCollapse,
  selectedCard,
  onEdit,
}: BrowserPreviewPanelProps) {
  return (
    <aside
      className={`
        bg-[var(--bg-secondary)] border-l border-[var(--border-primary)]
        transition-all duration-200 ease-out overflow-hidden
        ${isCollapsed ? "w-0" : "w-80"}
      `}
      aria-label="Preview panel"
    >
      <div className={`w-80 h-full flex flex-col ${isCollapsed ? "invisible" : "visible"}`}>
        {/* Panel header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-primary)]">
          <h2 className="text-subheading text-[var(--text-primary)]">Preview</h2>
          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] transition-colors duration-100"
            aria-label="Collapse preview panel"
            title="Collapse preview"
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
                d="M13 5l7 7-7 7m-8-14l7 7-7 7"
              />
            </svg>
          </button>
        </div>

        {/* Preview content */}
        <div className="flex-1 overflow-y-auto p-4">
          {selectedCard ? (
            <div className="space-y-4">
              {/* Card front */}
              <PreviewSection title="Front">
                <div
                  className="text-body text-[var(--text-primary)] prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: selectedCard.front }}
                />
              </PreviewSection>

              {/* Card back */}
              <PreviewSection title="Back">
                <div
                  className="text-body text-[var(--text-primary)] prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: selectedCard.back }}
                />
              </PreviewSection>

              {/* Card metadata */}
              <PreviewSection title="Details">
                <dl className="space-y-2">
                  <MetadataItem label="Deck" value={selectedCard.deckName} />
                  <MetadataItem label="Type" value={selectedCard.noteTypeName} />
                  <MetadataItem
                    label="State"
                    value={
                      <CardStateBadge state={selectedCard.card.state} />
                    }
                  />
                  <MetadataItem
                    label="Due"
                    value={
                      selectedCard.card.due
                        ? formatDate(selectedCard.card.due)
                        : "Not scheduled"
                    }
                  />
                  <MetadataItem
                    label="Interval"
                    value={formatInterval(selectedCard.card.interval)}
                  />
                  <MetadataItem
                    label="Ease"
                    value={`${Math.round(selectedCard.card.easeFactor * 100)}%`}
                  />
                  <MetadataItem
                    label="Reviews"
                    value={selectedCard.card.reviewCount.toString()}
                  />
                  <MetadataItem
                    label="Lapses"
                    value={selectedCard.card.lapses.toString()}
                  />
                </dl>
              </PreviewSection>

              {/* Actions - will be enhanced in Story 8.4 */}
              {onEdit && (
                <div className="pt-4 border-t border-[var(--border-primary)]">
                  <button
                    onClick={() => onEdit(selectedCard)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[var(--brand-primary)] text-[var(--text-inverse)] rounded-lg hover:bg-[var(--brand-primary-hover)] transition-colors duration-100"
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
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                      />
                    </svg>
                    Edit Card
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center py-8">
              <svg
                className="w-12 h-12 text-[var(--text-tertiary)] mb-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <p className="text-body text-[var(--text-tertiary)]">
                Select a card to preview
              </p>
              <p className="text-caption text-[var(--text-tertiary)] mt-1">
                Click on a card in the list
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

// Preview section wrapper
function PreviewSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-[var(--bg-primary)] rounded-lg p-3 border border-[var(--border-primary)]">
      <h3 className="text-caption font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-2">
        {title}
      </h3>
      {children}
    </div>
  );
}

// Metadata item component
function MetadataItem({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex justify-between items-center text-body-sm">
      <dt className="text-[var(--text-secondary)]">{label}</dt>
      <dd className="text-[var(--text-primary)] font-medium">{value}</dd>
    </div>
  );
}

// Card state badge
function CardStateBadge({ state }: { state: string }) {
  const stateStyles: Record<string, { bg: string; text: string }> = {
    new: { bg: "var(--state-new)", text: "var(--text-inverse)" },
    learning: { bg: "var(--state-learning)", text: "var(--text-inverse)" },
    review: { bg: "var(--state-review)", text: "var(--text-inverse)" },
    suspended: { bg: "var(--state-suspended)", text: "var(--text-inverse)" },
  };

  const style = stateStyles[state] ?? stateStyles["new"];
  const bg = style?.bg ?? "var(--state-new)";
  const text = style?.text ?? "var(--text-inverse)";

  return (
    <span
      className="px-2 py-0.5 rounded text-caption font-medium capitalize"
      style={{ backgroundColor: bg, color: text }}
    >
      {state}
    </span>
  );
}

// Utility functions
function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function formatInterval(interval: number): string {
  if (interval === 0) return "New";
  if (interval === 1) return "1 day";
  if (interval < 30) return `${interval} days`;
  if (interval < 365) {
    const months = Math.round(interval / 30);
    return months === 1 ? "1 month" : `${months} months`;
  }
  const years = Math.round(interval / 365);
  return years === 1 ? "1 year" : `${years} years`;
}

// Toggle button for when panel is collapsed
export function PreviewPanelToggle({
  onClick,
}: {
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="fixed right-0 top-1/2 -translate-y-1/2 z-10 p-2 bg-[var(--bg-secondary)] border border-r-0 border-[var(--border-primary)] rounded-l-md hover:bg-[var(--bg-hover)] transition-colors duration-100"
      aria-label="Expand preview panel"
      title="Show preview"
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
  );
}
