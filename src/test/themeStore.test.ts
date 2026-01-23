// Tests for theme store

import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { useThemeStore, type ThemeMode, type ResolvedTheme } from "../stores/themeStore";

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string): string | null => store[key] ?? null,
    setItem: (key: string, value: string): void => {
      store[key] = value;
    },
    removeItem: (key: string): void => {
      delete store[key];
    },
    clear: (): void => {
      store = {};
    },
  };
})();

// Mock matchMedia
const createMatchMediaMock = (matches: boolean) => {
  return (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  });
};

// Setup and teardown
beforeEach(() => {
  // Reset store to initial state
  useThemeStore.setState({
    mode: "system",
    resolvedTheme: "light",
    isInitialized: false,
  });

  // Clear localStorage mock
  localStorageMock.clear();

  // Setup global mocks
  (globalThis as any).localStorage = localStorageMock;
  (globalThis as any).document = {
    documentElement: {
      classList: {
        add: () => {},
        remove: () => {},
      },
    },
  };
  (globalThis as any).window = {
    matchMedia: createMatchMediaMock(false),
  };
});

afterEach(() => {
  // Clean up global mocks
  delete (globalThis as any).localStorage;
  delete (globalThis as any).document;
  delete (globalThis as any).window;
});

describe("useThemeStore", () => {
  describe("initial state", () => {
    test("has default mode as system", () => {
      const state = useThemeStore.getState();
      expect(state.mode).toBe("system");
    });

    test("has default resolvedTheme as light", () => {
      const state = useThemeStore.getState();
      expect(state.resolvedTheme).toBe("light");
    });

    test("is not initialized by default", () => {
      const state = useThemeStore.getState();
      expect(state.isInitialized).toBe(false);
    });
  });

  describe("setMode", () => {
    test("sets light mode correctly", () => {
      const { setMode } = useThemeStore.getState();
      setMode("light");

      const state = useThemeStore.getState();
      expect(state.mode).toBe("light");
      expect(state.resolvedTheme).toBe("light");
    });

    test("sets dark mode correctly", () => {
      const { setMode } = useThemeStore.getState();
      setMode("dark");

      const state = useThemeStore.getState();
      expect(state.mode).toBe("dark");
      expect(state.resolvedTheme).toBe("dark");
    });

    test("sets system mode and resolves to system preference", () => {
      // Mock system preference as dark
      (globalThis as any).window.matchMedia = createMatchMediaMock(true);

      const { setMode } = useThemeStore.getState();
      setMode("system");

      const state = useThemeStore.getState();
      expect(state.mode).toBe("system");
      expect(state.resolvedTheme).toBe("dark");
    });

    test("persists mode to localStorage", () => {
      const { setMode } = useThemeStore.getState();
      setMode("dark");

      expect(localStorageMock.getItem("memochi-theme")).toBe("dark");
    });
  });

  describe("toggleTheme", () => {
    test("toggles from light to dark", () => {
      useThemeStore.setState({ mode: "light", resolvedTheme: "light" });

      const { toggleTheme } = useThemeStore.getState();
      toggleTheme();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("dark");
      expect(state.resolvedTheme).toBe("dark");
    });

    test("toggles from dark to light", () => {
      useThemeStore.setState({ mode: "dark", resolvedTheme: "dark" });

      const { toggleTheme } = useThemeStore.getState();
      toggleTheme();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("light");
      expect(state.resolvedTheme).toBe("light");
    });

    test("toggles from system (resolved to light) to dark", () => {
      useThemeStore.setState({ mode: "system", resolvedTheme: "light" });

      const { toggleTheme } = useThemeStore.getState();
      toggleTheme();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("dark");
      expect(state.resolvedTheme).toBe("dark");
    });

    test("toggles from system (resolved to dark) to light", () => {
      useThemeStore.setState({ mode: "system", resolvedTheme: "dark" });

      const { toggleTheme } = useThemeStore.getState();
      toggleTheme();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("light");
      expect(state.resolvedTheme).toBe("light");
    });
  });

  describe("initialize", () => {
    test("loads theme from localStorage", () => {
      localStorageMock.setItem("memochi-theme", "dark");

      const { initialize } = useThemeStore.getState();
      initialize();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("dark");
      expect(state.resolvedTheme).toBe("dark");
      expect(state.isInitialized).toBe(true);
    });

    test("defaults to system mode when localStorage is empty", () => {
      const { initialize } = useThemeStore.getState();
      initialize();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("system");
      expect(state.isInitialized).toBe(true);
    });

    test("respects system dark preference when mode is system", () => {
      (globalThis as any).window.matchMedia = createMatchMediaMock(true);

      const { initialize } = useThemeStore.getState();
      initialize();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("system");
      expect(state.resolvedTheme).toBe("dark");
    });

    test("ignores invalid localStorage values", () => {
      localStorageMock.setItem("memochi-theme", "invalid");

      const { initialize } = useThemeStore.getState();
      initialize();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("system");
    });

    test("does not reinitialize if already initialized", () => {
      useThemeStore.setState({ isInitialized: true, mode: "dark", resolvedTheme: "dark" });
      localStorageMock.setItem("memochi-theme", "light");

      const { initialize } = useThemeStore.getState();
      initialize();

      const state = useThemeStore.getState();
      expect(state.mode).toBe("dark"); // Should not change
    });
  });
});

describe("ThemeMode type", () => {
  test("accepts valid theme modes", () => {
    const modes: ThemeMode[] = ["light", "dark", "system"];
    expect(modes).toHaveLength(3);
  });
});

describe("ResolvedTheme type", () => {
  test("accepts valid resolved themes", () => {
    const themes: ResolvedTheme[] = ["light", "dark"];
    expect(themes).toHaveLength(2);
  });
});
