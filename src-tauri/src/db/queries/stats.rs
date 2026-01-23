// Statistics queries module

use chrono::{Duration, NaiveDate, Utc};
use rusqlite::{params, Connection};
use std::collections::HashMap;

use crate::db::connection::DbResult;
use crate::db::models::{
    AnswerAccuracy, CardStateDistribution, ComprehensiveStats, DailyReviewStats,
    ForecastDay, IntervalBucket, MilestoneCheckResult, MilestoneType, RetentionStats,
    Stats, StudyMilestone, StudyStreak,
};

/// Get daily review statistics for a date range
pub fn get_daily_review_stats(
    conn: &Connection,
    start_date: NaiveDate,
    end_date: NaiveDate,
) -> DbResult<Vec<DailyReviewStats>> {
    let mut stmt = conn.prepare(
        "SELECT
            date(reviewed_at) as review_date,
            COUNT(*) as review_count,
            SUM(time_taken_ms) as time_spent,
            COUNT(DISTINCT card_id) as cards_studied,
            SUM(CASE WHEN ease = 1 THEN 1 ELSE 0 END) as again_count,
            SUM(CASE WHEN ease = 2 THEN 1 ELSE 0 END) as hard_count,
            SUM(CASE WHEN ease = 3 THEN 1 ELSE 0 END) as good_count,
            SUM(CASE WHEN ease = 4 THEN 1 ELSE 0 END) as easy_count
         FROM review_log
         WHERE date(reviewed_at) >= ? AND date(reviewed_at) <= ?
         GROUP BY date(reviewed_at)
         ORDER BY date(reviewed_at)",
    )?;

    let stats = stmt
        .query_map(params![start_date.to_string(), end_date.to_string()], |row| {
            Ok(DailyReviewStats {
                date: row.get(0)?,
                review_count: row.get(1)?,
                time_spent_ms: row.get::<_, Option<i64>>(2)?.unwrap_or(0),
                cards_studied: row.get(3)?,
                new_cards: 0, // We'll calculate this separately if needed
                again_count: row.get(4)?,
                hard_count: row.get(5)?,
                good_count: row.get(6)?,
                easy_count: row.get(7)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(stats)
}

/// Get time spent studying per day for a date range
pub fn get_time_spent_per_day(
    conn: &Connection,
    start_date: NaiveDate,
    end_date: NaiveDate,
) -> DbResult<HashMap<String, i64>> {
    let mut stmt = conn.prepare(
        "SELECT
            date(reviewed_at) as review_date,
            SUM(time_taken_ms) as time_spent
         FROM review_log
         WHERE date(reviewed_at) >= ? AND date(reviewed_at) <= ?
         GROUP BY date(reviewed_at)",
    )?;

    let mut result = HashMap::new();
    let rows = stmt.query_map(params![start_date.to_string(), end_date.to_string()], |row| {
        Ok((row.get::<_, String>(0)?, row.get::<_, Option<i64>>(1)?.unwrap_or(0)))
    })?;

    for row in rows {
        let (date, time) = row?;
        result.insert(date, time);
    }

    Ok(result)
}

/// Get card state distribution (new/learning/young/mature/suspended)
pub fn get_card_state_distribution(conn: &Connection) -> DbResult<CardStateDistribution> {
    let new_count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE state = 'new'",
        [],
        |row| row.get(0),
    )?;

    let learning_count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE state = 'learning'",
        [],
        |row| row.get(0),
    )?;

    let young_count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE state = 'review' AND interval < 21",
        [],
        |row| row.get(0),
    )?;

    let mature_count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE state = 'review' AND interval >= 21",
        [],
        |row| row.get(0),
    )?;

    let suspended_count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE state = 'suspended'",
        [],
        |row| row.get(0),
    )?;

    Ok(CardStateDistribution {
        new_count,
        learning_count,
        young_count,
        mature_count,
        suspended_count,
    })
}

/// Get review forecast for the next N days
pub fn get_review_forecast(conn: &Connection, days: i32) -> DbResult<Vec<ForecastDay>> {
    let now = Utc::now();
    let mut forecast = Vec::new();
    let mut cumulative = 0;

    // Get overdue cards (cards due before today)
    let overdue: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards
         WHERE due < date('now') AND state IN ('review', 'learning') AND state != 'suspended'",
        [],
        |row| row.get(0),
    )?;
    cumulative += overdue;

    for i in 0..days {
        let target_date = (now + Duration::days(i as i64)).date_naive();
        let date_str = target_date.format("%Y-%m-%d").to_string();

        let due_count: i32 = conn.query_row(
            "SELECT COUNT(*) FROM cards
             WHERE date(due) = ? AND state IN ('review', 'learning') AND state != 'suspended'",
            [&date_str],
            |row| row.get(0),
        )?;

        cumulative += due_count;

        forecast.push(ForecastDay {
            date: date_str,
            due_count,
            cumulative_count: cumulative,
        });

        // Reset cumulative if not the first day (simulate completing reviews)
        if i == 0 {
            cumulative = due_count;
        }
    }

    Ok(forecast)
}

/// Calculate retention rate (percentage of review cards that haven't lapsed recently)
pub fn get_retention_stats(conn: &Connection) -> DbResult<RetentionStats> {
    // Get total review cards (cards that have graduated from learning)
    let total_review_cards: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE state = 'review'",
        [],
        |row| row.get(0),
    )?;

    // Get total lapses across all cards
    let total_lapses: i32 = conn.query_row(
        "SELECT COALESCE(SUM(lapses), 0) FROM cards",
        [],
        |row| row.get(0),
    )?;

    // Cards not lapsed = review cards with 0 lapses
    let cards_not_lapsed: i32 = conn.query_row(
        "SELECT COUNT(*) FROM cards WHERE state = 'review' AND lapses = 0",
        [],
        |row| row.get(0),
    )?;

    let retention_rate = if total_review_cards > 0 {
        (cards_not_lapsed as f64 / total_review_cards as f64) * 100.0
    } else {
        100.0
    };

    Ok(RetentionStats {
        total_review_cards,
        cards_not_lapsed,
        retention_rate,
        total_lapses,
    })
}

/// Get answer accuracy breakdown by rating
pub fn get_answer_accuracy(
    conn: &Connection,
    start_date: Option<NaiveDate>,
    end_date: Option<NaiveDate>,
) -> DbResult<AnswerAccuracy> {
    let (where_clause, params): (&str, Vec<String>) = match (start_date, end_date) {
        (Some(start), Some(end)) => (
            "WHERE date(reviewed_at) >= ? AND date(reviewed_at) <= ?",
            vec![start.to_string(), end.to_string()],
        ),
        (Some(start), None) => (
            "WHERE date(reviewed_at) >= ?",
            vec![start.to_string()],
        ),
        (None, Some(end)) => (
            "WHERE date(reviewed_at) <= ?",
            vec![end.to_string()],
        ),
        (None, None) => ("", vec![]),
    };

    let query = format!(
        "SELECT
            COUNT(*) as total,
            SUM(CASE WHEN ease = 1 THEN 1 ELSE 0 END) as again,
            SUM(CASE WHEN ease = 2 THEN 1 ELSE 0 END) as hard,
            SUM(CASE WHEN ease = 3 THEN 1 ELSE 0 END) as good,
            SUM(CASE WHEN ease = 4 THEN 1 ELSE 0 END) as easy
         FROM review_log {}",
        where_clause
    );

    let mut stmt = conn.prepare(&query)?;

    let (total, again, hard, good, easy) = if params.is_empty() {
        stmt.query_row([], |row| {
            Ok((
                row.get::<_, i32>(0)?,
                row.get::<_, i32>(1)?,
                row.get::<_, i32>(2)?,
                row.get::<_, i32>(3)?,
                row.get::<_, i32>(4)?,
            ))
        })?
    } else if params.len() == 1 {
        stmt.query_row([&params[0]], |row| {
            Ok((
                row.get::<_, i32>(0)?,
                row.get::<_, i32>(1)?,
                row.get::<_, i32>(2)?,
                row.get::<_, i32>(3)?,
                row.get::<_, i32>(4)?,
            ))
        })?
    } else {
        stmt.query_row([&params[0], &params[1]], |row| {
            Ok((
                row.get::<_, i32>(0)?,
                row.get::<_, i32>(1)?,
                row.get::<_, i32>(2)?,
                row.get::<_, i32>(3)?,
                row.get::<_, i32>(4)?,
            ))
        })?
    };

    let total_f = if total > 0 { total as f64 } else { 1.0 };

    Ok(AnswerAccuracy {
        total_reviews: total,
        again_count: again,
        hard_count: hard,
        good_count: good,
        easy_count: easy,
        again_percent: (again as f64 / total_f) * 100.0,
        hard_percent: (hard as f64 / total_f) * 100.0,
        good_percent: (good as f64 / total_f) * 100.0,
        easy_percent: (easy as f64 / total_f) * 100.0,
    })
}

/// Calculate study streak (consecutive days with reviews)
pub fn get_study_streak(conn: &Connection) -> DbResult<StudyStreak> {
    // Get all distinct study dates ordered descending
    let mut stmt = conn.prepare(
        "SELECT DISTINCT date(reviewed_at) as study_date
         FROM review_log
         ORDER BY study_date DESC",
    )?;

    let dates: Vec<String> = stmt
        .query_map([], |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;

    if dates.is_empty() {
        return Ok(StudyStreak {
            current_streak: 0,
            longest_streak: 0,
            last_study_date: None,
            total_study_days: 0,
        });
    }

    let total_study_days = dates.len() as i32;
    let last_study_date = dates.first().cloned();

    // Parse dates
    let parsed_dates: Vec<NaiveDate> = dates
        .iter()
        .filter_map(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok())
        .collect();

    if parsed_dates.is_empty() {
        return Ok(StudyStreak {
            current_streak: 0,
            longest_streak: 0,
            last_study_date,
            total_study_days,
        });
    }

    let today = Utc::now().date_naive();
    let yesterday = today - Duration::days(1);

    // Calculate current streak
    let mut current_streak = 0;
    let first_date = parsed_dates[0];

    // Current streak only counts if last study was today or yesterday
    if first_date == today || first_date == yesterday {
        current_streak = 1;
        let mut expected_date = first_date - Duration::days(1);

        for date in parsed_dates.iter().skip(1) {
            if *date == expected_date {
                current_streak += 1;
                expected_date = *date - Duration::days(1);
            } else {
                break;
            }
        }
    }

    // Calculate longest streak
    let mut longest_streak = 1;
    let mut current_run = 1;

    for i in 1..parsed_dates.len() {
        let diff = parsed_dates[i - 1] - parsed_dates[i];
        if diff == Duration::days(1) {
            current_run += 1;
            longest_streak = longest_streak.max(current_run);
        } else {
            current_run = 1;
        }
    }

    Ok(StudyStreak {
        current_streak,
        longest_streak,
        last_study_date,
        total_study_days,
    })
}

/// Get interval distribution (for histogram)
pub fn get_interval_distribution(conn: &Connection) -> DbResult<Vec<IntervalBucket>> {
    // Define interval buckets
    let buckets = [
        (0, 0, "0d"),
        (1, 1, "1d"),
        (2, 3, "2-3d"),
        (4, 7, "4-7d"),
        (8, 14, "1-2w"),
        (15, 30, "2w-1m"),
        (31, 90, "1-3m"),
        (91, 180, "3-6m"),
        (181, 365, "6m-1y"),
        (366, 730, "1-2y"),
        (731, i32::MAX, "2y+"),
    ];

    let mut result = Vec::new();

    for (min, max, label) in buckets.iter() {
        let count: i32 = if *max == i32::MAX {
            conn.query_row(
                "SELECT COUNT(*) FROM cards WHERE interval >= ? AND state = 'review'",
                [min],
                |row| row.get(0),
            )?
        } else {
            conn.query_row(
                "SELECT COUNT(*) FROM cards WHERE interval >= ? AND interval <= ? AND state = 'review'",
                [min, max],
                |row| row.get(0),
            )?
        };

        result.push(IntervalBucket {
            min_days: *min,
            max_days: if *max == i32::MAX { -1 } else { *max },
            label: label.to_string(),
            count,
        });
    }

    Ok(result)
}

/// Get average time per card review (in milliseconds)
pub fn get_average_time_per_card(conn: &Connection) -> DbResult<i64> {
    let result: Option<f64> = conn
        .query_row(
            "SELECT AVG(time_taken_ms) FROM review_log WHERE time_taken_ms > 0",
            [],
            |row| row.get(0),
        )
        .ok()
        .flatten();

    Ok(result.map(|v| v as i64).unwrap_or(0))
}

/// Get total time studied (in milliseconds)
pub fn get_total_time_studied(conn: &Connection) -> DbResult<i64> {
    let total: Option<i64> = conn
        .query_row(
            "SELECT SUM(time_taken_ms) FROM review_log",
            [],
            |row| row.get(0),
        )
        .ok()
        .flatten();

    Ok(total.unwrap_or(0))
}

/// Get comprehensive statistics (combines all stats)
pub fn get_comprehensive_stats(
    conn: &Connection,
    daily_range_days: i32,
    forecast_days: i32,
) -> DbResult<ComprehensiveStats> {
    use super::{get_all_decks, get_deck_stats, get_reviews_today};

    // Basic stats
    let decks = get_all_decks(conn)?;
    let total_decks = decks.len() as i32;
    let mut total_cards = 0;
    let mut deck_stats_list = Vec::new();

    for deck in &decks {
        let ds = get_deck_stats(conn, deck.id)?;
        total_cards += ds.total_cards;
        deck_stats_list.push(ds);
    }

    let cards_reviewed_today = get_reviews_today(conn)?;
    let streak = get_study_streak(conn)?;

    let basic = Stats {
        total_decks,
        total_cards,
        cards_reviewed_today,
        current_streak: streak.current_streak,
        longest_streak: streak.longest_streak,
        deck_stats: deck_stats_list,
    };

    // Daily reviews for the past N days
    let end_date = Utc::now().date_naive();
    let start_date = end_date - Duration::days(daily_range_days as i64);
    let daily_reviews = get_daily_review_stats(conn, start_date, end_date)?;

    // Card distribution
    let card_distribution = get_card_state_distribution(conn)?;

    // Forecast
    let forecast = get_review_forecast(conn, forecast_days)?;

    // Answer accuracy (all time)
    let answer_accuracy = get_answer_accuracy(conn, None, None)?;

    // Retention
    let retention = get_retention_stats(conn)?;

    // Interval distribution
    let interval_distribution = get_interval_distribution(conn)?;

    // Time statistics
    let average_time_per_card_ms = get_average_time_per_card(conn)?;
    let total_time_studied_ms = get_total_time_studied(conn)?;

    Ok(ComprehensiveStats {
        basic,
        daily_reviews,
        card_distribution,
        forecast,
        answer_accuracy,
        streak,
        retention,
        interval_distribution,
        average_time_per_card_ms,
        total_time_studied_ms,
    })
}

// ============================================================================
// Milestone Functions (Story 11.4)
// ============================================================================

/// Define the streak milestones we celebrate
const STREAK_MILESTONES: &[i32] = &[7, 14, 30, 50, 100, 150, 200, 365, 500, 1000];

/// Check if a streak value is a milestone
fn is_streak_milestone(streak: i32) -> bool {
    STREAK_MILESTONES.contains(&streak)
}

/// Check if a milestone has already been achieved
pub fn is_milestone_achieved(
    conn: &Connection,
    milestone_type: MilestoneType,
    milestone_value: i32,
) -> DbResult<bool> {
    let count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM study_milestones WHERE milestone_type = ? AND milestone_value = ?",
        params![milestone_type.as_str(), milestone_value],
        |row| row.get(0),
    )?;
    Ok(count > 0)
}

/// Record a milestone as achieved
pub fn record_milestone(
    conn: &Connection,
    milestone_type: MilestoneType,
    milestone_value: i32,
) -> DbResult<StudyMilestone> {
    conn.execute(
        "INSERT OR IGNORE INTO study_milestones (milestone_type, milestone_value) VALUES (?, ?)",
        params![milestone_type.as_str(), milestone_value],
    )?;

    let milestone = conn.query_row(
        "SELECT id, milestone_type, milestone_value, achieved_at FROM study_milestones
         WHERE milestone_type = ? AND milestone_value = ?",
        params![milestone_type.as_str(), milestone_value],
        |row| {
            Ok(StudyMilestone {
                id: row.get(0)?,
                milestone_type,
                milestone_value: row.get(2)?,
                achieved_at: row.get(3)?,
            })
        },
    )?;

    Ok(milestone)
}

/// Get all achieved milestones
pub fn get_achieved_milestones(conn: &Connection) -> DbResult<Vec<StudyMilestone>> {
    let mut stmt = conn.prepare(
        "SELECT id, milestone_type, milestone_value, achieved_at FROM study_milestones ORDER BY achieved_at DESC",
    )?;

    let milestones = stmt
        .query_map([], |row| {
            let type_str: String = row.get(1)?;
            let milestone_type = MilestoneType::from_str(&type_str).unwrap_or(MilestoneType::Streak);
            Ok(StudyMilestone {
                id: row.get(0)?,
                milestone_type,
                milestone_value: row.get(2)?,
                achieved_at: row.get(3)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(milestones)
}

/// Check if today is the first review day (no previous reviews today)
fn is_first_review_today(conn: &Connection) -> DbResult<bool> {
    let today = Utc::now().date_naive().format("%Y-%m-%d").to_string();
    let count: i32 = conn.query_row(
        "SELECT COUNT(*) FROM review_log WHERE date(reviewed_at) = ?",
        [&today],
        |row| row.get(0),
    )?;
    // If count is 1, this is the first review (the one just submitted)
    // If count is 0, no reviews yet (should not happen as we call this after a review)
    Ok(count <= 1)
}

/// Check for new milestones after a review
/// This should be called after a review is submitted
pub fn check_milestone_after_review(conn: &Connection) -> DbResult<MilestoneCheckResult> {
    let streak = get_study_streak(conn)?;
    let is_new_day = is_first_review_today(conn)?;

    // Only check for milestones if this is a new day of studying
    // (we don't want to re-trigger on every card)
    let new_milestone = if is_new_day && is_streak_milestone(streak.current_streak) {
        // Check if this milestone has already been achieved
        if !is_milestone_achieved(conn, MilestoneType::Streak, streak.current_streak)? {
            // Record the milestone
            record_milestone(conn, MilestoneType::Streak, streak.current_streak)?;
            Some(streak.current_streak)
        } else {
            None
        }
    } else {
        None
    };

    Ok(MilestoneCheckResult {
        new_milestone,
        current_streak: streak.current_streak,
        is_new_day,
    })
}

/// Get the next milestone to achieve based on current streak
pub fn get_next_milestone(current_streak: i32) -> Option<i32> {
    for &milestone in STREAK_MILESTONES {
        if milestone > current_streak {
            return Some(milestone);
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;
    use rusqlite::Connection;

    fn setup_test_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        conn
    }

    fn insert_test_data(conn: &Connection) {
        // Insert a deck (let db assign ID)
        conn.execute(
            "INSERT INTO decks (name, created_at, updated_at) VALUES ('Test Deck', datetime('now'), datetime('now'))",
            [],
        ).unwrap();
        let deck_id = conn.last_insert_rowid();

        // Get an existing note type (created by migrations/defaults)
        let note_type_id: i64 = conn.query_row(
            "SELECT id FROM note_types LIMIT 1",
            [],
            |row| row.get(0),
        ).unwrap_or_else(|_| {
            // If no note types exist, insert one
            conn.execute(
                "INSERT INTO note_types (name, fields, templates, css) VALUES ('Test', '[]', '[]', '')",
                [],
            ).unwrap();
            conn.last_insert_rowid()
        });

        // Insert 6 separate notes, each with one card (to avoid unique constraint on note_id + template_index)
        let mut card_ids = Vec::new();

        // Card 1: new state
        conn.execute(
            "INSERT INTO notes (note_type_id, fields, tags) VALUES (?, '[\"front1\", \"back1\"]', '[]')",
            [note_type_id],
        ).unwrap();
        let note_id = conn.last_insert_rowid();
        conn.execute(
            "INSERT INTO cards (note_id, deck_id, template_index, state, interval, lapses) VALUES (?, ?, 0, 'new', 0, 0)",
            params![note_id, deck_id],
        ).unwrap();
        card_ids.push(conn.last_insert_rowid());

        // Card 2: learning state
        conn.execute(
            "INSERT INTO notes (note_type_id, fields, tags) VALUES (?, '[\"front2\", \"back2\"]', '[]')",
            [note_type_id],
        ).unwrap();
        let note_id = conn.last_insert_rowid();
        conn.execute(
            "INSERT INTO cards (note_id, deck_id, template_index, state, interval, lapses) VALUES (?, ?, 0, 'learning', 1, 0)",
            params![note_id, deck_id],
        ).unwrap();
        card_ids.push(conn.last_insert_rowid());

        // Card 3: review state (young - interval 10)
        conn.execute(
            "INSERT INTO notes (note_type_id, fields, tags) VALUES (?, '[\"front3\", \"back3\"]', '[]')",
            [note_type_id],
        ).unwrap();
        let note_id = conn.last_insert_rowid();
        conn.execute(
            "INSERT INTO cards (note_id, deck_id, template_index, state, interval, lapses) VALUES (?, ?, 0, 'review', 10, 0)",
            params![note_id, deck_id],
        ).unwrap();
        card_ids.push(conn.last_insert_rowid());

        // Card 4: review state (mature - interval 30, 1 lapse)
        conn.execute(
            "INSERT INTO notes (note_type_id, fields, tags) VALUES (?, '[\"front4\", \"back4\"]', '[]')",
            [note_type_id],
        ).unwrap();
        let note_id = conn.last_insert_rowid();
        conn.execute(
            "INSERT INTO cards (note_id, deck_id, template_index, state, interval, lapses) VALUES (?, ?, 0, 'review', 30, 1)",
            params![note_id, deck_id],
        ).unwrap();
        card_ids.push(conn.last_insert_rowid());

        // Card 5: review state (mature - interval 60, 2 lapses)
        conn.execute(
            "INSERT INTO notes (note_type_id, fields, tags) VALUES (?, '[\"front5\", \"back5\"]', '[]')",
            [note_type_id],
        ).unwrap();
        let note_id = conn.last_insert_rowid();
        conn.execute(
            "INSERT INTO cards (note_id, deck_id, template_index, state, interval, lapses) VALUES (?, ?, 0, 'review', 60, 2)",
            params![note_id, deck_id],
        ).unwrap();
        card_ids.push(conn.last_insert_rowid());

        // Card 6: suspended state
        conn.execute(
            "INSERT INTO notes (note_type_id, fields, tags) VALUES (?, '[\"front6\", \"back6\"]', '[]')",
            [note_type_id],
        ).unwrap();
        let note_id = conn.last_insert_rowid();
        conn.execute(
            "INSERT INTO cards (note_id, deck_id, template_index, state, interval, lapses) VALUES (?, ?, 0, 'suspended', 0, 0)",
            params![note_id, deck_id],
        ).unwrap();
        card_ids.push(conn.last_insert_rowid());

        // Insert review logs
        let review_card_id = card_ids[2]; // 'review' card with interval 10
        let lapsed_card_id = card_ids[3]; // 'review' card with interval 30
        let mature_card_id = card_ids[4]; // 'review' card with interval 60

        conn.execute(
            "INSERT INTO review_log (card_id, ease, interval, last_interval, time_taken_ms, reviewed_at) VALUES
             (?, 3, 10, 5, 5000, datetime('now')),
             (?, 3, 10, 5, 4000, datetime('now', '-1 day')),
             (?, 1, 1, 30, 3000, datetime('now', '-1 day')),
             (?, 3, 30, 15, 6000, datetime('now', '-2 day')),
             (?, 4, 60, 30, 2000, datetime('now', '-3 day'))",
            params![review_card_id, review_card_id, lapsed_card_id, lapsed_card_id, mature_card_id],
        ).unwrap();
    }

    #[test]
    fn test_card_state_distribution() {
        let conn = setup_test_db();
        insert_test_data(&conn);

        let dist = get_card_state_distribution(&conn).unwrap();
        assert_eq!(dist.new_count, 1);
        assert_eq!(dist.learning_count, 1);
        assert_eq!(dist.young_count, 1);  // interval 10
        assert_eq!(dist.mature_count, 2); // intervals 30 and 60
        assert_eq!(dist.suspended_count, 1);
    }

    #[test]
    fn test_answer_accuracy() {
        let conn = setup_test_db();
        insert_test_data(&conn);

        let accuracy = get_answer_accuracy(&conn, None, None).unwrap();
        assert_eq!(accuracy.total_reviews, 5);
        assert_eq!(accuracy.again_count, 1);
        assert_eq!(accuracy.good_count, 3);
        assert_eq!(accuracy.easy_count, 1);
    }

    #[test]
    fn test_retention_stats() {
        let conn = setup_test_db();
        insert_test_data(&conn);

        let retention = get_retention_stats(&conn).unwrap();
        assert_eq!(retention.total_review_cards, 3);
        assert_eq!(retention.cards_not_lapsed, 1); // Only card 3 has 0 lapses
        assert_eq!(retention.total_lapses, 3);     // 0+0+0+1+2+0 = 3
    }

    #[test]
    fn test_interval_distribution() {
        let conn = setup_test_db();
        insert_test_data(&conn);

        let dist = get_interval_distribution(&conn).unwrap();
        // Find the bucket containing interval 10
        let bucket_4_7 = dist.iter().find(|b| b.label == "4-7d").unwrap();
        assert_eq!(bucket_4_7.count, 0);

        let bucket_8_14 = dist.iter().find(|b| b.label == "1-2w").unwrap();
        assert_eq!(bucket_8_14.count, 1); // card 3 with interval 10
    }

    #[test]
    fn test_study_streak_empty() {
        let conn = setup_test_db();
        // No review logs, just the base setup

        let streak = get_study_streak(&conn).unwrap();
        assert_eq!(streak.current_streak, 0);
        assert_eq!(streak.longest_streak, 0);
        assert_eq!(streak.total_study_days, 0);
    }

    #[test]
    fn test_average_time_per_card() {
        let conn = setup_test_db();
        insert_test_data(&conn);

        let avg = get_average_time_per_card(&conn).unwrap();
        // (5000 + 4000 + 3000 + 6000 + 2000) / 5 = 4000
        assert_eq!(avg, 4000);
    }

    #[test]
    fn test_total_time_studied() {
        let conn = setup_test_db();
        insert_test_data(&conn);

        let total = get_total_time_studied(&conn).unwrap();
        assert_eq!(total, 20000); // 5000 + 4000 + 3000 + 6000 + 2000
    }

    #[test]
    fn test_review_forecast() {
        let conn = setup_test_db();
        insert_test_data(&conn);

        let forecast = get_review_forecast(&conn, 7).unwrap();
        assert_eq!(forecast.len(), 7);
        // Each day should have a date string
        for day in &forecast {
            assert!(!day.date.is_empty());
        }
    }

    #[test]
    fn test_milestone_recording() {
        let conn = setup_test_db();

        // Initially, milestone should not be achieved
        assert!(!is_milestone_achieved(&conn, MilestoneType::Streak, 7).unwrap());

        // Record the milestone
        let milestone = record_milestone(&conn, MilestoneType::Streak, 7).unwrap();
        assert_eq!(milestone.milestone_value, 7);

        // Now it should be achieved
        assert!(is_milestone_achieved(&conn, MilestoneType::Streak, 7).unwrap());

        // Recording again should not duplicate
        record_milestone(&conn, MilestoneType::Streak, 7).unwrap();
        let milestones = get_achieved_milestones(&conn).unwrap();
        let streak_7_count = milestones.iter().filter(|m| m.milestone_value == 7).count();
        assert_eq!(streak_7_count, 1);
    }

    #[test]
    fn test_get_next_milestone() {
        assert_eq!(get_next_milestone(0), Some(7));
        assert_eq!(get_next_milestone(5), Some(7));
        assert_eq!(get_next_milestone(7), Some(14));
        assert_eq!(get_next_milestone(14), Some(30));
        assert_eq!(get_next_milestone(29), Some(30));
        assert_eq!(get_next_milestone(100), Some(150));
        assert_eq!(get_next_milestone(1000), None);
    }

    #[test]
    fn test_achieved_milestones_list() {
        let conn = setup_test_db();

        // Record multiple milestones
        record_milestone(&conn, MilestoneType::Streak, 7).unwrap();
        record_milestone(&conn, MilestoneType::Streak, 14).unwrap();
        record_milestone(&conn, MilestoneType::Streak, 30).unwrap();

        let milestones = get_achieved_milestones(&conn).unwrap();
        assert_eq!(milestones.len(), 3);

        // Verify all milestones are present
        let values: Vec<i32> = milestones.iter().map(|m| m.milestone_value).collect();
        assert!(values.contains(&7));
        assert!(values.contains(&14));
        assert!(values.contains(&30));
    }
}
