// DeckList component for displaying hierarchical deck tree

import { useEffect, useMemo, useState } from "react";
import type { Deck } from "../types";
import {
  useDeckStore,
  flattenDeckTree,
  type DeckTreeNode,
} from "../stores/deckStore";
import { DeckCard } from "./DeckCard";

interface DeckListProps {
  onSelectDeck: (deck: Deck) => void;
  onStartReview: (deck: Deck) => void;
  onContextMenu: (deck: Deck, position: { x: number; y: number }) => void;
}

export function DeckList({
  onSelectDeck,
  onStartReview,
  onContextMenu,
}: DeckListProps) {
  const {
    deckTree,
    deckStats,
    selectedDeck,
    isLoading,
    fetchDecks,
    getDeckStatsRecursive,
  } = useDeckStore();

  const [statsLoaded, setStatsLoaded] = useState(false);

  // Flatten tree for rendering
  const flattenedDecks = useMemo(() => flattenDeckTree(deckTree), [deckTree]);

  // Load decks on mount
  useEffect(() => {
    fetchDecks();
  }, [fetchDecks]);

  // Load stats for all decks after decks are loaded
  useEffect(() => {
    if (flattenedDecks.length > 0 && !statsLoaded) {
      const loadStats = async () => {
        for (const node of flattenedDecks) {
          await getDeckStatsRecursive(node.deck.name);
        }
        setStatsLoaded(true);
      };
      loadStats();
    }
  }, [flattenedDecks, statsLoaded, getDeckStatsRecursive]);

  // Find the deck with most due cards
  const deckWithMostDue = useMemo(() => {
    let maxDue = 0;
    let deckId: number | null = null;
    for (const [id, stats] of deckStats) {
      if (stats.dueCards > maxDue) {
        maxDue = stats.dueCards;
        deckId = id;
      }
    }
    return deckId;
  }, [deckStats]);

  // Calculate parent hierarchy for tree connectors
  const getParentHasMoreChildren = (
    nodes: DeckTreeNode[],
    targetDeck: Deck
  ): boolean[] => {
    const result: boolean[] = [];
    const parts = targetDeck.name.split("::");

    if (parts.length <= 1) return result;

    // Walk down the tree to find the path
    let currentLevel = nodes;
    for (let i = 0; i < parts.length - 1; i++) {
      const prefix = parts.slice(0, i + 1).join("::");
      const nodeIndex = currentLevel.findIndex((n) => n.deck.name === prefix);
      if (nodeIndex >= 0) {
        // Does this parent have more children after the path we're taking?
        result.push(nodeIndex < currentLevel.length - 1);
        currentLevel = currentLevel[nodeIndex]?.children ?? [];
      }
    }

    return result;
  };

  // Check if a node is the last child at its level
  const isLastChildAtLevel = (
    nodes: DeckTreeNode[],
    deck: Deck
  ): boolean => {
    const parts = deck.name.split("::");
    if (parts.length <= 1) {
      // Root level
      const idx = nodes.findIndex((n) => n.deck.id === deck.id);
      return idx === nodes.length - 1;
    }

    // Find parent and check siblings
    let currentLevel = nodes;

    for (let i = 0; i < parts.length - 1; i++) {
      const prefix = parts.slice(0, i + 1).join("::");
      const node = currentLevel.find((n) => n.deck.name === prefix);
      if (node) {
        currentLevel = node.children;
      }
    }

    const idx = currentLevel.findIndex((n) => n.deck.id === deck.id);
    return idx === currentLevel.length - 1;
  };

  if (isLoading && flattenedDecks.length === 0) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-[var(--text-tertiary)]">Loading decks...</div>
      </div>
    );
  }

  if (flattenedDecks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="text-[var(--text-tertiary)] mb-4">No decks yet</div>
        <p className="text-body-sm text-[var(--text-tertiary)]">
          Import an .apkg file or create a new deck to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="deck-list flex flex-col gap-1">
      {flattenedDecks.map((node) => (
        <DeckCard
          key={node.deck.id}
          deck={node.deck}
          stats={deckStats.get(node.deck.id)}
          depth={node.depth}
          isSelected={selectedDeck?.id === node.deck.id}
          hasMostDue={node.deck.id === deckWithMostDue}
          isLastChild={isLastChildAtLevel(deckTree, node.deck)}
          parentHasMoreChildren={getParentHasMoreChildren(deckTree, node.deck)}
          onClick={() => onSelectDeck(node.deck)}
          onDoubleClick={() => onStartReview(node.deck)}
          onContextMenu={(e) => {
            e.preventDefault();
            onContextMenu(node.deck, { x: e.clientX, y: e.clientY });
          }}
        />
      ))}
    </div>
  );
}
