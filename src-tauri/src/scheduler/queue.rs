// Review queue management

use crate::db::models::Card;
use std::collections::VecDeque;

/// Review queue that manages the order of cards to review
#[derive(Debug, Default)]
pub struct ReviewQueue {
    /// Cards due for review
    review_cards: VecDeque<Card>,
    /// New cards to introduce
    new_cards: VecDeque<Card>,
    /// Cards in learning
    learning_cards: VecDeque<Card>,
    /// Maximum new cards per session
    new_cards_limit: i32,
    /// New cards shown this session
    new_cards_shown: i32,
}

impl ReviewQueue {
    pub fn new(new_cards_limit: i32) -> Self {
        Self {
            review_cards: VecDeque::new(),
            new_cards: VecDeque::new(),
            learning_cards: VecDeque::new(),
            new_cards_limit,
            new_cards_shown: 0,
        }
    }

    /// Load cards into the queue
    pub fn load(&mut self, cards: Vec<Card>) {
        for card in cards {
            match card.state {
                crate::db::models::CardState::New => {
                    self.new_cards.push_back(card);
                }
                crate::db::models::CardState::Learning => {
                    self.learning_cards.push_back(card);
                }
                crate::db::models::CardState::Review => {
                    self.review_cards.push_back(card);
                }
                crate::db::models::CardState::Suspended => {
                    // Don't add suspended cards
                }
            }
        }
    }

    /// Get the next card to review
    /// Priority: learning > new (if under limit) > review
    pub fn next(&mut self) -> Option<Card> {
        // Learning cards first (they have short intervals)
        if let Some(card) = self.learning_cards.pop_front() {
            return Some(card);
        }

        // Interleave new cards if under limit
        if self.new_cards_shown < self.new_cards_limit {
            if let Some(card) = self.new_cards.pop_front() {
                self.new_cards_shown += 1;
                return Some(card);
            }
        }

        // Review cards
        if let Some(card) = self.review_cards.pop_front() {
            return Some(card);
        }

        // If we've shown all review cards, show more new cards
        self.new_cards.pop_front()
    }

    /// Return a card to the queue (e.g., for undo or reschedule)
    pub fn return_card(&mut self, card: Card) {
        match card.state {
            crate::db::models::CardState::New => {
                self.new_cards.push_front(card);
                self.new_cards_shown = (self.new_cards_shown - 1).max(0);
            }
            crate::db::models::CardState::Learning => {
                self.learning_cards.push_back(card);
            }
            crate::db::models::CardState::Review => {
                self.review_cards.push_front(card);
            }
            crate::db::models::CardState::Suspended => {}
        }
    }

    /// Get remaining count
    pub fn remaining(&self) -> usize {
        self.learning_cards.len()
            + (self.new_cards_limit - self.new_cards_shown).max(0) as usize
            + self.review_cards.len()
            + self.new_cards.len()
    }

    /// Get counts by type
    pub fn counts(&self) -> (usize, usize, usize) {
        (
            self.new_cards.len(),
            self.learning_cards.len(),
            self.review_cards.len(),
        )
    }

    /// Check if queue is empty
    pub fn is_empty(&self) -> bool {
        self.learning_cards.is_empty()
            && self.new_cards.is_empty()
            && self.review_cards.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::models::CardState;
    use chrono::Utc;

    fn make_card(id: i64, state: CardState) -> Card {
        Card {
            id,
            deck_id: 1,
            front: format!("Front {}", id),
            back: format!("Back {}", id),
            state,
            due: Some(Utc::now()),
            interval: 1,
            ease_factor: 2.5,
            review_count: 0,
            created_at: Utc::now(),
            updated_at: Utc::now(),
        }
    }

    #[test]
    fn test_learning_cards_first() {
        let mut queue = ReviewQueue::new(20);
        queue.load(vec![
            make_card(1, CardState::Review),
            make_card(2, CardState::Learning),
            make_card(3, CardState::New),
        ]);

        let next = queue.next().unwrap();
        assert_eq!(next.id, 2); // Learning card first
    }

    #[test]
    fn test_new_cards_limited() {
        let mut queue = ReviewQueue::new(1);
        queue.load(vec![
            make_card(1, CardState::New),
            make_card(2, CardState::New),
            make_card(3, CardState::Review),
        ]);

        let _ = queue.next(); // First new card
        let next = queue.next().unwrap();
        assert_eq!(next.id, 3); // Should be review card, not second new card
    }
}
