// Tests for markdown integration in template renderer

import { describe, expect, it } from "bun:test";
import {
  renderTemplate,
  renderCard,
  isMarkdownEnabled,
  applyCardStyling,
} from "../utils/templateRenderer";
import type { FieldDefinition } from "../types";

describe("isMarkdownEnabled", () => {
  it("should return true when marker is present", () => {
    const css = `/* markdown-enabled */
.card { font-size: 20px; }`;
    expect(isMarkdownEnabled(css)).toBe(true);
  });

  it("should return false when marker is absent", () => {
    const css = `.card { font-size: 20px; }`;
    expect(isMarkdownEnabled(css)).toBe(false);
  });

  it("should return false for empty CSS", () => {
    expect(isMarkdownEnabled("")).toBe(false);
  });

  it("should handle marker at end of CSS", () => {
    const css = `.card { font-size: 20px; }
/* markdown-enabled */`;
    expect(isMarkdownEnabled(css)).toBe(true);
  });
});

describe("renderTemplate with markdown", () => {
  const fields: FieldDefinition[] = [
    { name: "Front", ord: 0 },
    { name: "Back", ord: 1 },
  ];

  it("should render markdown when enabled", () => {
    const result = renderTemplate("{{Front}}", {
      fields,
      fieldValues: ["**bold** and *italic*", "back"],
      markdownEnabled: true,
    });

    expect(result).toContain("<strong>bold</strong>");
    expect(result).toContain("<em>italic</em>");
  });

  it("should not render markdown when disabled", () => {
    const result = renderTemplate("{{Front}}", {
      fields,
      fieldValues: ["**bold** and *italic*", "back"],
      markdownEnabled: false,
    });

    expect(result).toContain("**bold**");
    expect(result).toContain("*italic*");
    expect(result).not.toContain("<strong>");
  });

  it("should render markdown by default when not specified", () => {
    const result = renderTemplate("{{Front}}", {
      fields,
      fieldValues: ["**bold**", "back"],
      // markdownEnabled not specified
    });

    // By default, markdown is not enabled
    expect(result).toContain("**bold**");
    expect(result).not.toContain("<strong>");
  });

  it("should preserve cloze syntax when rendering markdown", () => {
    const result = renderTemplate("{{Front}}", {
      fields,
      fieldValues: ["**Bold** with {{c1::answer}}", "back"],
      markdownEnabled: true,
    });

    expect(result).toContain("<strong>Bold</strong>");
    expect(result).toContain("{{c1::answer}}");
  });

  it("should handle multiple fields with markdown", () => {
    const result = renderTemplate("{{Front}} - {{Back}}", {
      fields,
      fieldValues: ["**first**", "*second*"],
      markdownEnabled: true,
    });

    expect(result).toContain("<strong>first</strong>");
    expect(result).toContain("<em>second</em>");
  });
});

describe("renderCard with markdown", () => {
  const fields: FieldDefinition[] = [
    { name: "Front", ord: 0 },
    { name: "Back", ord: 1 },
  ];

  it("should render markdown on both sides when enabled", () => {
    const { front, back } = renderCard(
      "{{Front}}",
      "{{FrontSide}}<hr>{{Back}}",
      fields,
      ["**question**", "*answer*"],
      undefined,
      true // markdownEnabled
    );

    expect(front).toContain("<strong>question</strong>");
    expect(back).toContain("<strong>question</strong>"); // from FrontSide
    expect(back).toContain("<em>answer</em>");
  });

  it("should not render markdown when disabled", () => {
    const { front, back } = renderCard(
      "{{Front}}",
      "{{Back}}",
      fields,
      ["**question**", "*answer*"],
      undefined,
      false // markdownEnabled
    );

    expect(front).toContain("**question**");
    expect(front).not.toContain("<strong>");
    expect(back).toContain("*answer*");
    expect(back).not.toContain("<em>");
  });
});

describe("applyCardStyling with markdown", () => {
  it("should include markdown class when enabled", () => {
    const result = applyCardStyling("content", ".card {}", false, true);
    expect(result).toContain("markdown-content");
  });

  it("should not include markdown class when disabled", () => {
    const result = applyCardStyling("content", ".card {}", false, false);
    expect(result).not.toContain("markdown-content");
  });

  it("should include markdown CSS when enabled", () => {
    const result = applyCardStyling("content", ".card {}", false, true);
    // Check for some markdown CSS rules
    expect(result).toContain(".markdown-content h1");
    expect(result).toContain(".markdown-content code");
    expect(result).toContain(".markdown-content blockquote");
  });

  it("should not include markdown CSS when disabled", () => {
    const result = applyCardStyling("content", ".card {}", false, false);
    expect(result).not.toContain(".markdown-content h1");
  });

  it("should combine with dark mode class", () => {
    const result = applyCardStyling("content", ".card {}", true, true);
    expect(result).toContain("nightMode");
    expect(result).toContain("markdown-content");
  });
});
