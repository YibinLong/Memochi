// GitHub-style review heatmap component (52 weeks)

import { useMemo } from "react";
import type { DailyReviewStats } from "../../types";

interface ReviewHeatmapProps {
  dailyReviews: DailyReviewStats[];
}

export function ReviewHeatmap({ dailyReviews }: ReviewHeatmapProps) {
  // Create a map of date -> review count
  const reviewMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const day of dailyReviews) {
      map.set(day.date, day.reviewCount);
    }
    return map;
  }, [dailyReviews]);

  // Generate 52 weeks of data ending today
  const weeks = useMemo(() => {
    const result: { date: string; count: number }[][] = [];
    const today = new Date();

    // Start from 52 weeks ago, aligned to start of week (Sunday)
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 364); // ~52 weeks

    // Align to Sunday
    const dayOfWeek = startDate.getDay();
    startDate.setDate(startDate.getDate() - dayOfWeek);

    let currentWeek: { date: string; count: number }[] = [];
    const currentDate = new Date(startDate);

    while (currentDate <= today) {
      const dateStr = currentDate.toISOString().split("T")[0] ?? "";
      currentWeek.push({
        date: dateStr,
        count: reviewMap.get(dateStr) ?? 0,
      });

      // If Sunday (end of week) or last day, push week
      if (currentDate.getDay() === 6 || currentDate.getTime() === today.getTime()) {
        result.push(currentWeek);
        currentWeek = [];
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Handle remaining days
    if (currentWeek.length > 0) {
      result.push(currentWeek);
    }

    return result;
  }, [reviewMap]);

  // Get color intensity based on review count
  const getColor = (count: number): string => {
    if (count === 0) return "var(--bg-tertiary)";
    if (count < 10) return "var(--success-bg)";
    if (count < 30) return "rgba(16, 185, 129, 0.5)"; // success with opacity
    if (count < 50) return "rgba(16, 185, 129, 0.75)";
    return "var(--success)";
  };

  // Get month labels
  const monthLabels = useMemo(() => {
    const labels: { month: string; weekIndex: number }[] = [];
    let lastMonth = -1;

    weeks.forEach((week, weekIndex) => {
      const firstDay = week[0];
      if (week.length > 0 && firstDay) {
        const date = new Date(firstDay.date);
        const month = date.getMonth();
        if (month !== lastMonth) {
          labels.push({
            month: date.toLocaleDateString("en-US", { month: "short" }),
            weekIndex,
          });
          lastMonth = month;
        }
      }
    });

    return labels;
  }, [weeks]);

  const dayLabels = ["", "Mon", "", "Wed", "", "Fri", ""];

  return (
    <div className="mt-4">
      {/* Month labels */}
      <div className="flex mb-1" style={{ marginLeft: 32 }}>
        {monthLabels.map((label, i) => (
          <div
            key={i}
            className="text-caption text-[var(--text-tertiary)]"
            style={{
              position: "relative",
              left: label.weekIndex * 14,
              width: 0,
              whiteSpace: "nowrap",
            }}
          >
            {label.month}
          </div>
        ))}
      </div>

      {/* Heatmap grid */}
      <div className="flex">
        {/* Day labels */}
        <div className="flex flex-col gap-0.5 mr-2 text-caption text-[var(--text-tertiary)]">
          {dayLabels.map((label, i) => (
            <div key={i} style={{ height: 12, lineHeight: "12px" }}>
              {label}
            </div>
          ))}
        </div>

        {/* Weeks */}
        <div className="flex gap-0.5 overflow-x-auto">
          {weeks.map((week, weekIndex) => (
            <div key={weekIndex} className="flex flex-col gap-0.5">
              {[0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => {
                const dayData = week.find((d) => new Date(d.date).getDay() === dayOfWeek);
                const todayStr = new Date().toISOString().split("T")[0] ?? "";
                const isToday = dayData?.date === todayStr;

                return (
                  <div
                    key={dayOfWeek}
                    className="rounded-sm transition-colors duration-100"
                    style={{
                      width: 12,
                      height: 12,
                      backgroundColor: dayData ? getColor(dayData.count) : "transparent",
                      border: isToday ? "1px solid var(--brand-primary)" : "none",
                    }}
                    title={dayData ? `${dayData.date}: ${dayData.count} reviews` : undefined}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-2 mt-4 text-caption text-[var(--text-tertiary)]">
        <span>Less</span>
        <div className="flex gap-0.5">
          {[0, 5, 20, 40, 60].map((count) => (
            <div
              key={count}
              className="rounded-sm"
              style={{
                width: 12,
                height: 12,
                backgroundColor: getColor(count),
              }}
            />
          ))}
        </div>
        <span>More</span>
      </div>
    </div>
  );
}
