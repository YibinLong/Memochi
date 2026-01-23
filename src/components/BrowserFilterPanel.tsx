// Browser Filter Panel component - left panel with filters
// Task 8.1.2: Implement collapsible filter panel (left)

import type { ReactNode } from "react";

interface BrowserFilterPanelProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  children?: ReactNode;
}

export function BrowserFilterPanel({
  isCollapsed,
  onToggleCollapse,
  children,
}: BrowserFilterPanelProps) {
  return (
    <aside
      className={`
        bg-[var(--bg-secondary)] border-r border-[var(--border-primary)]
        transition-all duration-200 ease-out overflow-hidden
        ${isCollapsed ? "w-0" : "w-60"}
      `}
      aria-label="Filter panel"
    >
      <div className={`w-60 h-full flex flex-col ${isCollapsed ? "invisible" : "visible"}`}>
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
              {/* Search placeholder - will be implemented in Story 8.2 */}
              <FilterSection title="Search">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search cards..."
                    className="input w-full pl-9"
                    disabled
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
                </div>
                <p className="text-caption text-[var(--text-tertiary)] mt-2">
                  Search will be available in the next update
                </p>
              </FilterSection>

              {/* Deck filter placeholder - will be implemented in Story 8.2 */}
              <FilterSection title="Decks">
                <p className="text-body-sm text-[var(--text-tertiary)]">
                  Deck filters coming soon
                </p>
              </FilterSection>

              {/* State filter placeholder - will be implemented in Story 8.2 */}
              <FilterSection title="Card State">
                <div className="space-y-2">
                  <FilterCheckbox label="New" color="var(--state-new)" disabled />
                  <FilterCheckbox label="Learning" color="var(--state-learning)" disabled />
                  <FilterCheckbox label="Review" color="var(--state-review)" disabled />
                  <FilterCheckbox label="Suspended" color="var(--state-suspended)" disabled />
                </div>
              </FilterSection>

              {/* Tag filter placeholder - will be implemented in Story 8.2 */}
              <FilterSection title="Tags">
                <p className="text-body-sm text-[var(--text-tertiary)]">
                  Tag filters coming soon
                </p>
              </FilterSection>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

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

// Filter checkbox component (placeholder)
function FilterCheckbox({
  label,
  color,
  disabled,
}: {
  label: string;
  color: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex items-center gap-2 text-body-sm cursor-pointer ${
        disabled ? "opacity-50 cursor-not-allowed" : ""
      }`}
    >
      <input
        type="checkbox"
        disabled={disabled}
        className="w-4 h-4 rounded border-[var(--border-primary)] accent-[var(--brand-primary)]"
      />
      <span
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="text-[var(--text-primary)]">{label}</span>
    </label>
  );
}

// Collapse button for when panel is collapsed
export function FilterPanelToggle({
  onClick,
}: {
  onClick: () => void;
}) {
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
