// Review command handlers

use serde::{Deserialize, Serialize};
use crate::db::{
    connection::create_connection,
    models::{Card, CardWithContent, Rating},
    queries,
};
use crate::scheduler::sm2::{preview_intervals, schedule_card, IntervalPreview};

#[derive(Debug, Serialize, Deserialize)]
pub struct SubmitReviewRequest {
    pub card_id: i64,
    pub rating: Rating,
    pub time_taken_ms: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ReviewResponse {
    pub card: Card,
    pub intervals: IntervalPreview,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ReviewWithContentResponse {
    pub card: CardWithContent,
    pub intervals: IntervalPreview,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DueCardsResponse {
    pub cards: Vec<ReviewWithContentResponse>,
    pub total_due: i32,
}

#[tauri::command]
pub fn get_due_cards(deck_id: i64, limit: Option<i32>) -> Result<DueCardsResponse, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let limit = limit.unwrap_or(100);

    let cards = queries::get_due_cards(&conn, deck_id, limit).map_err(|e| e.to_string())?;

    let mut response_cards = Vec::new();
    for card in cards {
        // Get card with rendered content
        if let Some(card_with_content) = queries::get_card_with_content(&conn, card.id)
            .map_err(|e| e.to_string())?
        {
            let intervals = preview_intervals(
                card_with_content.card.state,
                card_with_content.card.interval,
                card_with_content.card.ease_factor,
                card_with_content.card.review_count,
            );
            response_cards.push(ReviewWithContentResponse {
                card: card_with_content,
                intervals,
            });
        }
    }

    let total_due = response_cards.len() as i32;

    Ok(DueCardsResponse {
        cards: response_cards,
        total_due,
    })
}

#[tauri::command]
pub fn submit_review(request: SubmitReviewRequest) -> Result<CardWithContent, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    // Get the current card
    let card = queries::get_card_by_id(&conn, request.card_id)
        .map_err(|e| e.to_string())?
        .ok_or("Card not found")?;

    // Store previous state for undo support
    let last_interval = card.interval;
    let last_state = card.state;
    let last_ease_factor = card.ease_factor;
    let last_review_count = card.review_count;
    let last_lapses = card.lapses;
    let last_due = card.due;

    // Calculate new schedule
    let result = schedule_card(
        card.state,
        request.rating,
        card.interval,
        card.ease_factor,
        card.review_count,
    );

    // Calculate lapses (increments when rating is Again on a Review card)
    let lapses = if request.rating == Rating::Again && card.state == crate::db::models::CardState::Review {
        card.lapses + 1
    } else {
        card.lapses
    };

    // Update the card
    queries::update_card_schedule(
        &conn,
        card.id,
        result.state,
        result.due,
        result.interval,
        result.ease_factor,
        card.review_count + 1,
        lapses,
    )
    .map_err(|e| e.to_string())?;

    // Record the review in review_log with full previous state for undo support
    let time_taken_ms = request.time_taken_ms.unwrap_or(0);
    queries::append_review_log_with_state(
        &conn,
        card.id,
        request.rating,
        result.interval,
        last_interval,
        time_taken_ms,
        last_state,
        last_ease_factor,
        last_review_count,
        last_lapses,
        last_due,
    )
    .map_err(|e| e.to_string())?;

    // Return updated card with content
    queries::get_card_with_content(&conn, card.id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Failed to get updated card".to_string())
}

#[tauri::command]
pub fn preview_review_intervals(card_id: i64) -> Result<IntervalPreview, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    let card = queries::get_card_by_id(&conn, card_id)
        .map_err(|e| e.to_string())?
        .ok_or("Card not found")?;

    Ok(preview_intervals(
        card.state,
        card.interval,
        card.ease_factor,
        card.review_count,
    ))
}

/// Response for undo_review command
#[derive(Debug, Serialize, Deserialize)]
pub struct UndoReviewResponse {
    pub card: ReviewWithContentResponse,
    pub rating_undone: Rating,
}

/// Undo the last review for a card
/// This restores the card to its previous state and deletes the review log entry
#[tauri::command]
pub fn undo_review(card_id: i64) -> Result<UndoReviewResponse, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    // Get the last review log entry for this card
    let last_review = queries::get_last_review_for_card(&conn, card_id)
        .map_err(|e| e.to_string())?
        .ok_or("No review found to undo")?;

    // Check if we have the previous state stored (required for undo)
    let last_state = last_review.last_state.ok_or("Cannot undo: previous state not recorded")?;
    let last_ease_factor = last_review.last_ease_factor.ok_or("Cannot undo: previous ease factor not recorded")?;
    let last_review_count = last_review.last_review_count.ok_or("Cannot undo: previous review count not recorded")?;
    let last_lapses = last_review.last_lapses.ok_or("Cannot undo: previous lapses not recorded")?;
    let last_due = last_review.last_due; // This can be None for new cards

    // Restore the card to its previous state
    // For new cards, due can be None, so we need to handle that
    let due_to_restore = last_due.unwrap_or_else(chrono::Utc::now);

    queries::update_card_schedule(
        &conn,
        card_id,
        last_state,
        due_to_restore,
        last_review.last_interval,
        last_ease_factor,
        last_review_count,
        last_lapses,
    )
    .map_err(|e| e.to_string())?;

    // Delete the review log entry
    queries::delete_review_log(&conn, last_review.id)
        .map_err(|e| e.to_string())?;

    // Get the restored card with content
    let card_with_content = queries::get_card_with_content(&conn, card_id)
        .map_err(|e| e.to_string())?
        .ok_or("Failed to get card after undo")?;

    // Calculate interval previews for the restored card
    let intervals = preview_intervals(
        card_with_content.card.state,
        card_with_content.card.interval,
        card_with_content.card.ease_factor,
        card_with_content.card.review_count,
    );

    Ok(UndoReviewResponse {
        card: ReviewWithContentResponse {
            card: card_with_content,
            intervals,
        },
        rating_undone: last_review.ease,
    })
}
