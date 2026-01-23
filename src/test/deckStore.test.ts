// Tests for deck store utilities

import { describe, test, expect } from "bun:test";
import {
  flattenDeckTree,
  getDeckDisplayName,
  getParentDeckName,
  isChildOf,
  type DeckTreeNode,
} from "../stores/deckStore";
import type { Deck, DeckSettings } from "../types";

// Helper to create a mock deck
function createMockDeck(id: number, name: string): Deck {
  const settings: DeckSettings = {};
  return {
    id,
    name,
    settings,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

// Helper to create a mock tree node
function createMockNode(deck: Deck, children: DeckTreeNode[] = []): DeckTreeNode {
  return {
    deck,
    children,
    depth: deck.name.split("::").length - 1,
  };
}

describe("getDeckDisplayName", () => {
  test("returns full name for top-level deck", () => {
    expect(getDeckDisplayName("Languages")).toBe("Languages");
  });

  test("returns last component for nested deck", () => {
    expect(getDeckDisplayName("Languages::Japanese")).toBe("Japanese");
  });

  test("returns last component for deeply nested deck", () => {
    expect(getDeckDisplayName("Languages::Japanese::Vocabulary")).toBe("Vocabulary");
  });

  test("handles empty string", () => {
    expect(getDeckDisplayName("")).toBe("");
  });
});

describe("getParentDeckName", () => {
  test("returns null for top-level deck", () => {
    expect(getParentDeckName("Languages")).toBeNull();
  });

  test("returns parent for nested deck", () => {
    expect(getParentDeckName("Languages::Japanese")).toBe("Languages");
  });

  test("returns parent for deeply nested deck", () => {
    expect(getParentDeckName("Languages::Japanese::Vocabulary")).toBe("Languages::Japanese");
  });
});

describe("isChildOf", () => {
  test("returns true for direct child", () => {
    expect(isChildOf("Languages::Japanese", "Languages")).toBe(true);
  });

  test("returns true for deeply nested child", () => {
    expect(isChildOf("Languages::Japanese::Vocabulary", "Languages")).toBe(true);
    expect(isChildOf("Languages::Japanese::Vocabulary", "Languages::Japanese")).toBe(true);
  });

  test("returns false for same deck", () => {
    expect(isChildOf("Languages", "Languages")).toBe(false);
  });

  test("returns false for unrelated deck", () => {
    expect(isChildOf("Math", "Languages")).toBe(false);
  });

  test("returns false for sibling deck", () => {
    expect(isChildOf("Languages::Spanish", "Languages::Japanese")).toBe(false);
  });

  test("handles partial name matches correctly", () => {
    // "Lang" is not a parent of "Languages"
    expect(isChildOf("Languages", "Lang")).toBe(false);
    // "Language" is not a parent of "Languages::Japanese"
    expect(isChildOf("Languages::Japanese", "Language")).toBe(false);
  });
});

describe("flattenDeckTree", () => {
  test("returns empty array for empty tree", () => {
    expect(flattenDeckTree([])).toEqual([]);
  });

  test("handles single node", () => {
    const deck = createMockDeck(1, "Languages");
    const node = createMockNode(deck);
    const result = flattenDeckTree([node]);

    expect(result).toHaveLength(1);
    expect(result[0]?.deck.name).toBe("Languages");
  });

  test("flattens tree with children in depth-first order", () => {
    const languages = createMockDeck(1, "Languages");
    const japanese = createMockDeck(2, "Languages::Japanese");
    const vocab = createMockDeck(3, "Languages::Japanese::Vocabulary");
    const grammar = createMockDeck(4, "Languages::Japanese::Grammar");
    const spanish = createMockDeck(5, "Languages::Spanish");

    const tree: DeckTreeNode[] = [
      createMockNode(languages, [
        createMockNode(japanese, [
          createMockNode(vocab),
          createMockNode(grammar),
        ]),
        createMockNode(spanish),
      ]),
    ];

    const result = flattenDeckTree(tree);

    expect(result).toHaveLength(5);
    expect(result.map((n) => n.deck.name)).toEqual([
      "Languages",
      "Languages::Japanese",
      "Languages::Japanese::Vocabulary",
      "Languages::Japanese::Grammar",
      "Languages::Spanish",
    ]);
  });

  test("handles multiple root nodes", () => {
    const languages = createMockDeck(1, "Languages");
    const math = createMockDeck(2, "Math");
    const science = createMockDeck(3, "Science");

    const tree: DeckTreeNode[] = [
      createMockNode(languages),
      createMockNode(math),
      createMockNode(science),
    ];

    const result = flattenDeckTree(tree);

    expect(result).toHaveLength(3);
    expect(result.map((n) => n.deck.name)).toEqual([
      "Languages",
      "Math",
      "Science",
    ]);
  });

  test("preserves depth information", () => {
    const languages = createMockDeck(1, "Languages");
    const japanese = createMockDeck(2, "Languages::Japanese");
    const vocab = createMockDeck(3, "Languages::Japanese::Vocabulary");

    const tree: DeckTreeNode[] = [
      createMockNode(languages, [
        createMockNode(japanese, [createMockNode(vocab)]),
      ]),
    ];

    const result = flattenDeckTree(tree);

    expect(result[0]?.depth).toBe(0);
    expect(result[1]?.depth).toBe(1);
    expect(result[2]?.depth).toBe(2);
  });
});
