// Tests for markdown parser utility

import { describe, expect, it } from "bun:test";
import {
  parseMarkdown,
  parseMarkdownWithCloze,
  containsMarkdown,
} from "../utils/markdownParser";

describe("parseMarkdown", () => {
  it("should return empty string for empty input", () => {
    expect(parseMarkdown("")).toBe("");
    expect(parseMarkdown(null as unknown as string)).toBe("");
    expect(parseMarkdown(undefined as unknown as string)).toBe("");
  });

  it("should parse bold text", () => {
    const result = parseMarkdown("**bold**");
    expect(result).toContain("<strong>");
    expect(result).toContain("bold");
    expect(result).toContain("</strong>");
  });

  it("should parse italic text", () => {
    const result = parseMarkdown("*italic*");
    expect(result).toContain("<em>");
    expect(result).toContain("italic");
    expect(result).toContain("</em>");
  });

  it("should parse inline code", () => {
    const result = parseMarkdown("`code`");
    expect(result).toContain("<code>");
    expect(result).toContain("code");
    expect(result).toContain("</code>");
  });

  it("should parse links", () => {
    const result = parseMarkdown("[link](https://example.com)");
    expect(result).toContain("<a");
    expect(result).toContain('href="https://example.com"');
    expect(result).toContain("link");
    expect(result).toContain("</a>");
  });

  it("should parse headers for multi-line content", () => {
    const result = parseMarkdown("# Heading\n\nParagraph");
    expect(result).toContain("<h1>");
    expect(result).toContain("Heading");
    expect(result).toContain("</h1>");
  });

  it("should parse unordered lists", () => {
    const result = parseMarkdown("- item 1\n- item 2");
    expect(result).toContain("<ul>");
    expect(result).toContain("<li>");
    expect(result).toContain("item 1");
    expect(result).toContain("item 2");
    expect(result).toContain("</li>");
    expect(result).toContain("</ul>");
  });

  it("should parse ordered lists", () => {
    const result = parseMarkdown("1. first\n2. second");
    expect(result).toContain("<ol>");
    expect(result).toContain("<li>");
    expect(result).toContain("first");
    expect(result).toContain("second");
    expect(result).toContain("</li>");
    expect(result).toContain("</ol>");
  });

  it("should parse blockquotes", () => {
    const result = parseMarkdown("> quote");
    expect(result).toContain("<blockquote>");
    expect(result).toContain("quote");
    expect(result).toContain("</blockquote>");
  });

  it("should parse code blocks", () => {
    const result = parseMarkdown("```\ncode block\n```");
    expect(result).toContain("<pre>");
    expect(result).toContain("<code>");
    expect(result).toContain("code block");
  });

  it("should parse strikethrough (GFM)", () => {
    const result = parseMarkdown("~~strikethrough~~");
    expect(result).toContain("<del>");
    expect(result).toContain("strikethrough");
    expect(result).toContain("</del>");
  });

  it("should preserve line breaks (GFM)", () => {
    const result = parseMarkdown("line 1\nline 2");
    expect(result).toContain("<br");
  });
});

describe("parseMarkdownWithCloze", () => {
  it("should preserve simple cloze deletions", () => {
    const result = parseMarkdownWithCloze("The answer is {{c1::answer}}");
    expect(result).toContain("{{c1::answer}}");
  });

  it("should preserve cloze with hints", () => {
    const result = parseMarkdownWithCloze("The {{c1::answer::hint}} is here");
    expect(result).toContain("{{c1::answer::hint}}");
  });

  it("should parse markdown around cloze deletions", () => {
    const result = parseMarkdownWithCloze("**Bold** with {{c1::cloze}}");
    expect(result).toContain("<strong>Bold</strong>");
    expect(result).toContain("{{c1::cloze}}");
  });

  it("should handle multiple cloze deletions", () => {
    const result = parseMarkdownWithCloze("{{c1::first}} and {{c2::second}}");
    expect(result).toContain("{{c1::first}}");
    expect(result).toContain("{{c2::second}}");
  });

  it("should handle cloze inside markdown formatting", () => {
    const result = parseMarkdownWithCloze("*italic {{c1::cloze}} text*");
    expect(result).toContain("<em>");
    expect(result).toContain("{{c1::cloze}}");
    expect(result).toContain("</em>");
  });

  it("should return empty string for empty input", () => {
    expect(parseMarkdownWithCloze("")).toBe("");
    expect(parseMarkdownWithCloze(null as unknown as string)).toBe("");
  });
});

describe("containsMarkdown", () => {
  it("should detect bold syntax", () => {
    expect(containsMarkdown("**bold**")).toBe(true);
    expect(containsMarkdown("__bold__")).toBe(true);
  });

  it("should detect italic syntax", () => {
    expect(containsMarkdown("*italic*")).toBe(true);
    expect(containsMarkdown("_italic_")).toBe(true);
  });

  it("should detect headers", () => {
    expect(containsMarkdown("# Heading")).toBe(true);
    expect(containsMarkdown("## Subheading")).toBe(true);
  });

  it("should detect code syntax", () => {
    expect(containsMarkdown("`code`")).toBe(true);
    expect(containsMarkdown("```\ncode\n```")).toBe(true);
  });

  it("should detect links", () => {
    expect(containsMarkdown("[text](url)")).toBe(true);
  });

  it("should detect images", () => {
    expect(containsMarkdown("![alt](url)")).toBe(true);
  });

  it("should detect lists", () => {
    expect(containsMarkdown("- item")).toBe(true);
    expect(containsMarkdown("* item")).toBe(true);
    expect(containsMarkdown("1. item")).toBe(true);
  });

  it("should detect blockquotes", () => {
    expect(containsMarkdown("> quote")).toBe(true);
  });

  it("should detect strikethrough", () => {
    expect(containsMarkdown("~~strike~~")).toBe(true);
  });

  it("should return false for plain text", () => {
    expect(containsMarkdown("plain text")).toBe(false);
    expect(containsMarkdown("just some words")).toBe(false);
  });

  it("should return false for empty input", () => {
    expect(containsMarkdown("")).toBe(false);
    expect(containsMarkdown(null as unknown as string)).toBe(false);
  });
});
