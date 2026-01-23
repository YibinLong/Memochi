// SummaryPanel component for dashboard statistics

import { useMemo } from "react";
import type { DeckStats } from "../types";

interface SummaryPanelProps {
  deckStats: Map<number, DeckStats>;
  streak?: number;
  averageTimeMs?: number;
}

export function SummaryPanel({
  deckStats,
  streak = 0,
  averageTimeMs = 0,
}: SummaryPanelProps) {
  // Calculate totals from all deck stats
  const totals = useMemo(() => {
    let totalDue = 0;
    let totalNew = 0;
    let totalLearning = 0;
    let totalCards = 0;

    for (const stats of deckStats.values()) {
      totalDue += stats.dueCards;
      totalNew += stats.newCards;
      totalLearning += stats.learningCards;
      totalCards += stats.totalCards;
    }

    return { totalDue, totalNew, totalLearning, totalCards };
  }, [deckStats]);

  // Format average time
  const formatTime = (ms: number): string => {
    if (ms === 0) return "—";
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  return (
    <div className="summary-panel bg-[var(--bg-secondary)] rounded-[var(--radius-lg)] p-6">
      <h2 className="text-subheading text-[var(--text-primary)] mb-6">
        Today
      </h2>

      <div className="grid grid-cols-2 gap-4">
        {/* Due Cards */}
        <div className="stat-card">
          <div className="stat-card-label">Due</div>
          <div className="stat-card-value text-[var(--state-review)]">
            {totals.totalDue}
          </div>
        </div>

        {/* New Cards */}
        <div className="stat-card">
          <div className="stat-card-label">New</div>
          <div className="stat-card-value text-[var(--state-new)]">
            {totals.totalNew}
          </div>
        </div>

        {/* Learning */}
        <div className="stat-card">
          <div className="stat-card-label">Learning</div>
          <div className="stat-card-value text-[var(--state-learning)]">
            {totals.totalLearning}
          </div>
        </div>

        {/* Total Cards */}
        <div className="stat-card">
          <div className="stat-card-label">Total</div>
          <div className="stat-card-value">
            {totals.totalCards}
          </div>
        </div>
      </div>

      <div className="mt-6 pt-6 border-t border-[var(--border-primary)]">
        <div className="grid grid-cols-2 gap-4">
          {/* Streak */}
          <div>
            <div className="text-caption text-[var(--text-tertiary)] mb-1">
              Streak
            </div>
            <div className="text-mono text-lg text-[var(--text-primary)]">
              {streak > 0 ? (
                <span className="flex items-center gap-1">
                  {streak}
                  <span className="text-[var(--warning)]">days</span>
                </span>
              ) : (
                "—"
              )}
            </div>
          </div>

          {/* Avg Time */}
          <div>
            <div className="text-caption text-[var(--text-tertiary)] mb-1">
              Avg. Time
            </div>
            <div className="text-mono text-lg text-[var(--text-primary)]">
              {formatTime(averageTimeMs)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
