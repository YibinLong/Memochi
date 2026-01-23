// Horizontal stacked bar chart for card state distribution

import { useMemo } from "react";
import type { CardStateDistribution } from "../../types";

interface CardDistributionBarProps {
  distribution: CardStateDistribution;
}

interface Segment {
  label: string;
  count: number;
  color: string;
  percentage: number;
}

export function CardDistributionBar({ distribution }: CardDistributionBarProps) {
  const { segments, total } = useMemo(() => {
    const total =
      distribution.newCount +
      distribution.learningCount +
      distribution.youngCount +
      distribution.matureCount +
      distribution.suspendedCount;

    if (total === 0) {
      return { segments: [], total: 0 };
    }

    const segments: Segment[] = [
      {
        label: "New",
        count: distribution.newCount,
        color: "var(--state-new)",
        percentage: (distribution.newCount / total) * 100,
      },
      {
        label: "Learning",
        count: distribution.learningCount,
        color: "var(--state-learning)",
        percentage: (distribution.learningCount / total) * 100,
      },
      {
        label: "Young",
        count: distribution.youngCount,
        color: "rgba(16, 185, 129, 0.6)", // lighter green
        percentage: (distribution.youngCount / total) * 100,
      },
      {
        label: "Mature",
        count: distribution.matureCount,
        color: "var(--state-review)",
        percentage: (distribution.matureCount / total) * 100,
      },
      {
        label: "Suspended",
        count: distribution.suspendedCount,
        color: "var(--state-suspended)",
        percentage: (distribution.suspendedCount / total) * 100,
      },
    ].filter((s) => s.count > 0);

    return { segments, total };
  }, [distribution]);

  if (total === 0) {
    return (
      <div className="mt-4 text-body-sm text-[var(--text-tertiary)] text-center py-8">
        No cards in collection
      </div>
    );
  }

  return (
    <div className="mt-4">
      {/* Stacked bar */}
      <div className="h-6 rounded-md overflow-hidden flex">
        {segments.map((segment, index) => (
          <div
            key={segment.label}
            className="h-full transition-all duration-300 relative group"
            style={{
              width: `${segment.percentage}%`,
              backgroundColor: segment.color,
              marginLeft: index > 0 ? 1 : 0,
            }}
            title={`${segment.label}: ${segment.count} (${segment.percentage.toFixed(1)}%)`}
          >
            {/* Show percentage if wide enough */}
            {segment.percentage >= 10 && (
              <span className="absolute inset-0 flex items-center justify-center text-caption font-medium text-white">
                {segment.percentage.toFixed(0)}%
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-4">
        {segments.map((segment) => (
          <div key={segment.label} className="flex items-center gap-2">
            <div
              className="w-3 h-3 rounded"
              style={{ backgroundColor: segment.color }}
            />
            <span className="text-body-sm text-[var(--text-secondary)]">
              {segment.label}
            </span>
            <span className="text-mono text-body-sm text-[var(--text-primary)]">
              {segment.count}
            </span>
          </div>
        ))}
      </div>

      {/* Total */}
      <div className="mt-3 text-body-sm text-[var(--text-tertiary)]">
        Total: <span className="text-mono font-semibold text-[var(--text-primary)]">{total}</span> cards
      </div>
    </div>
  );
}
