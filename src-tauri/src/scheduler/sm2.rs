// SM-2 Algorithm Implementation
// Based on: https://www.supermemo.com/en/archives1990-2015/english/ol/sm2

use crate::db::models::{CardState, Rating};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};

/// Default ease factor for new cards
pub const DEFAULT_EASE: f64 = 2.5;

/// Minimum ease factor
pub const MIN_EASE: f64 = 1.3;

/// Maximum ease factor
pub const MAX_EASE: f64 = 3.0;

/// Ease bonus for "Easy" rating
pub const EASY_BONUS: f64 = 0.15;

/// Learning steps in minutes
pub const LEARNING_STEPS: &[i32] = &[1, 10];

/// Result of scheduling a card
#[derive(Debug, Clone)]
pub struct ScheduleResult {
    pub state: CardState,
    pub due: DateTime<Utc>,
    pub interval: i32,        // In days (or minutes for learning)
    pub ease_factor: f64,
}

/// Preview intervals for each rating option
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IntervalPreview {
    pub again: String,
    pub hard: String,
    pub good: String,
    pub easy: String,
}

/// Calculate the next schedule for a card based on rating
pub fn schedule_card(
    state: CardState,
    rating: Rating,
    current_interval: i32,
    ease_factor: f64,
    review_count: i32,
) -> ScheduleResult {
    let now = Utc::now();
    let ease = ease_factor.max(MIN_EASE).min(MAX_EASE);

    match state {
        CardState::New | CardState::Learning => {
            schedule_learning_card(rating, review_count, ease, now)
        }
        CardState::Review => {
            schedule_review_card(rating, current_interval, ease, now)
        }
        CardState::Suspended => {
            // Suspended cards shouldn't be reviewed, but handle gracefully
            ScheduleResult {
                state: CardState::Suspended,
                due: now,
                interval: current_interval,
                ease_factor: ease,
            }
        }
    }
}

fn schedule_learning_card(
    rating: Rating,
    step_index: i32,
    ease_factor: f64,
    now: DateTime<Utc>,
) -> ScheduleResult {
    match rating {
        Rating::Again => {
            // Reset to first learning step
            ScheduleResult {
                state: CardState::Learning,
                due: now + Duration::minutes(LEARNING_STEPS[0] as i64),
                interval: LEARNING_STEPS[0],
                ease_factor: (ease_factor - 0.2).max(MIN_EASE),
            }
        }
        Rating::Hard => {
            // Stay at current step
            let step = (step_index as usize).min(LEARNING_STEPS.len() - 1);
            ScheduleResult {
                state: CardState::Learning,
                due: now + Duration::minutes(LEARNING_STEPS[step] as i64),
                interval: LEARNING_STEPS[step],
                ease_factor: (ease_factor - 0.15).max(MIN_EASE),
            }
        }
        Rating::Good => {
            let next_step = (step_index + 1) as usize;
            if next_step >= LEARNING_STEPS.len() {
                // Graduate to review
                ScheduleResult {
                    state: CardState::Review,
                    due: now + Duration::days(1),
                    interval: 1,
                    ease_factor,
                }
            } else {
                // Move to next learning step
                ScheduleResult {
                    state: CardState::Learning,
                    due: now + Duration::minutes(LEARNING_STEPS[next_step] as i64),
                    interval: LEARNING_STEPS[next_step],
                    ease_factor,
                }
            }
        }
        Rating::Easy => {
            // Graduate immediately with bonus interval
            ScheduleResult {
                state: CardState::Review,
                due: now + Duration::days(4),
                interval: 4,
                ease_factor: (ease_factor + EASY_BONUS).min(MAX_EASE),
            }
        }
    }
}

fn schedule_review_card(
    rating: Rating,
    current_interval: i32,
    ease_factor: f64,
    now: DateTime<Utc>,
) -> ScheduleResult {
    match rating {
        Rating::Again => {
            // Lapse - send back to learning
            ScheduleResult {
                state: CardState::Learning,
                due: now + Duration::minutes(LEARNING_STEPS[0] as i64),
                interval: LEARNING_STEPS[0],
                ease_factor: (ease_factor - 0.2).max(MIN_EASE),
            }
        }
        Rating::Hard => {
            // Slightly increase interval
            let new_interval = ((current_interval as f64) * 1.2).ceil() as i32;
            ScheduleResult {
                state: CardState::Review,
                due: now + Duration::days(new_interval as i64),
                interval: new_interval,
                ease_factor: (ease_factor - 0.15).max(MIN_EASE),
            }
        }
        Rating::Good => {
            // Normal increase based on ease factor
            let new_interval = ((current_interval as f64) * ease_factor).ceil() as i32;
            ScheduleResult {
                state: CardState::Review,
                due: now + Duration::days(new_interval as i64),
                interval: new_interval,
                ease_factor,
            }
        }
        Rating::Easy => {
            // Large increase with ease bonus
            let new_ease = (ease_factor + EASY_BONUS).min(MAX_EASE);
            let new_interval = ((current_interval as f64) * new_ease * 1.3).ceil() as i32;
            ScheduleResult {
                state: CardState::Review,
                due: now + Duration::days(new_interval as i64),
                interval: new_interval,
                ease_factor: new_ease,
            }
        }
    }
}

/// Get preview intervals for all rating options
pub fn preview_intervals(
    state: CardState,
    current_interval: i32,
    ease_factor: f64,
    review_count: i32,
) -> IntervalPreview {
    let format_interval = |result: ScheduleResult| -> String {
        if result.state == CardState::Learning {
            if result.interval < 60 {
                format!("{}m", result.interval)
            } else {
                format!("{}h", result.interval / 60)
            }
        } else {
            if result.interval == 1 {
                "1d".to_string()
            } else if result.interval < 30 {
                format!("{}d", result.interval)
            } else if result.interval < 365 {
                format!("{:.1}mo", result.interval as f64 / 30.0)
            } else {
                format!("{:.1}y", result.interval as f64 / 365.0)
            }
        }
    };

    IntervalPreview {
        again: format_interval(schedule_card(state, Rating::Again, current_interval, ease_factor, review_count)),
        hard: format_interval(schedule_card(state, Rating::Hard, current_interval, ease_factor, review_count)),
        good: format_interval(schedule_card(state, Rating::Good, current_interval, ease_factor, review_count)),
        easy: format_interval(schedule_card(state, Rating::Easy, current_interval, ease_factor, review_count)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_new_card_good_graduates() {
        let result = schedule_card(CardState::New, Rating::Good, 0, DEFAULT_EASE, 0);
        // After first "Good" should move to next learning step
        assert_eq!(result.state, CardState::Learning);
        assert_eq!(result.interval, LEARNING_STEPS[1]);
    }

    #[test]
    fn test_new_card_easy_graduates_immediately() {
        let result = schedule_card(CardState::New, Rating::Easy, 0, DEFAULT_EASE, 0);
        assert_eq!(result.state, CardState::Review);
        assert_eq!(result.interval, 4);
    }

    #[test]
    fn test_review_card_again_lapses() {
        let result = schedule_card(CardState::Review, Rating::Again, 10, DEFAULT_EASE, 5);
        assert_eq!(result.state, CardState::Learning);
    }

    #[test]
    fn test_ease_factor_bounded() {
        // Test minimum bound
        let result = schedule_card(CardState::Review, Rating::Again, 10, MIN_EASE, 5);
        assert!(result.ease_factor >= MIN_EASE);

        // Test maximum bound
        let result = schedule_card(CardState::Review, Rating::Easy, 10, MAX_EASE, 5);
        assert!(result.ease_factor <= MAX_EASE);
    }
}
