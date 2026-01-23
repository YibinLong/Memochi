// Tests for tag store functionality
import { describe, expect, it, beforeEach } from "bun:test";
import { flattenTagTree, type TagTreeNode, type TagInfo } from "../stores/tagStore";

describe("Tag Store", () => {
  describe("flattenTagTree", () => {
    it("should flatten empty tree", () => {
      const result = flattenTagTree([]);
      expect(result).toEqual([]);
    });

    it("should flatten single node", () => {
      const tree: TagTreeNode[] = [
        { name: "vocabulary", displayName: "vocabulary", children: [], count: 5 },
      ];
      const result = flattenTagTree(tree);
      expect(result).toHaveLength(1);
      expect(result[0]?.node.name).toBe("vocabulary");
      expect(result[0]?.depth).toBe(0);
    });

    it("should flatten nested nodes with correct depth", () => {
      const tree: TagTreeNode[] = [
        {
          name: "languages",
          displayName: "languages",
          count: 0,
          children: [
            {
              name: "languages::japanese",
              displayName: "japanese",
              count: 3,
              children: [
                {
                  name: "languages::japanese::vocabulary",
                  displayName: "vocabulary",
                  count: 10,
                  children: [],
                },
              ],
            },
          ],
        },
      ];
      const result = flattenTagTree(tree);
      expect(result).toHaveLength(3);
      expect(result[0]?.node.name).toBe("languages");
      expect(result[0]?.depth).toBe(0);
      expect(result[1]?.node.name).toBe("languages::japanese");
      expect(result[1]?.depth).toBe(1);
      expect(result[2]?.node.name).toBe("languages::japanese::vocabulary");
      expect(result[2]?.depth).toBe(2);
    });

    it("should handle multiple siblings", () => {
      const tree: TagTreeNode[] = [
        { name: "reading", displayName: "reading", children: [], count: 3 },
        { name: "vocabulary", displayName: "vocabulary", children: [], count: 5 },
        { name: "grammar", displayName: "grammar", children: [], count: 2 },
      ];
      const result = flattenTagTree(tree);
      expect(result).toHaveLength(3);
      expect(result.map((r) => r.node.name)).toEqual([
        "reading",
        "vocabulary",
        "grammar",
      ]);
      expect(result.every((r) => r.depth === 0)).toBe(true);
    });

    it("should handle complex tree structure", () => {
      const tree: TagTreeNode[] = [
        {
          name: "languages",
          displayName: "languages",
          count: 0,
          children: [
            {
              name: "languages::japanese",
              displayName: "japanese",
              count: 0,
              children: [
                {
                  name: "languages::japanese::n5",
                  displayName: "n5",
                  count: 10,
                  children: [],
                },
                {
                  name: "languages::japanese::n4",
                  displayName: "n4",
                  count: 15,
                  children: [],
                },
              ],
            },
            {
              name: "languages::spanish",
              displayName: "spanish",
              count: 5,
              children: [],
            },
          ],
        },
        { name: "math", displayName: "math", count: 8, children: [] },
      ];
      const result = flattenTagTree(tree);
      expect(result).toHaveLength(6);
      // languages (0), japanese (1), n5 (2), n4 (2), spanish (1), math (0)
      expect(result.map((r) => r.depth)).toEqual([0, 1, 2, 2, 1, 0]);
    });
  });

  describe("Tag hierarchy parsing", () => {
    it("should parse simple tag", () => {
      const tag = "vocabulary";
      const parts = tag.split("::");
      expect(parts).toEqual(["vocabulary"]);
    });

    it("should parse hierarchical tag", () => {
      const tag = "languages::japanese::vocabulary";
      const parts = tag.split("::");
      expect(parts).toEqual(["languages", "japanese", "vocabulary"]);
    });

    it("should get display name from hierarchical tag", () => {
      const tag = "languages::japanese::vocabulary";
      const parts = tag.split("::");
      const displayName = parts[parts.length - 1];
      expect(displayName).toBe("vocabulary");
    });
  });

  describe("Tag filtering", () => {
    const mockTags: TagInfo[] = [
      { name: "vocabulary", count: 10 },
      { name: "grammar", count: 5 },
      { name: "languages::japanese", count: 8 },
      { name: "languages::spanish", count: 3 },
      { name: "important", count: 15 },
    ];

    it("should filter tags by query", () => {
      const query = "lang";
      const filtered = mockTags.filter((t) =>
        t.name.toLowerCase().includes(query.toLowerCase())
      );
      expect(filtered).toHaveLength(2);
      expect(filtered.map((t) => t.name)).toContain("languages::japanese");
      expect(filtered.map((t) => t.name)).toContain("languages::spanish");
    });

    it("should filter tags case-insensitively", () => {
      const query = "VOCAB";
      const filtered = mockTags.filter((t) =>
        t.name.toLowerCase().includes(query.toLowerCase())
      );
      expect(filtered).toHaveLength(1);
      expect(filtered[0]?.name).toBe("vocabulary");
    });

    it("should return all tags for empty query", () => {
      const query = "";
      const filtered = query
        ? mockTags.filter((t) =>
            t.name.toLowerCase().includes(query.toLowerCase())
          )
        : mockTags;
      expect(filtered).toHaveLength(5);
    });
  });

  describe("Tag suggestions", () => {
    const mockTags: TagInfo[] = [
      { name: "languages::japanese::vocabulary", count: 10 },
      { name: "languages::japanese::grammar", count: 5 },
      { name: "languages::spanish", count: 3 },
      { name: "vocabulary", count: 8 },
    ];

    it("should suggest tags matching input", () => {
      const input = "vocab";
      const suggestions = mockTags
        .filter((t) => t.name.toLowerCase().includes(input.toLowerCase()))
        .map((t) => t.name);
      expect(suggestions).toContain("vocabulary");
      expect(suggestions).toContain("languages::japanese::vocabulary");
    });

    it("should handle hierarchical input", () => {
      const input = "languages::japanese::";
      const parentPath = input.slice(0, -2); // Remove trailing ::
      const parentPrefix = input;

      // Filter tags starting with this prefix
      const childSuggestions = mockTags
        .filter((t) => t.name.startsWith(parentPrefix))
        .map((t) => t.name);

      expect(childSuggestions).toContain("languages::japanese::vocabulary");
      expect(childSuggestions).toContain("languages::japanese::grammar");
      expect(childSuggestions).not.toContain("languages::spanish");
    });
  });
});
