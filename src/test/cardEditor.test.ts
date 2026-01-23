import { describe, expect, it } from "bun:test";
import { handleRichTextShortcut } from "../components/RichTextToolbar";
import { flattenDeckTree, getDeckDisplayName, type DeckTreeNode } from "../stores/deckStore";
import type { Deck } from "../types";

// Mock textarea element for testing
function createMockTextarea(
  value: string,
  selectionStart: number,
  selectionEnd: number
): HTMLTextAreaElement {
  return {
    value,
    selectionStart,
    selectionEnd,
    setSelectionRange: () => {},
    focus: () => {},
  } as unknown as HTMLTextAreaElement;
}

// Mock keyboard event for testing
function createMockKeyEvent(
  key: string,
  options: { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean } = {}
): React.KeyboardEvent<HTMLTextAreaElement> {
  const textarea = createMockTextarea("", 0, 0);
  return {
    key,
    metaKey: options.metaKey ?? false,
    ctrlKey: options.ctrlKey ?? false,
    shiftKey: options.shiftKey ?? false,
    currentTarget: textarea,
    preventDefault: () => {},
  } as unknown as React.KeyboardEvent<HTMLTextAreaElement>;
}

describe("Rich Text Toolbar", () => {
  describe("handleRichTextShortcut", () => {
    it("should wrap selection with bold tags on Cmd+B", () => {
      const value = "hello world";
      const event = createMockKeyEvent("b", { metaKey: true });
      const textarea = createMockTextarea(value, 0, 5);
      (event as any).currentTarget = textarea;

      let newValue = "";
      const onChange = (v: string) => {
        newValue = v;
      };

      const handled = handleRichTextShortcut(event, value, onChange);

      expect(handled).toBe(true);
      expect(newValue).toBe("<b>hello</b> world");
    });

    it("should wrap selection with italic tags on Cmd+I", () => {
      const value = "hello world";
      const event = createMockKeyEvent("i", { metaKey: true });
      const textarea = createMockTextarea(value, 6, 11);
      (event as any).currentTarget = textarea;

      let newValue = "";
      const onChange = (v: string) => {
        newValue = v;
      };

      const handled = handleRichTextShortcut(event, value, onChange);

      expect(handled).toBe(true);
      expect(newValue).toBe("hello <i>world</i>");
    });

    it("should wrap selection with underline tags on Cmd+U", () => {
      const value = "hello world";
      const event = createMockKeyEvent("u", { metaKey: true });
      const textarea = createMockTextarea(value, 0, 5);
      (event as any).currentTarget = textarea;

      let newValue = "";
      const onChange = (v: string) => {
        newValue = v;
      };

      const handled = handleRichTextShortcut(event, value, onChange);

      expect(handled).toBe(true);
      expect(newValue).toBe("<u>hello</u> world");
    });

    it("should create cloze deletion on Cmd+Shift+C", () => {
      const value = "The capital is Paris";
      const event = createMockKeyEvent("c", { metaKey: true, shiftKey: true });
      const textarea = createMockTextarea(value, 15, 20); // Select "Paris"
      (event as any).currentTarget = textarea;

      let newValue = "";
      const onChange = (v: string) => {
        newValue = v;
      };

      const handled = handleRichTextShortcut(event, value, onChange);

      expect(handled).toBe(true);
      expect(newValue).toBe("The capital is {{c1::Paris}}");
    });

    it("should increment cloze number when adding to text with existing clozes", () => {
      const value = "{{c1::One}} and two";
      const event = createMockKeyEvent("c", { metaKey: true, shiftKey: true });
      const textarea = createMockTextarea(value, 16, 19); // Select "two"
      (event as any).currentTarget = textarea;

      let newValue = "";
      const onChange = (v: string) => {
        newValue = v;
      };

      const handled = handleRichTextShortcut(event, value, onChange);

      expect(handled).toBe(true);
      expect(newValue).toBe("{{c1::One}} and {{c2::two}}");
    });

    it("should use placeholder when no text is selected for cloze", () => {
      const value = "The capital is ";
      const event = createMockKeyEvent("c", { metaKey: true, shiftKey: true });
      const textarea = createMockTextarea(value, 15, 15); // Cursor at end
      (event as any).currentTarget = textarea;

      let newValue = "";
      const onChange = (v: string) => {
        newValue = v;
      };

      const handled = handleRichTextShortcut(event, value, onChange);

      expect(handled).toBe(true);
      expect(newValue).toBe("The capital is {{c1::...}}");
    });

    it("should not handle non-shortcut key presses", () => {
      const value = "hello";
      const event = createMockKeyEvent("x", { metaKey: true });
      const textarea = createMockTextarea(value, 0, 5);
      (event as any).currentTarget = textarea;

      let newValue = "";
      const onChange = (v: string) => {
        newValue = v;
      };

      const handled = handleRichTextShortcut(event, value, onChange);

      expect(handled).toBe(false);
      expect(newValue).toBe(""); // No change
    });

    it("should not handle key press without modifier", () => {
      const value = "hello";
      const event = createMockKeyEvent("b", {});
      const textarea = createMockTextarea(value, 0, 5);
      (event as any).currentTarget = textarea;

      const onChange = (_v: string) => {
        // Should not be called
      };

      const handled = handleRichTextShortcut(event, value, onChange);

      expect(handled).toBe(false);
    });
  });
});

describe("Deck Tree Utilities", () => {
  const createDeck = (id: number, name: string): Deck => ({
    id,
    name,
    settings: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  describe("getDeckDisplayName", () => {
    it("should return the full name for top-level decks", () => {
      expect(getDeckDisplayName("Default")).toBe("Default");
    });

    it("should return last part for hierarchical decks", () => {
      expect(getDeckDisplayName("Languages::Japanese::Vocab")).toBe("Vocab");
    });

    it("should handle single-level names", () => {
      expect(getDeckDisplayName("SingleDeck")).toBe("SingleDeck");
    });

    it("should handle empty strings", () => {
      expect(getDeckDisplayName("")).toBe("");
    });
  });

  describe("flattenDeckTree", () => {
    it("should flatten nested deck tree to array", () => {
      const tree: DeckTreeNode[] = [
        {
          deck: createDeck(1, "Parent"),
          depth: 0,
          children: [
            {
              deck: createDeck(2, "Parent::Child"),
              depth: 1,
              children: [],
            },
          ],
        },
        {
          deck: createDeck(3, "Another"),
          depth: 0,
          children: [],
        },
      ];

      const result = flattenDeckTree(tree);

      expect(result).toHaveLength(3);
      expect(result[0]?.deck.name).toBe("Parent");
      expect(result[1]?.deck.name).toBe("Parent::Child");
      expect(result[2]?.deck.name).toBe("Another");
    });

    it("should preserve depth information", () => {
      const tree: DeckTreeNode[] = [
        {
          deck: createDeck(1, "Parent"),
          depth: 0,
          children: [
            {
              deck: createDeck(2, "Parent::Child"),
              depth: 1,
              children: [
                {
                  deck: createDeck(3, "Parent::Child::GrandChild"),
                  depth: 2,
                  children: [],
                },
              ],
            },
          ],
        },
      ];

      const result = flattenDeckTree(tree);

      expect(result[0]?.depth).toBe(0);
      expect(result[1]?.depth).toBe(1);
      expect(result[2]?.depth).toBe(2);
    });

    it("should handle empty tree", () => {
      const result = flattenDeckTree([]);
      expect(result).toHaveLength(0);
    });
  });
});

describe("Tag Input", () => {
  it("should add new tag to list", () => {
    const existingTags = ["tag1", "tag2"];
    const newTag = "tag3";

    // Simulate adding a tag
    const result = [...existingTags, newTag];

    expect(result).toEqual(["tag1", "tag2", "tag3"]);
  });

  it("should not add duplicate tags", () => {
    const existingTags = ["tag1", "tag2"];
    const newTag = "tag1";

    // Simulate duplicate check
    const result = existingTags.includes(newTag)
      ? existingTags
      : [...existingTags, newTag];

    expect(result).toEqual(["tag1", "tag2"]);
  });

  it("should remove tag from list", () => {
    const tags = ["tag1", "tag2", "tag3"];
    const tagToRemove = "tag2";

    const result = tags.filter((t) => t !== tagToRemove);

    expect(result).toEqual(["tag1", "tag3"]);
  });

  it("should trim whitespace from tags", () => {
    const tag = "  tag with spaces  ";
    const trimmed = tag.trim();

    expect(trimmed).toBe("tag with spaces");
  });

  it("should handle hierarchical tags", () => {
    const tags = ["languages::japanese", "languages::korean", "vocabulary"];

    const languageTags = tags.filter((t) => t.startsWith("languages::"));

    expect(languageTags).toHaveLength(2);
    expect(languageTags).toContain("languages::japanese");
    expect(languageTags).toContain("languages::korean");
  });
});

describe("Card Editor Field Management", () => {
  it("should initialize field values from note type fields", () => {
    const noteTypeFields = [
      { name: "Front", ord: 0 },
      { name: "Back", ord: 1 },
      { name: "Extra", ord: 2 },
    ];

    const initialValues = noteTypeFields.map(() => "");

    expect(initialValues).toEqual(["", "", ""]);
  });

  it("should update specific field value", () => {
    const fieldValues = ["Hello", "World", "Extra"];
    const index = 1;
    const newValue = "Universe";

    const updated = fieldValues.map((v, i) => (i === index ? newValue : v));

    expect(updated).toEqual(["Hello", "Universe", "Extra"]);
  });

  it("should preserve existing field values when editing", () => {
    const existingNote = {
      id: 1,
      noteTypeId: 1,
      fields: ["Question", "Answer"],
      tags: ["test"],
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    };

    const fieldValues = [...existingNote.fields];

    expect(fieldValues).toEqual(["Question", "Answer"]);
  });
});

describe("Cloze Number Management", () => {
  it("should find highest cloze number in text", () => {
    const text = "{{c1::one}} {{c3::three}} {{c2::two}}";
    const matches = text.match(/\{\{c(\d+)::/g);

    if (matches) {
      const numbers = matches.map((m) => parseInt(m.match(/\d+/)?.[0] || "0"));
      const highest = Math.max(...numbers);
      expect(highest).toBe(3);
    }
  });

  it("should return 1 as next number when no clozes exist", () => {
    const text = "No clozes here";
    const matches = text.match(/\{\{c(\d+)::/g);

    let nextNum = 1;
    if (matches) {
      const numbers = matches.map((m) => parseInt(m.match(/\d+/)?.[0] || "0"));
      nextNum = Math.max(...numbers) + 1;
    }

    expect(nextNum).toBe(1);
  });

  it("should calculate next cloze number correctly", () => {
    const text = "{{c1::one}} {{c2::two}}";
    const matches = text.match(/\{\{c(\d+)::/g);

    let nextNum = 1;
    if (matches) {
      const numbers = matches.map((m) => parseInt(m.match(/\d+/)?.[0] || "0"));
      nextNum = Math.max(...numbers) + 1;
    }

    expect(nextNum).toBe(3);
  });
});
