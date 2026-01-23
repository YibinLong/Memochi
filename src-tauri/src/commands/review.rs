// Review command handlers

use serde::{Deserialize, Serialize};
use crate::db::{
    connection::create_connection,
    models::{Card, Rating},
    queries,
};
use crate::scheduler::sm2::{preview_intervals, schedule_card, IntervalPreview};

#[derive(Debug, Serialize, Deserialize)]
pub struct SubmitReviewRequest {
    pub card_id: i64,
    pub rating: Rating,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ReviewResponse {
    pub card: Card,
    pub intervals: IntervalPreview,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DueCardsResponse {
    pub cards: Vec<ReviewResponse>,
    pub total_due: i32,
}

#[tauri::command]
pub fn get_due_cards(deck_id: i64, limit: Option<i32>) -> Result<DueCardsResponse, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;
    let limit = limit.unwrap_or(100);

    let cards = queries::get_due_cards(&conn, deck_id, limit).map_err(|e| e.to_string())?;

    let response_cards: Vec<ReviewResponse> = cards
        .into_iter()
        .map(|card| {
            let intervals = preview_intervals(
                card.state,
                card.interval,
                card.ease_factor,
                card.review_count,
            );
            ReviewResponse { card, intervals }
        })
        .collect();

    let total_due = response_cards.len() as i32;

    Ok(DueCardsResponse {
        cards: response_cards,
        total_due,
    })
}

#[tauri::command]
pub fn submit_review(request: SubmitReviewRequest) -> Result<Card, String> {
    let conn = create_connection().map_err(|e| e.to_string())?;

    // Get the current card
    let cards = queries::get_cards_by_deck(&conn, 0).map_err(|e| e.to_string())?; // TODO: fix this query
    let card = cards
        .into_iter()
        .find(|c| c.id == request.card_id)
        .ok_or("Card not found")?;

    // Calculate new schedule
    let result = schedule_card(
        card.state,
        request.rating,
        card.interval,
        card.ease_factor,
        card.review_count,
    );

    // Update the card
    queries::update_card_schedule(
        &conn,
        card.id,
        result.state,
        result.due,
        result.interval,
        result.ease_factor,
        card.review_count + 1,
    )
    .map_err(|e| e.to_string())?;

    // Record the review
    queries::insert_review(&conn, card.id, request.rating, result.interval, result.ease_factor)
        .map_err(|e| e.to_string())?;

    // Return updated card
    let updated_card = Card {
        id: card.id,
        deck_id: card.deck_id,
        front: card.front,
        back: card.back,
        state: result.state,
        due: Some(result.due),
        interval: result.interval,
        ease_factor: result.ease_factor,
        review_count: card.review_count + 1,
        created_at: card.created_at,
        updated_at: chrono::Utc::now(),
    };

    Ok(updated_card)
}
