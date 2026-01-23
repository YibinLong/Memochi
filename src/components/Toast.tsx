// Toast Notification Component
// Implements Story 10.3: Toast Notifications and Feedback
// - Task 10.3.1: Create toast notification component
// - Task 10.3.2: Implement toast animation (slide in from top-right)
// - Task 10.3.6: Auto-dismiss toasts after 3 seconds

import { useEffect, useState } from "react";
import type { ToastType } from "../stores/toastStore";

interface ToastProps {
  id: string;
  message: string;
  type?: ToastType;
  onClose: (id: string) => void;
}

// Individual Toast component
export function Toast({ id, message, type = "success", onClose }: ToastProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  // Trigger entrance animation on mount
  useEffect(() => {
    // Small delay to ensure the element is in the DOM before animating
    const timer = requestAnimationFrame(() => {
      setIsVisible(true);
    });
    return () => cancelAnimationFrame(timer);
  }, []);

  // Handle close with exit animation
  const handleClose = () => {
    setIsExiting(true);
    // Wait for exit animation to complete before removing
    setTimeout(() => {
      onClose(id);
    }, 200);
  };

  // Style configurations based on toast type
  const styles = {
    success: {
      bg: "var(--success-bg)",
      text: "var(--success)",
      icon: "M5 13l4 4L19 7", // Checkmark
    },
    info: {
      bg: "var(--info-bg, var(--bg-tertiary))",
      text: "var(--info, var(--text-primary))",
      icon: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", // Info circle
    },
    error: {
      bg: "var(--error-bg)",
      text: "var(--error)",
      icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z", // Warning triangle
    },
    warning: {
      bg: "var(--warning-bg)",
      text: "var(--warning)",
      icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z", // Warning triangle
    },
  };

  const style = styles[type];

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`toast-item flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border border-[var(--border-primary)] max-w-sm transition-all duration-200 ease-out ${
        isVisible && !isExiting
          ? "opacity-100 translate-x-0"
          : "opacity-0 translate-x-8"
      }`}
      style={{ backgroundColor: style.bg }}
    >
      {/* Icon */}
      <svg
        className="w-5 h-5 flex-shrink-0"
        fill="none"
        stroke={style.text}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d={style.icon}
        />
      </svg>

      {/* Message */}
      <span className="text-body flex-1" style={{ color: style.text }}>
        {message}
      </span>

      {/* Close button */}
      <button
        onClick={handleClose}
        className="ml-2 text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] transition-colors p-1 rounded-md hover:bg-[var(--bg-tertiary)]"
        aria-label="Dismiss notification"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
}

// Legacy Toast props for backward compatibility with existing code (Review.tsx)
interface LegacyToastProps {
  message: string;
  isVisible: boolean;
  onClose: () => void;
  duration?: number;
  type?: "success" | "info" | "error";
}

// Legacy Toast component for backward compatibility
export function LegacyToast({
  message,
  isVisible,
  onClose,
  duration = 3000,
  type = "success",
}: LegacyToastProps) {
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    if (isVisible) {
      setIsAnimating(true);
      const timer = setTimeout(() => {
        setIsAnimating(false);
        setTimeout(onClose, 200); // Wait for fade out animation
      }, duration);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isVisible, duration, onClose]);

  if (!isVisible && !isAnimating) return null;

  const styles = {
    success: {
      bg: "var(--success-bg)",
      text: "var(--success)",
      icon: "M5 13l4 4L19 7",
    },
    info: {
      bg: "var(--info-bg, var(--bg-tertiary))",
      text: "var(--text-primary)",
      icon: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    },
    error: {
      bg: "var(--error-bg)",
      text: "var(--error)",
      icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
    },
  };

  const style = styles[type];

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`fixed top-4 right-4 z-50 transition-all duration-200 ${
        isAnimating ? "opacity-100 translate-x-0" : "opacity-0 translate-x-8"
      }`}
    >
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border border-[var(--border-primary)]"
        style={{ backgroundColor: style.bg }}
      >
        <svg
          className="w-5 h-5 flex-shrink-0"
          fill="none"
          stroke={style.text}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d={style.icon}
          />
        </svg>
        <span className="text-body" style={{ color: style.text }}>
          {message}
        </span>
        <button
          onClick={() => {
            setIsAnimating(false);
            setTimeout(onClose, 200);
          }}
          className="ml-2 text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
