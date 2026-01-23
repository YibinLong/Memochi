// Keyboard shortcuts help modal
// Story 10.2: Global Navigation and Keyboard Shortcuts - Task 10.2.6

import { useEffect, useCallback } from "react";

interface ShortcutGroup {
  title: string;
  shortcuts: {
    keys: string[];
    description: string;
  }[];
}

const shortcutGroups: ShortcutGroup[] = [
  {
    title: "Navigation",
    shortcuts: [
      { keys: ["1"], description: "Go to Decks" },
      { keys: ["2"], description: "Go to Browse" },
      { keys: ["3"], description: "Go to Statistics" },
      { keys: ["Esc"], description: "Go back / Close dialog" },
      { keys: ["?"], description: "Show keyboard shortcuts" },
    ],
  },
  {
    title: "General",
    shortcuts: [
      { keys: ["⌘", "N"], description: "Create new card/deck" },
      { keys: ["⌘", "F"], description: "Focus search" },
    ],
  },
  {
    title: "Review Session",
    shortcuts: [
      { keys: ["Space"], description: "Flip card" },
      { keys: ["1"], description: "Rate: Again" },
      { keys: ["2"], description: "Rate: Hard" },
      { keys: ["3"], description: "Rate: Good" },
      { keys: ["4"], description: "Rate: Easy" },
      { keys: ["U"], description: "Undo last rating" },
      { keys: ["⌘", "Z"], description: "Undo last rating" },
    ],
  },
  {
    title: "Card Browser",
    shortcuts: [
      { keys: ["⌘", "F"], description: "Focus search" },
      { keys: ["⌘", "A"], description: "Select all cards" },
      { keys: ["↑", "↓"], description: "Navigate cards" },
      { keys: ["Enter"], description: "Edit selected card" },
      { keys: ["Esc"], description: "Clear selection" },
    ],
  },
  {
    title: "Dashboard",
    shortcuts: [
      { keys: ["Enter"], description: "Start review of selected deck" },
      { keys: ["⌘", "N"], description: "Create new deck" },
    ],
  },
];

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  // Close on Escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
    return undefined;
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Modal */}
      <div
        className="relative bg-[var(--bg-primary)] rounded-lg shadow-lg max-w-2xl w-full max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-primary)]">
          <h2 className="text-heading text-[var(--text-primary)]">
            Keyboard Shortcuts
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto max-h-[calc(80vh-64px)]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {shortcutGroups.map((group) => (
              <div key={group.title}>
                <h3 className="text-subheading text-[var(--text-primary)] mb-3">
                  {group.title}
                </h3>
                <div className="space-y-2">
                  {group.shortcuts.map((shortcut, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between py-1"
                    >
                      <span className="text-body text-[var(--text-secondary)]">
                        {shortcut.description}
                      </span>
                      <div className="flex items-center gap-1">
                        {shortcut.keys.map((key, keyIdx) => (
                          <span key={keyIdx}>
                            <span className="kbd">{key}</span>
                            {keyIdx < shortcut.keys.length - 1 && (
                              <span className="text-[var(--text-tertiary)] mx-1">+</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer hint */}
        <div className="p-4 border-t border-[var(--border-primary)] text-center">
          <span className="text-body-sm text-[var(--text-tertiary)]">
            Press <span className="kbd">Esc</span> to close
          </span>
        </div>
      </div>
    </div>
  );
}
