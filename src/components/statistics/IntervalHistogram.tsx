// Histogram showing interval distribution

import { useMemo } from "react";
import type { IntervalBucket } from "../../types";

interface IntervalHistogramProps {
  intervals: IntervalBucket[];
}

export function IntervalHistogram({ intervals }: IntervalHistogramProps) {
  const maxCount = useMemo(() => {
    return Math.max(...intervals.map((i) => i.count), 1);
  }, [intervals]);

  const totalCards = useMemo(() => {
    return intervals.reduce((sum, i) => sum + i.count, 0);
  }, [intervals]);

  if (intervals.length === 0 || totalCards === 0) {
    return (
      <div className="mt-4 text-body-sm text-[var(--text-tertiary)] text-center py-8">
        No interval data available
      </div>
    );
  }

  return (
    <div className="mt-4">
      {/* Histogram bars */}
      <div className="flex items-end gap-1 h-32">
        {intervals.map((bucket, index) => {
          const height = (bucket.count / maxCount) * 100;
          const percentage = (bucket.count / totalCards) * 100;

          return (
            <div
              key={index}
              className="flex-1 flex flex-col items-center gap-1 group"
            >
              {/* Bar */}
              <div className="relative w-full flex items-end justify-center" style={{ height: "100%" }}>
                <div
                  className="w-full max-w-8 rounded-t bg-[var(--brand-secondary)] opacity-70 group-hover:opacity-100 transition-opacity duration-200"
                  style={{ height: `${Math.max(height, 2)}%` }}
                  title={`${bucket.label}: ${bucket.count} cards (${percentage.toFixed(1)}%)`}
                />
                {/* Tooltip on hover */}
                <div className="absolute bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  <div className="bg-[var(--bg-tertiary)] px-2 py-1 rounded shadow-md whitespace-nowrap text-caption">
                    <span className="text-mono font-semibold">{bucket.count}</span>
                    <span className="text-[var(--text-tertiary)]"> cards</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* X-axis labels */}
      <div className="flex gap-1 mt-2">
        {intervals.map((bucket, index) => (
          <div
            key={index}
            className="flex-1 text-center text-caption text-[var(--text-tertiary)] truncate"
            title={bucket.label}
          >
            {bucket.label}
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="mt-4 text-body-sm text-[var(--text-tertiary)]">
        Total review cards: <span className="text-mono font-semibold text-[var(--text-primary)]">{totalCards}</span>
      </div>
    </div>
  );
}
