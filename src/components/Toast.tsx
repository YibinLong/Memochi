// Toast Notification Component
// Implements Story 7.4: Undo Functionality (Task 7.4.5)

import { useEffect, useState } from "react";

interface ToastProps {
  message: string;
  isVisible: boolean;
  onClose: () => void;
  duration?: number;
  type?: "success" | "info" | "error";
}

export function Toast({
  message,
  isVisible,
  onClose,
  duration = 3000,
  type = "success",
}: ToastProps) {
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

  const bgColor = {
    success: "var(--success-bg)",
    info: "var(--info-bg, var(--bg-tertiary))",
    error: "var(--error-bg)",
  }[type];

  const textColor = {
    success: "var(--success)",
    info: "var(--text-primary)",
    error: "var(--error)",
  }[type];

  const iconPath = {
    success: "M5 13l4 4L19 7",
    info: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    error: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
  }[type];

  return (
    <div
      className={`fixed top-4 right-4 z-50 transition-all duration-200 ${
        isAnimating ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2"
      }`}
    >
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border border-[var(--border-primary)]"
        style={{ backgroundColor: bgColor }}
      >
        <svg
          className="w-5 h-5 flex-shrink-0"
          fill="none"
          stroke={textColor}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d={iconPath}
          />
        </svg>
        <span className="text-body" style={{ color: textColor }}>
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
