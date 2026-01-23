// Test setup file with Tauri API mocks

// Mock the Tauri API
const mockInvoke = async (cmd: string, _args?: Record<string, unknown>) => {
  // Default mock responses for Tauri commands
  const mockResponses: Record<string, unknown> = {
    get_decks: [],
    create_deck: 1,
    update_deck: undefined,
    delete_deck: undefined,
    get_cards: [],
    create_card: 1,
    update_card: undefined,
    delete_card: undefined,
    get_due_cards: { cards: [], totalDue: 0 },
    submit_review: {},
    import_apkg: { decksImported: 0, cardsImported: 0 },
    export_apkg: undefined,
    get_stats: {
      totalDecks: 0,
      totalCards: 0,
      cardsReviewedToday: 0,
      currentStreak: 0,
      longestStreak: 0,
      deckStats: [],
    },
  };

  return mockResponses[cmd] ?? null;
};

// Set up global mocks
if (typeof globalThis !== "undefined") {
  (globalThis as Record<string, unknown>)["__TAURI_INTERNALS__"] = {
    invoke: mockInvoke,
  };
}

export { mockInvoke };
