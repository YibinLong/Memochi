// Zustand store for Theme management (light/dark mode)

import { create } from "zustand";

// Theme mode types
export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

// Local storage key for persisting theme preference
const THEME_STORAGE_KEY = "memochi-theme";

// Store state interface
interface ThemeState {
  // User's explicit theme preference (light, dark, or system)
  mode: ThemeMode;
  // The actual resolved theme (light or dark) after considering system preference
  resolvedTheme: ResolvedTheme;
  // Whether the store has been initialized
  isInitialized: boolean;
}

// Store actions interface
interface ThemeActions {
  // Set the theme mode
  setMode: (mode: ThemeMode) => void;
  // Toggle between light and dark modes
  toggleTheme: () => void;
  // Initialize theme from storage and system preference
  initialize: () => void;
}

type ThemeStore = ThemeState & ThemeActions;

/**
 * Get the system's preferred color scheme
 */
function getSystemPreference(): ResolvedTheme {
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

/**
 * Resolve the actual theme based on mode and system preference
 */
function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === "system") {
    return getSystemPreference();
  }
  return mode;
}

/**
 * Apply the theme class to the document root element
 */
function applyThemeToDOM(theme: ResolvedTheme): void {
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }
}

/**
 * Save theme preference to local storage
 */
function saveToStorage(mode: ThemeMode): void {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  }
}

/**
 * Load theme preference from local storage
 */
function loadFromStorage(): ThemeMode | null {
  if (typeof localStorage !== "undefined") {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  }
  return null;
}

export const useThemeStore = create<ThemeStore>()((set, get) => ({
  // Initial state - will be properly set on initialize()
  mode: "system",
  resolvedTheme: "light",
  isInitialized: false,

  setMode: (mode: ThemeMode) => {
    const resolvedTheme = resolveTheme(mode);

    // Save to storage
    saveToStorage(mode);

    // Apply to DOM
    applyThemeToDOM(resolvedTheme);

    // Update state
    set({ mode, resolvedTheme });
  },

  toggleTheme: () => {
    const { resolvedTheme, setMode } = get();
    // Toggle based on current resolved theme, not mode
    const newMode: ThemeMode = resolvedTheme === "light" ? "dark" : "light";
    setMode(newMode);
  },

  initialize: () => {
    // Don't reinitialize
    if (get().isInitialized) return;

    // Load from storage, falling back to system preference
    const storedMode = loadFromStorage();
    const mode: ThemeMode = storedMode ?? "system";
    const resolvedTheme = resolveTheme(mode);

    // Apply to DOM
    applyThemeToDOM(resolvedTheme);

    // Listen for system preference changes
    if (typeof window !== "undefined" && window.matchMedia) {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      mediaQuery.addEventListener("change", () => {
        const currentMode = get().mode;
        if (currentMode === "system") {
          const newResolvedTheme = getSystemPreference();
          applyThemeToDOM(newResolvedTheme);
          set({ resolvedTheme: newResolvedTheme });
        }
      });
    }

    // Update state
    set({ mode, resolvedTheme, isInitialized: true });
  },
}));

// Export helper for checking if dark mode is active
export function useIsDarkMode(): boolean {
  return useThemeStore((state) => state.resolvedTheme === "dark");
}
