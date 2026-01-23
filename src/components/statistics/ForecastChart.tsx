// Bar chart for review forecast (next 14 days)

import { useMemo } from "react";
import type { ForecastDay } from "../../types";

interface ForecastChartProps {
  forecast: ForecastDay[];
}

export function ForecastChart({ forecast }: ForecastChartProps) {
  const maxCount = useMemo(() => {
    return Math.max(...forecast.map((f) => f.dueCount), 1);
  }, [forecast]);

  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) {
      return "Today";
    }
    if (date.toDateString() === tomorrow.toDateString()) {
      return "Tomorrow";
    }
    return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  };

  const getShortDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (date.toDateString() === today.toDateString()) {
      return "Today";
    }
    return date.toLocaleDateString("en-US", { day: "numeric" });
  };

  return (
    <div className="mt-4">
      {/* Chart */}
      <div className="flex items-end gap-1 h-32">
        {forecast.map((day, index) => {
          const height = (day.dueCount / maxCount) * 100;
          const isToday = index === 0;

          return (
            <div
              key={day.date}
              className="flex-1 flex flex-col items-center gap-1 group"
            >
              {/* Bar */}
              <div className="relative w-full flex items-end justify-center" style={{ height: "100%" }}>
                <div
                  className={`w-full max-w-6 rounded-t transition-all duration-200 ${
                    isToday
                      ? "bg-[var(--brand-primary)]"
                      : "bg-[var(--brand-primary)] opacity-60 group-hover:opacity-100"
                  }`}
                  style={{ height: `${Math.max(height, 2)}%` }}
                  title={`${formatDate(day.date)}: ${day.dueCount} cards`}
                />
                {/* Tooltip on hover */}
                <div className="absolute bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  <div className="bg-[var(--bg-tertiary)] px-2 py-1 rounded shadow-md whitespace-nowrap text-caption">
                    <span className="text-mono font-semibold">{day.dueCount}</span>
                    <span className="text-[var(--text-tertiary)]"> cards</span>
                  </div>
                </div>
              </div>
              {/* Date label */}
              <span
                className={`text-caption ${
                  isToday ? "text-[var(--brand-primary)] font-medium" : "text-[var(--text-tertiary)]"
                }`}
              >
                {getShortDate(day.date)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <div className="mt-4 flex items-center justify-between text-body-sm">
        <div className="text-[var(--text-secondary)]">
          Today: <span className="text-mono font-semibold text-[var(--text-primary)]">{forecast[0]?.dueCount ?? 0}</span>
        </div>
        <div className="text-[var(--text-secondary)]">
          Next 7 days:{" "}
          <span className="text-mono font-semibold text-[var(--text-primary)]">
            {forecast.slice(0, 7).reduce((sum, d) => sum + d.dueCount, 0)}
          </span>
        </div>
      </div>
    </div>
  );
}
