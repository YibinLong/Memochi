// Toast Notification Store
// Implements Story 10.3: Toast Notifications and Feedback

import { create } from "zustand";

export type ToastType = "success" | "info" | "error" | "warning";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration: number;
  createdAt: number;
}

interface ToastState {
  toasts: Toast[];
}

interface ToastActions {
  addToast: (message: string, type?: ToastType, duration?: number) => string;
  removeToast: (id: string) => void;
  clearAllToasts: () => void;
  // Convenience methods
  success: (message: string, duration?: number) => string;
  error: (message: string, duration?: number) => string;
  info: (message: string, duration?: number) => string;
  warning: (message: string, duration?: number) => string;
}

// Default auto-dismiss duration (3 seconds per Task 10.3.6)
const DEFAULT_DURATION = 3000;

// Maximum number of toasts to show at once
const MAX_TOASTS = 5;

// Generate unique ID for each toast
function generateId(): string {
  return `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export const useToastStore = create<ToastState & ToastActions>((set, get) => ({
  toasts: [],

  addToast: (message: string, type: ToastType = "info", duration: number = DEFAULT_DURATION): string => {
    const id = generateId();
    const toast: Toast = {
      id,
      message,
      type,
      duration,
      createdAt: Date.now(),
    };

    set((state) => {
      // Limit the number of toasts
      const newToasts = [...state.toasts, toast];
      if (newToasts.length > MAX_TOASTS) {
        // Remove oldest toasts
        return { toasts: newToasts.slice(-MAX_TOASTS) };
      }
      return { toasts: newToasts };
    });

    // Auto-dismiss after duration
    if (duration > 0) {
      setTimeout(() => {
        get().removeToast(id);
      }, duration);
    }

    return id;
  },

  removeToast: (id: string) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  clearAllToasts: () => {
    set({ toasts: [] });
  },

  // Convenience methods
  success: (message: string, duration?: number) => {
    return get().addToast(message, "success", duration);
  },

  error: (message: string, duration?: number) => {
    // Errors should stay longer by default (5 seconds)
    return get().addToast(message, "error", duration ?? 5000);
  },

  info: (message: string, duration?: number) => {
    return get().addToast(message, "info", duration);
  },

  warning: (message: string, duration?: number) => {
    return get().addToast(message, "warning", duration ?? 4000);
  },
}));

// Hook to get just the toast actions (for components that only need to show toasts)
export function useToast() {
  const { success, error, info, warning, addToast, removeToast, clearAllToasts } = useToastStore();
  return { success, error, info, warning, addToast, removeToast, clearAllToasts };
}
