// Global keyboard shortcuts hook

import { useEffect, useCallback } from "react";

export interface KeyboardShortcut {
  key: string;
  modKey?: boolean; // Cmd on Mac, Ctrl on Windows
  shift?: boolean;
  alt?: boolean;
  handler: () => void;
  description?: string;
}

/**
 * Hook to register global keyboard shortcuts
 */
export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[]) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const modKey = isMac ? e.metaKey : e.ctrlKey;

      for (const shortcut of shortcuts) {
        const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase();
        const modMatch = shortcut.modKey ? modKey : !modKey;
        const shiftMatch = shortcut.shift ? e.shiftKey : !e.shiftKey;
        const altMatch = shortcut.alt ? e.altKey : !e.altKey;

        if (keyMatch && modMatch && shiftMatch && altMatch) {
          // Don't trigger shortcuts when typing in inputs (unless it's a global shortcut)
          const activeElement = document.activeElement;
          const isInputActive =
            activeElement instanceof HTMLInputElement ||
            activeElement instanceof HTMLTextAreaElement ||
            activeElement instanceof HTMLSelectElement;

          // Allow Cmd+N and other global shortcuts even when in inputs
          // But don't trigger for regular typing shortcuts like Cmd+B
          if (isInputActive && !shortcut.modKey) {
            continue;
          }

          // Some shortcuts should always work
          const alwaysActiveShortcuts = ["n", "f", "k", "/"];
          if (isInputActive && shortcut.modKey && !alwaysActiveShortcuts.includes(shortcut.key.toLowerCase())) {
            continue;
          }

          e.preventDefault();
          shortcut.handler();
          return;
        }
      }
    },
    [shortcuts]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);
}

/**
 * Hook for common app-wide shortcuts
 */
export function useAppShortcuts({
  onNewCard,
  onSearch,
  onCommandPalette,
}: {
  onNewCard?: () => void;
  onSearch?: () => void;
  onCommandPalette?: () => void;
}) {
  const shortcuts: KeyboardShortcut[] = [];

  if (onNewCard) {
    shortcuts.push({
      key: "n",
      modKey: true,
      handler: onNewCard,
      description: "New Card",
    });
  }

  if (onSearch) {
    shortcuts.push({
      key: "f",
      modKey: true,
      handler: onSearch,
      description: "Search",
    });
  }

  if (onCommandPalette) {
    shortcuts.push({
      key: "k",
      modKey: true,
      handler: onCommandPalette,
      description: "Command Palette",
    });
  }

  useKeyboardShortcuts(shortcuts);
}
