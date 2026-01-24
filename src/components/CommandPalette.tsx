// Command Palette Component
// Implements Story 11.2: Command Palette

import { useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  useCommandPaletteStore,
  searchCommands,
  type Command,
} from "../stores/commandPaletteStore";
import { useDeckStore, useThemeStore, useToast } from "../stores";

// Icons as SVG components
const NavigateIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 12h18M12 3v18" />
  </svg>
);

const DeckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="M6 8h12M6 12h12M6 16h8" />
  </svg>
);

const CardIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M8 8h8M8 12h6" />
  </svg>
);

const ActionIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);


const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="8" />
    <path d="M21 21l-4.35-4.35" />
  </svg>
);

interface CommandPaletteProps {
  onNewCard?: () => void;
  onShowKeyboardShortcuts?: () => void;
  onImportCsv?: () => void;
  onImportApkg?: () => void;
}

export function CommandPalette({ onNewCard, onShowKeyboardShortcuts, onImportCsv, onImportApkg }: CommandPaletteProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const {
    isOpen,
    searchQuery,
    selectedIndex,
    recentCommandIds,
    close,
    setSearchQuery,
    setSelectedIndex,
    selectNext,
    selectPrevious,
    addRecentCommand,
  } = useCommandPaletteStore();

  const { decks, fetchDecks } = useDeckStore();
  const { toggleTheme, mode } = useThemeStore();
  const toast = useToast();

  // Fetch decks when palette opens
  useEffect(() => {
    if (isOpen) {
      fetchDecks();
    }
  }, [isOpen, fetchDecks]);

  // Build command list
  const commands = useMemo((): Command[] => {
    const baseCommands: Command[] = [
      // Navigation commands
      {
        id: "nav-dashboard",
        name: "Go to Dashboard",
        description: "View your decks and start reviewing",
        category: "navigation",
        shortcut: "1",
        keywords: ["home", "main", "decks", "overview"],
        action: () => navigate("/"),
      },
      {
        id: "nav-browser",
        name: "Go to Browser",
        description: "Browse and manage your cards",
        category: "navigation",
        shortcut: "2",
        keywords: ["cards", "search", "list", "filter"],
        action: () => navigate("/browser"),
      },
      {
        id: "nav-statistics",
        name: "Go to Statistics",
        description: "View your study statistics and progress",
        category: "navigation",
        shortcut: "3",
        keywords: ["stats", "progress", "analytics", "heatmap"],
        action: () => navigate("/statistics"),
      },

      // Action commands
      {
        id: "action-new-card",
        name: "New Card",
        description: "Create a new flashcard",
        category: "action",
        shortcut: "\u2318N",
        keywords: ["add", "create", "note"],
        action: () => {
          if (onNewCard) {
            onNewCard();
          } else {
            toast.info("Navigate to Dashboard to create a new card");
          }
        },
      },
      {
        id: "action-search",
        name: "Search Cards",
        description: "Search through all your cards",
        category: "action",
        shortcut: "\u2318F",
        keywords: ["find", "filter", "browse"],
        action: () => navigate("/browser"),
      },
      {
        id: "action-toggle-theme",
        name: mode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode",
        description: `Currently using ${mode === "system" ? "system" : mode} mode`,
        category: "action",
        keywords: ["dark", "light", "theme", "appearance"],
        action: () => toggleTheme(),
      },
      {
        id: "action-keyboard-shortcuts",
        name: "Keyboard Shortcuts",
        description: "View all keyboard shortcuts",
        category: "action",
        shortcut: "?",
        keywords: ["help", "keys", "hotkeys"],
        action: () => {
          if (onShowKeyboardShortcuts) {
            onShowKeyboardShortcuts();
          }
        },
      },
      {
        id: "action-import-csv",
        name: "Import CSV",
        description: "Import cards from a CSV or TSV file",
        category: "action",
        keywords: ["import", "csv", "tsv", "spreadsheet", "file", "upload"],
        action: () => {
          if (onImportCsv) {
            onImportCsv();
          } else {
            toast.info("CSV import is available from the Dashboard");
          }
        },
      },
      {
        id: "action-import-apkg",
        name: "Import APKG",
        description: "Import an Anki deck package (.apkg) file",
        category: "action",
        keywords: ["import", "apkg", "anki", "deck", "file", "package"],
        action: () => {
          if (onImportApkg) {
            onImportApkg();
          } else {
            toast.info("APKG import is available from the Dashboard");
          }
        },
      },
    ];

    // Add deck-specific commands
    const deckCommands: Command[] = decks.map((deck) => ({
      id: `deck-review-${deck.id}`,
      name: `Review: ${deck.name}`,
      description: `Start reviewing cards in ${deck.name}`,
      category: "deck" as const,
      keywords: ["study", "practice", deck.name.toLowerCase()],
      action: () => navigate(`/review/${deck.id}`),
    }));

    const deckBrowseCommands: Command[] = decks.map((deck) => ({
      id: `deck-browse-${deck.id}`,
      name: `Browse: ${deck.name}`,
      description: `View cards in ${deck.name}`,
      category: "deck" as const,
      keywords: ["cards", "list", deck.name.toLowerCase()],
      action: () => navigate(`/browser/${deck.id}`),
    }));

    return [...baseCommands, ...deckCommands, ...deckBrowseCommands];
  }, [navigate, onNewCard, onShowKeyboardShortcuts, onImportCsv, onImportApkg, toggleTheme, mode, decks, toast]);

  // Get filtered commands
  const filteredCommands = useMemo(() => {
    const searched = searchCommands(commands, searchQuery);

    // If no search query, show recent commands first
    if (!searchQuery.trim() && recentCommandIds.length > 0) {
      const recentCommands = recentCommandIds
        .map((id) => commands.find((c) => c.id === id))
        .filter((c): c is Command => c !== undefined);

      const nonRecentCommands = searched.filter((c) => !recentCommandIds.includes(c.id));

      return [...recentCommands, ...nonRecentCommands];
    }

    return searched;
  }, [commands, searchQuery, recentCommandIds]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current && isOpen) {
      const selectedElement = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex, isOpen]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        selectNext(filteredCommands.length - 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        selectPrevious();
      } else if (e.key === "Enter") {
        e.preventDefault();
        const selectedCommand = filteredCommands[selectedIndex];
        if (selectedCommand) {
          addRecentCommand(selectedCommand.id);
          close();
          selectedCommand.action();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    },
    [filteredCommands, selectedIndex, selectNext, selectPrevious, addRecentCommand, close]
  );

  // Handle command click
  const handleCommandClick = useCallback(
    (command: Command) => {
      addRecentCommand(command.id);
      close();
      command.action();
    },
    [addRecentCommand, close]
  );

  // Get icon for category
  const getCategoryIcon = (category: Command["category"]) => {
    switch (category) {
      case "navigation":
        return <NavigateIcon />;
      case "deck":
        return <DeckIcon />;
      case "card":
        return <CardIcon />;
      case "action":
        return <ActionIcon />;
      default:
        return <ActionIcon />;
    }
  };

  if (!isOpen) return null;

  const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
  const modKeySymbol = isMac ? "\u2318" : "Ctrl+";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="bg-[var(--bg-primary)] rounded-xl shadow-2xl w-full max-w-xl overflow-hidden animate-command-palette-enter"
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-primary)]">
          <span className="text-[var(--text-tertiary)]">
            <SearchIcon />
          </span>
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search..."
            className="flex-1 bg-transparent text-[var(--text-primary)] text-body
                       placeholder:text-[var(--text-tertiary)] outline-none"
          />
          <kbd className="px-2 py-1 text-xs text-[var(--text-tertiary)] bg-[var(--bg-tertiary)] rounded">
            esc
          </kbd>
        </div>

        {/* Command list */}
        <div
          ref={listRef}
          className="max-h-[50vh] overflow-y-auto py-2"
          role="listbox"
        >
          {filteredCommands.length === 0 ? (
            <div className="px-4 py-8 text-center text-[var(--text-secondary)]">
              No commands found
            </div>
          ) : (
            <>
              {/* Recent commands section header */}
              {!searchQuery.trim() && recentCommandIds.length > 0 && (
                <div className="px-4 py-1.5 text-caption text-[var(--text-tertiary)] uppercase tracking-wider">
                  Recent
                </div>
              )}

              {filteredCommands.map((command, index) => {
                // Show category header for first non-recent command
                const showCategoryHeader =
                  !searchQuery.trim() &&
                  index === recentCommandIds.length &&
                  recentCommandIds.length > 0;

                return (
                  <div key={command.id}>
                    {showCategoryHeader && (
                      <div className="px-4 py-1.5 text-caption text-[var(--text-tertiary)] uppercase tracking-wider mt-2">
                        All Commands
                      </div>
                    )}
                    <div
                      data-index={index}
                      role="option"
                      aria-selected={index === selectedIndex}
                      onClick={() => handleCommandClick(command)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors duration-fast
                        ${
                          index === selectedIndex
                            ? "bg-[var(--brand-primary)] bg-opacity-10"
                            : "hover:bg-[var(--bg-secondary)]"
                        }`}
                    >
                      {/* Icon */}
                      <span
                        className={`flex-shrink-0 ${
                          index === selectedIndex
                            ? "text-[var(--brand-primary)]"
                            : "text-[var(--text-tertiary)]"
                        }`}
                      >
                        {getCategoryIcon(command.category)}
                      </span>

                      {/* Command info */}
                      <div className="flex-1 min-w-0">
                        <div
                          className={`text-body truncate ${
                            index === selectedIndex
                              ? "text-[var(--brand-primary)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {command.name}
                        </div>
                        {command.description && (
                          <div className="text-caption text-[var(--text-tertiary)] truncate">
                            {command.description}
                          </div>
                        )}
                      </div>

                      {/* Shortcut badge */}
                      {command.shortcut && (
                        <kbd className="flex-shrink-0 px-2 py-0.5 text-xs text-[var(--text-tertiary)] bg-[var(--bg-tertiary)] rounded">
                          {command.shortcut.replace("\u2318", modKeySymbol)}
                        </kbd>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2 border-t border-[var(--border-primary)] flex items-center gap-4 text-caption text-[var(--text-tertiary)]">
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">\u2191</kbd>
            <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">\u2193</kbd>
            to navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">\u21B5</kbd>
            to select
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 bg-[var(--bg-tertiary)] rounded text-xs">esc</kbd>
            to close
          </span>
        </div>
      </div>

      <style>{`
        @keyframes command-palette-enter {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(-10px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
        .animate-command-palette-enter {
          animation: command-palette-enter 150ms cubic-bezier(0.16, 1, 0.3, 1);
        }
      `}</style>
    </div>
  );
}
