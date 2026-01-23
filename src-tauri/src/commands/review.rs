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

    let last_interval = card.interval;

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

    // Record the review in review_log
    let time_taken_ms = request.time_taken_ms.unwrap_or(0);
    queries::append_review_log(
        &conn,
        card.id,
        request.rating,
        result.interval,
        last_interval,
        time_taken_ms,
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
