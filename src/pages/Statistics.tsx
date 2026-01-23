// Statistics page - dashboard with visualizations

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { invoke } from "@tauri-apps/api/core";
import type { ComprehensiveStats } from "../types";
import { Button } from "../components/Button";
import { ThemeToggle } from "../components/ThemeToggle";
import { StatCard } from "../components/statistics/StatCard";
import { CircularProgress } from "../components/statistics/CircularProgress";
import { ReviewHeatmap } from "../components/statistics/ReviewHeatmap";
import { ForecastChart } from "../components/statistics/ForecastChart";
import { CardDistributionBar } from "../components/statistics/CardDistributionBar";
import { IntervalHistogram } from "../components/statistics/IntervalHistogram";

export function Statistics() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<ComprehensiveStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch statistics on mount
  useEffect(() => {
    const fetchStats = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const data = await invoke<ComprehensiveStats>("get_comprehensive_stats", {
          daysOfHistory: 365, // Full year for heatmap
          forecastDays: 14,
        });
        setStats(data);
      } catch (err) {
        setError(String(err));
        console.error("Failed to fetch statistics:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // Escape to go back to dashboard
      if (e.key === "Escape") {
        e.preventDefault();
        navigate("/");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  // Format time in minutes and hours
  const formatStudyTime = useCallback((ms: number): string => {
    const minutes = Math.floor(ms / 60000);
    if (minutes < 60) {
      return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  }, []);

  // Get today's stats from daily reviews
  const getTodayStats = useCallback(() => {
    if (!stats?.dailyReviews.length) return null;
    const today = new Date().toISOString().split("T")[0];
    return stats.dailyReviews.find((d) => d.date === today);
  }, [stats]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-[var(--brand-primary)] border-t-transparent rounded-full animate-spin" />
          <p className="text-body text-[var(--text-secondary)]">Loading statistics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="w-12 h-12 rounded-full bg-[var(--error-bg)] flex items-center justify-center">
            <svg className="w-6 h-6 text-[var(--error)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <p className="text-body text-[var(--text-primary)]">Failed to load statistics</p>
          <p className="text-body-sm text-[var(--text-secondary)]">{error}</p>
          <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  const todayStats = getTodayStats();

  return (
    <div className="min-h-screen bg-[var(--bg-primary)]">
      {/* Header */}
      <header className="border-b border-[var(--border-primary)] bg-[var(--bg-primary)]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              className="p-2 rounded-md hover:bg-[var(--bg-hover)] transition-colors duration-100"
              onClick={() => navigate("/")}
              title="Back to Dashboard"
            >
              <svg className="w-5 h-5 text-[var(--text-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-display-md text-[var(--text-primary)]">Statistics</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/browser")}
              leftIcon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
              }
            >
              Browse
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Top stat cards row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard
            label="Today"
            value={todayStats?.reviewCount ?? 0}
            subtitle="reviews"
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            }
          />
          <StatCard
            label="Streak"
            value={stats?.streak.currentStreak ?? 0}
            subtitle="days"
            trend={stats?.streak.currentStreak === stats?.streak.longestStreak && (stats?.streak.currentStreak ?? 0) > 0 ? "Best!" : undefined}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" />
              </svg>
            }
          />
          <StatCard
            label="Total Cards"
            value={stats?.basic.totalCards ?? 0}
            subtitle="in collection"
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            }
          />
          <StatCard
            label="Time Studied"
            value={formatStudyTime(todayStats?.timeSpentMs ?? 0)}
            subtitle="today"
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
        </div>

        {/* Second row - Retention + Card Distribution */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Retention Rate */}
          <div className="stat-card">
            <h3 className="stat-card-label">Retention Rate</h3>
            <div className="flex items-center gap-6">
              <CircularProgress
                value={stats?.retention.retentionRate ?? 0}
                size={120}
                strokeWidth={10}
              />
              <div className="flex-1">
                <p className="text-body-sm text-[var(--text-secondary)] mb-2">
                  Cards without lapses
                </p>
                <p className="text-mono text-[var(--text-primary)]">
                  <span className="text-lg font-semibold">{stats?.retention.cardsNotLapsed ?? 0}</span>
                  <span className="text-[var(--text-tertiary)]"> / {stats?.retention.totalReviewCards ?? 0}</span>
                </p>
                <p className="text-body-sm text-[var(--text-secondary)] mt-2">
                  Total lapses: <span className="text-mono">{stats?.retention.totalLapses ?? 0}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Card Distribution */}
          <div className="stat-card">
            <h3 className="stat-card-label">Card Distribution</h3>
            {stats?.cardDistribution && (
              <CardDistributionBar distribution={stats.cardDistribution} />
            )}
          </div>
        </div>

        {/* Answer Accuracy */}
        <div className="stat-card mb-8">
          <h3 className="stat-card-label">Answer Breakdown</h3>
          <div className="grid grid-cols-4 gap-4 mt-4">
            <div className="text-center">
              <div className="w-full h-2 rounded-full bg-[var(--bg-tertiary)] mb-2">
                <div
                  className="h-full rounded-full bg-[var(--rating-again)]"
                  style={{ width: `${stats?.answerAccuracy.againPercent ?? 0}%` }}
                />
              </div>
              <p className="text-mono text-lg font-semibold text-[var(--rating-again)]">
                {stats?.answerAccuracy.againPercent?.toFixed(1) ?? 0}%
              </p>
              <p className="text-caption text-[var(--text-tertiary)]">Again</p>
            </div>
            <div className="text-center">
              <div className="w-full h-2 rounded-full bg-[var(--bg-tertiary)] mb-2">
                <div
                  className="h-full rounded-full bg-[var(--rating-hard)]"
                  style={{ width: `${stats?.answerAccuracy.hardPercent ?? 0}%` }}
                />
              </div>
              <p className="text-mono text-lg font-semibold text-[var(--rating-hard)]">
                {stats?.answerAccuracy.hardPercent?.toFixed(1) ?? 0}%
              </p>
              <p className="text-caption text-[var(--text-tertiary)]">Hard</p>
            </div>
            <div className="text-center">
              <div className="w-full h-2 rounded-full bg-[var(--bg-tertiary)] mb-2">
                <div
                  className="h-full rounded-full bg-[var(--rating-good)]"
                  style={{ width: `${stats?.answerAccuracy.goodPercent ?? 0}%` }}
                />
              </div>
              <p className="text-mono text-lg font-semibold text-[var(--rating-good)]">
                {stats?.answerAccuracy.goodPercent?.toFixed(1) ?? 0}%
              </p>
              <p className="text-caption text-[var(--text-tertiary)]">Good</p>
            </div>
            <div className="text-center">
              <div className="w-full h-2 rounded-full bg-[var(--bg-tertiary)] mb-2">
                <div
                  className="h-full rounded-full bg-[var(--rating-easy)]"
                  style={{ width: `${stats?.answerAccuracy.easyPercent ?? 0}%` }}
                />
              </div>
              <p className="text-mono text-lg font-semibold text-[var(--rating-easy)]">
                {stats?.answerAccuracy.easyPercent?.toFixed(1) ?? 0}%
              </p>
              <p className="text-caption text-[var(--text-tertiary)]">Easy</p>
            </div>
          </div>
          <p className="text-body-sm text-[var(--text-tertiary)] text-center mt-4">
            Total reviews: <span className="text-mono">{stats?.answerAccuracy.totalReviews ?? 0}</span>
          </p>
        </div>

        {/* Review Heatmap */}
        <div className="stat-card mb-8">
          <h3 className="stat-card-label">Review Activity</h3>
          {stats?.dailyReviews && (
            <ReviewHeatmap dailyReviews={stats.dailyReviews} />
          )}
        </div>

        {/* Forecast and Interval Distribution */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Forecast */}
          <div className="stat-card">
            <h3 className="stat-card-label">Review Forecast (Next 14 Days)</h3>
            {stats?.forecast && <ForecastChart forecast={stats.forecast} />}
          </div>

          {/* Interval Distribution */}
          <div className="stat-card">
            <h3 className="stat-card-label">Interval Distribution</h3>
            {stats?.intervalDistribution && (
              <IntervalHistogram intervals={stats.intervalDistribution} />
            )}
          </div>
        </div>

        {/* Additional stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Longest Streak"
            value={stats?.streak.longestStreak ?? 0}
            subtitle="days"
          />
          <StatCard
            label="Study Days"
            value={stats?.streak.totalStudyDays ?? 0}
            subtitle="total"
          />
          <StatCard
            label="Avg Time/Card"
            value={stats?.averageTimePerCardMs ? `${Math.round(stats.averageTimePerCardMs / 1000)}s` : "0s"}
            subtitle="per review"
          />
          <StatCard
            label="Total Study Time"
            value={formatStudyTime(stats?.totalTimeStudiedMs ?? 0)}
            subtitle="all time"
          />
        </div>
      </main>

      {/* Keyboard hint */}
      <div className="fixed bottom-8 left-8 flex items-center gap-2 text-body-sm text-[var(--text-tertiary)]">
        <span className="kbd">Esc</span>
        <span>Back to Dashboard</span>
      </div>
    </div>
  );
}
