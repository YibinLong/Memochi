// Theme provider component that initializes theme on app startup

import { useEffect } from "react";
import { useThemeStore } from "../stores";

interface ThemeProviderProps {
  children: React.ReactNode;
}

/**
 * ThemeProvider initializes the theme store on mount and ensures
 * the correct theme class is applied to the document root.
 * This should wrap the entire application.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const initialize = useThemeStore((state) => state.initialize);

  useEffect(() => {
    // Initialize theme from localStorage and system preference
    initialize();
  }, [initialize]);

  return <>{children}</>;
}
