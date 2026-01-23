import { describe, expect, it } from "bun:test";
import {
  renderTemplate,
  renderClozeField,
  extractClozeOrdinals,
  validateTemplate,
  renderCard,
  applyCardStyling,
} from "../utils/templateRenderer";
import type { FieldDefinition } from "../types";

// Helper to create standard fields
function makeFields(): FieldDefinition[] {
  return [
    { name: "Front", ord: 0 },
    { name: "Back", ord: 1 },
  ];
}

describe("Template Renderer", () => {
  describe("Basic Field Substitution", () => {
    it("should substitute basic field placeholders", () => {
      const fields = makeFields();
      const fieldValues = ["Hello", "World"];

      const result = renderTemplate("{{Front}} {{Back}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("Hello World");
    });

    it("should handle case-insensitive field names", () => {
      const fields = makeFields();
      const fieldValues = ["Hello", "World"];

      const result = renderTemplate("{{front}} {{BACK}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("Hello World");
    });

    it("should return empty string for missing fields", () => {
      const fields = makeFields();
      const fieldValues = ["Hello", "World"];

      const result = renderTemplate("{{Missing}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("");
    });

    it("should handle multiple occurrences of same field", () => {
      const fields = makeFields();
      const fieldValues = ["Hello", "World"];

      const result = renderTemplate("{{Front}} - {{Front}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("Hello - Hello");
    });

    it("should preserve HTML in field values", () => {
      const fields = makeFields();
      const fieldValues = ["<b>Bold</b>", "<i>Italic</i>"];

      const result = renderTemplate("{{Front}} {{Back}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("<b>Bold</b> <i>Italic</i>");
    });
  });

  describe("FrontSide Substitution", () => {
    it("should substitute {{FrontSide}} placeholder", () => {
      const fields = makeFields();
      const fieldValues = ["Question", "Answer"];

      const result = renderTemplate("{{FrontSide}}<hr>{{Back}}", {
        fields,
        fieldValues,
        frontSide: "Question",
      });

      expect(result).toBe("Question<hr>Answer");
    });

    it("should handle case-insensitive FrontSide", () => {
      const fields = makeFields();
      const fieldValues = ["Question", "Answer"];

      const result = renderTemplate("{{frontside}}<hr>{{Back}}", {
        fields,
        fieldValues,
        frontSide: "Question",
      });

      expect(result).toBe("Question<hr>Answer");
    });

    it("should not substitute FrontSide when not provided", () => {
      const fields = makeFields();
      const fieldValues = ["Question", "Answer"];

      const result = renderTemplate("{{FrontSide}}<hr>{{Back}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("{{FrontSide}}<hr>Answer");
    });
  });

  describe("Conditional Sections", () => {
    it("should show positive conditional when field is non-empty", () => {
      const fields = makeFields();
      const fieldValues = ["Hello", ""];

      const result = renderTemplate(
        "{{#Front}}Has front{{/Front}}{{#Back}}Has back{{/Back}}",
        {
          fields,
          fieldValues,
        }
      );

      expect(result).toBe("Has front");
    });

    it("should hide positive conditional when field is empty", () => {
      const fields = makeFields();
      const fieldValues = ["", "World"];

      const result = renderTemplate("{{#Front}}Has front{{/Front}}{{Back}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("World");
    });

    it("should show inverted conditional when field is empty", () => {
      const fields = makeFields();
      const fieldValues = ["Hello", ""];

      const result = renderTemplate(
        "{{^Front}}No front{{/Front}}{{^Back}}No back{{/Back}}",
        {
          fields,
          fieldValues,
        }
      );

      expect(result).toBe("No back");
    });

    it("should hide inverted conditional when field is non-empty", () => {
      const fields = makeFields();
      const fieldValues = ["Hello", "World"];

      const result = renderTemplate("{{^Front}}No front{{/Front}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("");
    });

    it("should treat whitespace-only fields as empty", () => {
      const fields = makeFields();
      const fieldValues = ["   ", "World"];

      const result = renderTemplate("{{^Front}}Empty{{/Front}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("Empty");
    });

    it("should treat HTML-only fields as empty", () => {
      const fields = makeFields();
      const fieldValues = ["<br><div></div>", "World"];

      const result = renderTemplate("{{^Front}}Empty{{/Front}}", {
        fields,
        fieldValues,
      });

      expect(result).toBe("Empty");
    });

    it("should handle nested content in conditionals", () => {
      const fields = makeFields();
      const fieldValues = ["Hello", "World"];

      const result = renderTemplate(
        "{{#Front}}<div>{{Front}}</div>{{/Front}}",
        {
          fields,
          fieldValues,
        }
      );

      expect(result).toBe("<div>Hello</div>");
    });
  });

  describe("Cloze Deletions", () => {
    it("should render cloze as hidden on question side", () => {
      const fields: FieldDefinition[] = [{ name: "Text", ord: 0 }];
      const fieldValues = ["The capital of {{c1::France}} is Paris."];

      const result = renderTemplate("{{cloze:Text}}", {
        fields,
        fieldValues,
        clozeOrdinal: undefined, // Question side
      });

      expect(result).toContain("[...]");
      expect(result).toContain("cloze-hidden");
      expect(result).not.toContain("France");
    });

    it("should render cloze as revealed on answer side", () => {
      const fields: FieldDefinition[] = [{ name: "Text", ord: 0 }];
      const fieldValues = ["The capital of {{c1::France}} is Paris."];

      const result = renderTemplate("{{cloze:Text}}", {
        fields,
        fieldValues,
        clozeOrdinal: 1, // Answer side, cloze 1
      });

      expect(result).toContain("France");
      expect(result).toContain("cloze-revealed");
    });

    it("should show hint when provided", () => {
      const fields: FieldDefinition[] = [{ name: "Text", ord: 0 }];
      const fieldValues = ["The capital of {{c1::France::country}} is Paris."];

      const result = renderTemplate("{{cloze:Text}}", {
        fields,
        fieldValues,
        clozeOrdinal: undefined,
      });

      expect(result).toContain("[country]");
    });

    it("should handle multiple clozes with different ordinals", () => {
      const fields: FieldDefinition[] = [{ name: "Text", ord: 0 }];
      const fieldValues = ["{{c1::France}} and {{c2::Germany}} are countries."];

      // Answer side for cloze 1
      const result = renderTemplate("{{cloze:Text}}", {
        fields,
        fieldValues,
        clozeOrdinal: 1,
      });

      expect(result).toContain("France");
      expect(result).toContain("cloze-revealed");
      expect(result).toContain("Germany");
      expect(result).toContain("cloze-context"); // Other clozes shown for context
    });
  });
});

describe("Cloze Field Rendering", () => {
  it("should render all clozes as hidden when no ordinal provided", () => {
    const result = renderClozeField(
      "{{c1::one}} and {{c2::two}}",
      undefined
    );

    expect(result).toContain("[...]");
    expect(result.match(/cloze-hidden/g)?.length).toBe(2);
  });

  it("should reveal active cloze and show context for others", () => {
    const result = renderClozeField("{{c1::one}} and {{c2::two}}", 1);

    expect(result).toContain("one");
    expect(result).toContain("cloze-revealed");
    expect(result).toContain("two");
    expect(result).toContain("cloze-context");
  });
});

describe("Extract Cloze Ordinals", () => {
  it("should extract unique cloze ordinals", () => {
    const text = "{{c1::one}} and {{c2::two}} and {{c1::another one}}";
    const ordinals = extractClozeOrdinals(text);

    expect(ordinals).toEqual([1, 2]);
  });

  it("should return empty array for text without clozes", () => {
    const text = "No clozes here";
    const ordinals = extractClozeOrdinals(text);

    expect(ordinals).toEqual([]);
  });

  it("should sort ordinals", () => {
    const text = "{{c3::three}} {{c1::one}} {{c2::two}}";
    const ordinals = extractClozeOrdinals(text);

    expect(ordinals).toEqual([1, 2, 3]);
  });
});

describe("Template Validation", () => {
  it("should pass valid templates", () => {
    const errors = validateTemplate("{{Front}} {{Back}}");
    expect(errors).toHaveLength(0);
  });

  it("should detect unclosed conditionals", () => {
    const errors = validateTemplate("{{#Front}}content");
    expect(errors.some((e) => e.includes("Unclosed"))).toBe(true);
  });

  it("should detect extra closing tags", () => {
    const errors = validateTemplate("{{/Front}}");
    expect(errors.some((e) => e.includes("Extra closing"))).toBe(true);
  });

  it("should pass matching conditionals", () => {
    const errors = validateTemplate("{{#Front}}content{{/Front}}");
    expect(errors).toHaveLength(0);
  });
});

describe("Render Card", () => {
  it("should render both front and back", () => {
    const fields = makeFields();
    const fieldValues = ["Question", "Answer"];

    const { front, back } = renderCard(
      "{{Front}}",
      "{{FrontSide}}<hr>{{Back}}",
      fields,
      fieldValues
    );

    expect(front).toBe("Question");
    expect(back).toBe("Question<hr>Answer");
  });

  it("should handle cloze cards", () => {
    const fields: FieldDefinition[] = [{ name: "Text", ord: 0 }];
    const fieldValues = ["The capital of {{c1::France}} is Paris."];

    const { front, back } = renderCard(
      "{{cloze:Text}}",
      "{{cloze:Text}}",
      fields,
      fieldValues,
      1
    );

    // Front hides all clozes
    expect(front).toContain("[...]");
    // Back reveals active cloze
    expect(back).toContain("France");
  });
});

describe("Apply Card Styling", () => {
  it("should wrap content with CSS and card div", () => {
    const result = applyCardStyling(
      "content",
      ".card { color: black; }",
      false
    );

    expect(result).toContain("<style>.card { color: black; }</style>");
    expect(result).toContain('class="card "');
    expect(result).toContain("content");
  });

  it("should add nightMode class for dark mode", () => {
    const result = applyCardStyling("content", "", true);

    expect(result).toContain("nightMode");
  });

  it("should not add nightMode class for light mode", () => {
    const result = applyCardStyling("content", "", false);

    expect(result).not.toContain("nightMode");
  });
});
