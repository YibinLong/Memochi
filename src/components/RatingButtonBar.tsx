// Rating Button Bar Component
// Implements Story 7.2: Rating Interface

import type { Rating, IntervalPreview } from "../types";

interface RatingButtonBarProps {
  intervals: IntervalPreview;
  onRate: (rating: Rating) => void;
  disabled?: boolean;
  showHints?: boolean;
}

const RATING_CONFIG: {
  rating: Rating;
  label: string;
  key: string;
  className: string;
}[] = [
  { rating: "again", label: "Again", key: "1", className: "btn-rating-again" },
  { rating: "hard", label: "Hard", key: "2", className: "btn-rating-hard" },
  { rating: "good", label: "Good", key: "3", className: "btn-rating-good" },
  { rating: "easy", label: "Easy", key: "4", className: "btn-rating-easy" },
];

export function RatingButtonBar({
  intervals,
  onRate,
  disabled = false,
  showHints = true,
}: RatingButtonBarProps) {
  return (
    <div className="rating-button-bar">
      <div className="flex items-center justify-center gap-[var(--space-3)]">
        {RATING_CONFIG.map(({ rating, label, key, className }) => (
          <button
            key={rating}
            onClick={() => onRate(rating)}
            disabled={disabled}
            className={`btn-rating ${className} ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
            title={`Press ${key} or click to rate ${label}`}
          >
            <span className="label">{label}</span>
            <span className="interval">{intervals[rating]}</span>
            {showHints && (
              <span className="key-hint text-[0.625rem] opacity-60 mt-[2px]">
                {key}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
