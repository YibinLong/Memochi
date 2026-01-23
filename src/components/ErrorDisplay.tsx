// Error display component for showing user-friendly error messages with retry

import { Button } from "./Button";

type ErrorSeverity = "error" | "warning" | "info";

interface ErrorDisplayProps {
  /** The error message to display */
  message: string;
  /** Optional title (defaults to severity-based title) */
  title?: string;
  /** Severity level affects styling */
  severity?: ErrorSeverity;
  /** Callback for retry action */
  onRetry?: () => void;
  /** Callback for dismiss action */
  onDismiss?: () => void;
  /** Custom retry button text */
  retryText?: string;
  /** Whether retry is currently in progress */
  isRetrying?: boolean;
  /** Full-page centered display vs inline */
  fullPage?: boolean;
  /** Additional technical details (shown in expandable section) */
  details?: string;
}

const severityConfig: Record<
  ErrorSeverity,
  {
    defaultTitle: string;
    bgColor: string;
    textColor: string;
    borderColor: string;
    iconBg: string;
  }
> = {
  error: {
    defaultTitle: "Something went wrong",
    bgColor: "var(--error-bg)",
    textColor: "var(--error)",
    borderColor: "var(--error)",
    iconBg: "var(--error-bg)",
  },
  warning: {
    defaultTitle: "Warning",
    bgColor: "var(--warning-bg)",
    textColor: "var(--warning)",
    borderColor: "var(--warning)",
    iconBg: "var(--warning-bg)",
  },
  info: {
    defaultTitle: "Information",
    bgColor: "var(--info-bg)",
    textColor: "var(--info)",
    borderColor: "var(--info)",
    iconBg: "var(--info-bg)",
  },
};

function getErrorIcon(severity: ErrorSeverity) {
  switch (severity) {
    case "error":
      return (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
        />
      );
    case "warning":
      return (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      );
    case "info":
      return (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      );
  }
}

/** Inline error display - suitable for embedding in pages */
export function ErrorDisplay({
  message,
  title,
  severity = "error",
  onRetry,
  onDismiss,
  retryText = "Try Again",
  isRetrying = false,
  details,
}: ErrorDisplayProps) {
  const config = severityConfig[severity];

  return (
    <div
      className="flex flex-col items-center gap-4 p-6 text-center rounded-lg border"
      style={{
        backgroundColor: config.bgColor,
        borderColor: config.borderColor,
      }}
    >
      <div
        className="w-12 h-12 rounded-full flex items-center justify-center"
        style={{ backgroundColor: config.iconBg }}
      >
        <svg
          className="w-6 h-6"
          style={{ color: config.textColor }}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          {getErrorIcon(severity)}
        </svg>
      </div>

      <div>
        <h3
          className="text-subheading mb-1"
          style={{ color: config.textColor }}
        >
          {title || config.defaultTitle}
        </h3>
        <p className="text-body text-[var(--text-secondary)]">{message}</p>
      </div>

      {details && (
        <details className="text-body-sm text-[var(--text-tertiary)] w-full max-w-md">
          <summary className="cursor-pointer hover:text-[var(--text-secondary)]">
            Technical details
          </summary>
          <pre className="mt-2 p-3 bg-[var(--bg-primary)] rounded-lg text-left overflow-auto max-h-32 text-xs">
            {details}
          </pre>
        </details>
      )}

      {(onRetry || onDismiss) && (
        <div className="flex gap-2 mt-2">
          {onRetry && (
            <Button
              variant="primary"
              size="sm"
              onClick={onRetry}
              isLoading={isRetrying}
              disabled={isRetrying}
            >
              {retryText}
            </Button>
          )}
          {onDismiss && (
            <Button variant="secondary" size="sm" onClick={onDismiss}>
              Dismiss
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Full-page error display - covers the entire viewport */
export function FullPageError({
  message,
  title,
  severity = "error",
  onRetry,
  retryText = "Try Again",
  isRetrying = false,
  details,
}: ErrorDisplayProps) {
  const config = severityConfig[severity];

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-4">
      <div className="flex flex-col items-center gap-4 max-w-md text-center">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center"
          style={{ backgroundColor: config.iconBg }}
        >
          <svg
            className="w-8 h-8"
            style={{ color: config.textColor }}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            {getErrorIcon(severity)}
          </svg>
        </div>

        <h2 className="text-heading text-[var(--text-primary)]">
          {title || config.defaultTitle}
        </h2>
        <p className="text-body text-[var(--text-secondary)]">{message}</p>

        {details && (
          <details className="text-body-sm text-[var(--text-tertiary)] w-full">
            <summary className="cursor-pointer hover:text-[var(--text-secondary)]">
              Technical details
            </summary>
            <pre className="mt-2 p-3 bg-[var(--bg-tertiary)] rounded-lg text-left overflow-auto max-h-32 text-xs">
              {details}
            </pre>
          </details>
        )}

        <div className="flex gap-2 mt-2">
          {onRetry && (
            <Button
              variant="primary"
              size="sm"
              onClick={onRetry}
              isLoading={isRetrying}
              disabled={isRetrying}
            >
              {retryText}
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.location.reload()}
          >
            Reload Page
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Compact inline error for forms and small areas */
export function InlineError({
  message,
  onRetry,
  isRetrying = false,
}: {
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 p-3 rounded-lg bg-[var(--error-bg)] border border-[var(--error)]">
      <svg
        className="w-5 h-5 text-[var(--error)] flex-shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span className="text-body text-[var(--error)] flex-1">{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          disabled={isRetrying}
          className="text-body-sm text-[var(--error)] hover:underline disabled:opacity-50"
        >
          {isRetrying ? "Retrying..." : "Retry"}
        </button>
      )}
    </div>
  );
}
