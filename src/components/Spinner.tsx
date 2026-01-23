// Loading spinner component with multiple sizes

type SpinnerSize = "sm" | "md" | "lg" | "xl";

interface SpinnerProps {
  size?: SpinnerSize;
  className?: string;
  /** Screen reader label for accessibility */
  label?: string;
}

const sizeClasses: Record<SpinnerSize, string> = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
  xl: "h-12 w-12",
};

export function Spinner({
  size = "md",
  className = "",
  label = "Loading...",
}: SpinnerProps) {
  return (
    <div role="status" aria-label={label} className={`inline-flex ${className}`}>
      <svg
        className={`animate-spin ${sizeClasses[size]} text-[var(--brand-primary)]`}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Full-page loading spinner overlay */
interface PageSpinnerProps {
  message?: string;
}

export function PageSpinner({ message }: PageSpinnerProps) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-[var(--bg-primary)]/80 backdrop-blur-sm z-50">
      <Spinner size="xl" label={message || "Loading..."} />
      {message && (
        <p className="mt-4 text-[var(--text-secondary)] text-sm">{message}</p>
      )}
    </div>
  );
}

/** Inline loading spinner with optional text */
interface InlineSpinnerProps {
  message?: string;
  size?: SpinnerSize;
}

export function InlineSpinner({ message, size = "sm" }: InlineSpinnerProps) {
  return (
    <div className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
      <Spinner size={size} label={message || "Loading..."} />
      {message && <span className="text-sm">{message}</span>}
    </div>
  );
}
