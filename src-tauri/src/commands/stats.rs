// Statistics command handlers

use chrono::NaiveDate;

use crate::db::{
    connection::create_connection,
    models::{
        AnswerAccuracy, CardStateDistribution, ComprehensiveStats, DailyReviewStats, ForecastDay,
        IntervalBucket, MilestoneCheckResult, RetentionStats, Stats, StudyMilestone, StudyStreak,
    },
    queries,
};

/// Get basic statistics (total decks, cards, reviews today, streaks)
#[tauri::command]
pub fn get_stats() -> Result<Stats, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    let decks = queries::get_all_decks(&conn).map_err(|e| e.to_string())?;
    let total_decks = decks.len() as i32;

    let mut deck_stats = Vec::new();
    let mut total_cards = 0;

    for deck in &decks {
        let stats = queries::get_deck_stats(&conn, deck.id).map_err(|e| e.to_string())?;
        total_cards += stats.total_cards;
        deck_stats.push(stats);
    }

    let cards_reviewed_today = queries::get_reviews_today(&conn).map_err(|e| e.to_string())?;

    // Calculate streaks
    let streak = queries::stats::get_study_streak(&conn).map_err(|e| e.to_string())?;

    Ok(Stats {
        total_decks,
        total_cards,
        cards_reviewed_today,
        current_streak: streak.current_streak,
        longest_streak: streak.longest_streak,
        deck_stats,
    })
}

/// Get daily review statistics for a date range
#[tauri::command]
pub fn get_daily_review_stats(
    start_date: String,
    end_date: String,
) -> Result<Vec<DailyReviewStats>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    let start = NaiveDate::parse_from_str(&start_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid start date: {}", e))?;
    let end = NaiveDate::parse_from_str(&end_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid end date: {}", e))?;

    queries::stats::get_daily_review_stats(&conn, start, end).map_err(|e| e.to_string())
}

/// Get time spent per day for a date range
#[tauri::command]
pub fn get_time_spent_per_day(
    start_date: String,
    end_date: String,
) -> Result<std::collections::HashMap<String, i64>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    let start = NaiveDate::parse_from_str(&start_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid start date: {}", e))?;
    let end = NaiveDate::parse_from_str(&end_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid end date: {}", e))?;

    queries::stats::get_time_spent_per_day(&conn, start, end).map_err(|e| e.to_string())
}

/// Get card state distribution (new/learning/young/mature/suspended)
#[tauri::command]
pub fn get_card_state_distribution() -> Result<CardStateDistribution, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::stats::get_card_state_distribution(&conn).map_err(|e| e.to_string())
}

/// Get review forecast for the next N days
#[tauri::command]
pub fn get_review_forecast(days: Option<i32>) -> Result<Vec<ForecastDay>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let num_days = days.unwrap_or(30);
    queries::stats::get_review_forecast(&conn, num_days).map_err(|e| e.to_string())
}

/// Get retention rate statistics
#[tauri::command]
pub fn get_retention_stats() -> Result<RetentionStats, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::stats::get_retention_stats(&conn).map_err(|e| e.to_string())
}

/// Get answer accuracy breakdown by rating
#[tauri::command]
pub fn get_answer_accuracy(
    start_date: Option<String>,
    end_date: Option<String>,
) -> Result<AnswerAccuracy, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    let start = start_date
        .map(|d| {
            NaiveDate::parse_from_str(&d, "%Y-%m-%d")
                .map_err(|e| format!("Invalid start date: {}", e))
        })
        .transpose()?;

    let end = end_date
        .map(|d| {
            NaiveDate::parse_from_str(&d, "%Y-%m-%d")
                .map_err(|e| format!("Invalid end date: {}", e))
        })
        .transpose()?;

    queries::stats::get_answer_accuracy(&conn, start, end).map_err(|e| e.to_string())
}

/// Get study streak information
#[tauri::command]
pub fn get_study_streak() -> Result<StudyStreak, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::stats::get_study_streak(&conn).map_err(|e| e.to_string())
}

/// Get interval distribution (for histogram visualization)
#[tauri::command]
pub fn get_interval_distribution() -> Result<Vec<IntervalBucket>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::stats::get_interval_distribution(&conn).map_err(|e| e.to_string())
}

/// Get average time per card review (in milliseconds)
#[tauri::command]
pub fn get_average_time_per_card() -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::stats::get_average_time_per_card(&conn).map_err(|e| e.to_string())
}

/// Get total time studied (in milliseconds)
#[tauri::command]
pub fn get_total_time_studied() -> Result<i64, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::stats::get_total_time_studied(&conn).map_err(|e| e.to_string())
}

/// Get comprehensive statistics (combines all stats in one call)
#[tauri::command]
pub fn get_comprehensive_stats(
    daily_range_days: Option<i32>,
    forecast_days: Option<i32>,
) -> Result<ComprehensiveStats, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let daily_range = daily_range_days.unwrap_or(365); // Default to 1 year
    let forecast = forecast_days.unwrap_or(30); // Default to 30 days
    queries::stats::get_comprehensive_stats(&conn, daily_range, forecast).map_err(|e| e.to_string())
}

// ============================================================================
// Milestone Commands (Story 11.4)
// ============================================================================

/// Check for new milestones after a review session
/// This should be called after submitting a review to check if a new milestone was achieved
#[tauri::command]
pub fn check_milestone() -> Result<MilestoneCheckResult, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::stats::check_milestone_after_review(&conn).map_err(|e| e.to_string())
}

/// Get all achieved milestones
#[tauri::command]
pub fn get_achieved_milestones() -> Result<Vec<StudyMilestone>, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    queries::stats::get_achieved_milestones(&conn).map_err(|e| e.to_string())
}

/// Get the next milestone to achieve
#[tauri::command]
pub fn get_next_milestone(current_streak: i32) -> Result<Option<i32>, String> {
    Ok(queries::stats::get_next_milestone(current_streak))
}
