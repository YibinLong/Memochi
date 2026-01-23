// Markdown parser utility using marked
// Converts markdown content to HTML for card rendering

import { marked } from "marked";

// Configure marked with sensible defaults
marked.use({
  gfm: true, // GitHub Flavored Markdown
  breaks: true, // Convert single line breaks to <br>
});

/**
 * Parse markdown content to HTML
 *
 * @param content The markdown content to parse
 * @returns The parsed HTML string
 */
export function parseMarkdown(content: string): string {
  if (!content || typeof content !== "string") {
    return "";
  }

  try {
    // Use parseInline for field content to avoid wrapping in <p> tags
    // when the content is simple (single line, no block elements)
    const hasBlockElements = /^(#{1,6}\s|```|>|\*\s|-\s|\d+\.\s|\|)/m.test(content);
    const hasMultipleLines = content.includes("\n");

    if (hasBlockElements || hasMultipleLines) {
      // Full parse for content with block elements or multiple lines
      return marked.parse(content) as string;
    } else {
      // Inline parse for simple content
      return marked.parseInline(content) as string;
    }
  } catch (error) {
    console.error("Markdown parsing error:", error);
    // Return original content if parsing fails
    return content;
  }
}

/**
 * Parse markdown content, preserving cloze syntax
 * Cloze deletions like {{c1::answer}} should not be parsed as markdown
 *
 * @param content The markdown content with potential cloze syntax
 * @returns The parsed HTML with cloze syntax preserved
 */
export function parseMarkdownWithCloze(content: string): string {
  if (!content || typeof content !== "string") {
    return "";
  }

  // Temporarily replace cloze deletions with unique placeholders
  // Using a format that won't be affected by markdown parsing
  const clozePattern = /\{\{c(\d+)::([^}]+)\}\}/g;
  const clozePlaceholders: Map<string, string> = new Map();
  let placeholderIndex = 0;

  const contentWithPlaceholders = content.replace(clozePattern, (match) => {
    // Use HTML comment-style placeholder to prevent markdown interference
    const placeholder = `<!--CLOZE${placeholderIndex}-->`;
    clozePlaceholders.set(placeholder, match);
    placeholderIndex++;
    return placeholder;
  });

  // Parse markdown
  let parsedContent = parseMarkdown(contentWithPlaceholders);

  // Restore cloze deletions
  for (const [placeholder, original] of clozePlaceholders) {
    parsedContent = parsedContent.replace(placeholder, original);
  }

  return parsedContent;
}

/**
 * Check if content appears to contain markdown syntax
 * Useful for auto-detecting if markdown should be applied
 *
 * @param content The content to check
 * @returns True if markdown syntax is detected
 */
export function containsMarkdown(content: string): boolean {
  if (!content || typeof content !== "string") {
    return false;
  }

  // Common markdown patterns
  const markdownPatterns = [
    /\*\*[^*]+\*\*/, // Bold **text**
    /\*[^*]+\*/, // Italic *text*
    /__[^_]+__/, // Bold __text__
    /_[^_]+_/, // Italic _text_
    /~~[^~]+~~/, // Strikethrough ~~text~~
    /`[^`]+`/, // Inline code `code`
    /```[\s\S]*?```/, // Code block
    /^#{1,6}\s/m, // Headers
    /^\s*[-*+]\s/m, // Unordered lists
    /^\s*\d+\.\s/m, // Ordered lists
    /^\s*>/m, // Blockquotes
    /\[.+?\]\(.+?\)/, // Links [text](url)
    /!\[.+?\]\(.+?\)/, // Images ![alt](url)
    /^\s*\|.*\|/m, // Tables
  ];

  return markdownPatterns.some((pattern) => pattern.test(content));
}

/**
 * CSS styles for rendered markdown content
 * These styles ensure proper rendering within card templates
 */
export const markdownStyles = `
/* Markdown rendering styles */
.markdown-content h1,
.markdown-content h2,
.markdown-content h3,
.markdown-content h4,
.markdown-content h5,
.markdown-content h6 {
  margin-top: 1em;
  margin-bottom: 0.5em;
  font-weight: 600;
  line-height: 1.25;
}

.markdown-content h1 { font-size: 2em; }
.markdown-content h2 { font-size: 1.5em; }
.markdown-content h3 { font-size: 1.25em; }
.markdown-content h4 { font-size: 1em; }
.markdown-content h5 { font-size: 0.875em; }
.markdown-content h6 { font-size: 0.85em; }

.markdown-content p {
  margin-top: 0;
  margin-bottom: 1em;
}

.markdown-content ul,
.markdown-content ol {
  padding-left: 2em;
  margin-bottom: 1em;
}

.markdown-content li {
  margin-bottom: 0.25em;
}

.markdown-content blockquote {
  padding: 0.5em 1em;
  margin: 1em 0;
  border-left: 4px solid var(--brand-primary, #6366f1);
  background: var(--bg-secondary, #f3f4f6);
  color: var(--text-secondary, #4b5563);
}

.markdown-content code {
  font-family: var(--font-mono, 'IBM Plex Mono', monospace);
  font-size: 0.9em;
  padding: 0.2em 0.4em;
  background: var(--bg-secondary, #f3f4f6);
  border-radius: 3px;
}

.markdown-content pre {
  padding: 1em;
  overflow-x: auto;
  background: var(--bg-secondary, #f3f4f6);
  border-radius: 6px;
  margin-bottom: 1em;
}

.markdown-content pre code {
  padding: 0;
  background: transparent;
}

.markdown-content table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 1em;
}

.markdown-content th,
.markdown-content td {
  padding: 0.5em;
  border: 1px solid var(--border-primary, #e5e7eb);
  text-align: left;
}

.markdown-content th {
  background: var(--bg-secondary, #f3f4f6);
  font-weight: 600;
}

.markdown-content hr {
  border: none;
  border-top: 1px solid var(--border-primary, #e5e7eb);
  margin: 1.5em 0;
}

.markdown-content a {
  color: var(--brand-primary, #6366f1);
  text-decoration: underline;
}

.markdown-content a:hover {
  text-decoration: none;
}

.markdown-content img {
  max-width: 100%;
  height: auto;
}

.markdown-content strong {
  font-weight: 600;
}

.markdown-content em {
  font-style: italic;
}

/* Dark mode adjustments */
.nightMode .markdown-content blockquote {
  background: var(--bg-secondary, #374151);
  border-left-color: var(--brand-primary, #818cf8);
}

.nightMode .markdown-content code,
.nightMode .markdown-content pre {
  background: var(--bg-secondary, #374151);
}

.nightMode .markdown-content th {
  background: var(--bg-secondary, #374151);
}
`;
