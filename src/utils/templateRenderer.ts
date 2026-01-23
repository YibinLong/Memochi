// Template rendering engine for Anki-compatible card templates
// Supports: {{FieldName}}, {{FrontSide}}, {{cloze:FieldName}}, {{#FieldName}}...{{/FieldName}}

import type { FieldDefinition } from "../types";
import { parseMarkdownWithCloze } from "./markdownParser";

/**
 * Context for rendering templates
 */
export interface RenderContext {
  /** Field definitions (name and order) */
  fields: FieldDefinition[];
  /** Field values in order matching fields */
  fieldValues: string[];
  /** For back template: the rendered front side */
  frontSide?: string;
  /** For cloze cards: which cloze number to reveal (1-based) */
  clozeOrdinal?: number;
  /** Whether to render markdown in field values */
  markdownEnabled?: boolean;
}

/**
 * Renders an Anki-compatible template with field substitution
 *
 * Supports:
 * - {{FieldName}} - Basic field substitution
 * - {{FrontSide}} - Insert rendered front template (for back templates)
 * - {{cloze:FieldName}} - Cloze deletion rendering
 * - {{#FieldName}}...{{/FieldName}} - Conditional sections (show if field non-empty)
 * - {{^FieldName}}...{{/FieldName}} - Inverted conditional (show if field empty)
 *
 * @param template The template string with placeholders
 * @param context The render context with field values
 * @returns The rendered template string
 */
export function renderTemplate(
  template: string,
  context: RenderContext
): string {
  let result = template;

  // Build field value map for easy lookup
  // If markdown is enabled, parse field values
  const fieldMap = new Map<string, string>();
  context.fields.forEach((field, index) => {
    let value = context.fieldValues[index] ?? "";
    // Apply markdown parsing to field values if enabled
    if (context.markdownEnabled && value) {
      value = parseMarkdownWithCloze(value);
    }
    fieldMap.set(field.name, value);
  });

  // 1. Process conditional sections first (they can contain other placeholders)
  result = processConditionals(result, fieldMap);

  // 2. Process cloze deletions
  result = processCloze(result, fieldMap, context.clozeOrdinal);

  // 3. Replace {{FrontSide}} placeholder
  if (context.frontSide !== undefined) {
    result = result.replace(/\{\{FrontSide\}\}/gi, context.frontSide);
  }

  // 4. Replace basic field placeholders {{FieldName}}
  result = processFieldSubstitution(result, fieldMap);

  return result;
}

/**
 * Process conditional sections: {{#FieldName}}...{{/FieldName}} and {{^FieldName}}...{{/FieldName}}
 */
function processConditionals(
  template: string,
  fieldMap: Map<string, string>
): string {
  let result = template;

  // Process positive conditionals: {{#FieldName}}content{{/FieldName}}
  // Shows content if field is non-empty
  const positiveRegex = /\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g;
  result = result.replace(positiveRegex, (_match, fieldName, content) => {
    const fieldValue = fieldMap.get(fieldName) ?? "";
    // Show content if field is non-empty (after trimming whitespace and HTML)
    const isEmpty = isFieldEmpty(fieldValue);
    return isEmpty ? "" : content;
  });

  // Process inverted conditionals: {{^FieldName}}content{{/FieldName}}
  // Shows content if field is empty
  const invertedRegex = /\{\{\^(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g;
  result = result.replace(invertedRegex, (_match, fieldName, content) => {
    const fieldValue = fieldMap.get(fieldName) ?? "";
    const isEmpty = isFieldEmpty(fieldValue);
    return isEmpty ? content : "";
  });

  return result;
}

/**
 * Check if a field value is considered "empty"
 * A field is empty if it's blank or contains only whitespace/HTML tags
 */
function isFieldEmpty(value: string): boolean {
  if (!value) return true;

  // Strip HTML tags and check if anything remains
  const stripped = value.replace(/<[^>]*>/g, "").trim();
  return stripped.length === 0;
}

/**
 * Process basic field substitution: {{FieldName}}
 */
function processFieldSubstitution(
  template: string,
  fieldMap: Map<string, string>
): string {
  // Match {{FieldName}} but not {{FrontSide}}, {{cloze:X}}, {{#X}}, {{/X}}, {{^X}}
  const fieldRegex = /\{\{(?!FrontSide|cloze:|#|\^|\/)(\w+)\}\}/gi;

  return template.replace(fieldRegex, (_match, fieldName) => {
    // Case-insensitive field lookup
    for (const [name, value] of fieldMap) {
      if (name.toLowerCase() === fieldName.toLowerCase()) {
        return value;
      }
    }
    // Field not found - return empty string
    return "";
  });
}

/**
 * Process cloze deletions: {{cloze:FieldName}}
 *
 * Cloze format in field values: {{c1::answer}} or {{c1::answer::hint}}
 * - On question side: shows [...] or [hint]
 * - On answer side: shows the answer with styling
 *
 * @param template Template string
 * @param fieldMap Field name to value map
 * @param clozeOrdinal Which cloze to reveal (1-based), undefined = show all as hidden
 */
function processCloze(
  template: string,
  fieldMap: Map<string, string>,
  clozeOrdinal?: number
): string {
  // Match {{cloze:FieldName}}
  const clozeFieldRegex = /\{\{cloze:(\w+)\}\}/gi;

  return template.replace(clozeFieldRegex, (_match, fieldName) => {
    // Find the field value (case-insensitive)
    let fieldValue = "";
    for (const [name, value] of fieldMap) {
      if (name.toLowerCase() === fieldName.toLowerCase()) {
        fieldValue = value;
        break;
      }
    }

    if (!fieldValue) return "";

    // Process cloze deletions in the field value
    return renderClozeField(fieldValue, clozeOrdinal);
  });
}

/**
 * Render a field value containing cloze deletions
 *
 * @param fieldValue The field value with cloze syntax like {{c1::answer::hint}}
 * @param activeOrdinal Which cloze number is being tested (1-based)
 * @returns Rendered HTML with cloze styling
 */
export function renderClozeField(
  fieldValue: string,
  activeOrdinal?: number
): string {
  // Match cloze patterns: {{c1::answer}} or {{c1::answer::hint}}
  const clozeRegex = /\{\{c(\d+)::([^}:]+)(?:::([^}]+))?\}\}/g;

  return fieldValue.replace(
    clozeRegex,
    (_match, ordinal, answer, hint = "") => {
      const clozeNum = parseInt(ordinal, 10);

      if (activeOrdinal === undefined) {
        // No active ordinal = question side, hide all clozes
        return renderClozeHidden(hint, clozeNum);
      } else if (clozeNum === activeOrdinal) {
        // This is the active cloze - show the answer
        return renderClozeRevealed(answer, clozeNum);
      } else {
        // Not the active cloze - show it revealed (context)
        return renderClozeContext(answer, clozeNum);
      }
    }
  );
}

/**
 * Render a hidden cloze (question side)
 */
function renderClozeHidden(hint: string, ordinal: number): string {
  const displayText = hint || "...";
  return `<span class="cloze cloze-hidden" data-cloze="${ordinal}">[${displayText}]</span>`;
}

/**
 * Render a revealed cloze (answer side - the active cloze)
 */
function renderClozeRevealed(answer: string, ordinal: number): string {
  return `<span class="cloze cloze-revealed" data-cloze="${ordinal}">${answer}</span>`;
}

/**
 * Render a context cloze (answer side - not the active cloze, shown for context)
 */
function renderClozeContext(answer: string, ordinal: number): string {
  return `<span class="cloze cloze-context" data-cloze="${ordinal}">${answer}</span>`;
}

/**
 * Extract all cloze ordinals from a field value
 * Useful for determining how many cards to generate from a cloze note
 *
 * @param fieldValue The field value to scan
 * @returns Array of unique cloze ordinals (1, 2, 3, etc.)
 */
export function extractClozeOrdinals(fieldValue: string): number[] {
  const clozeRegex = /\{\{c(\d+)::/g;
  const ordinals = new Set<number>();

  let match;
  while ((match = clozeRegex.exec(fieldValue)) !== null) {
    const ordinal = match[1];
    if (ordinal) {
      ordinals.add(parseInt(ordinal, 10));
    }
  }

  return Array.from(ordinals).sort((a, b) => a - b);
}

/**
 * Validate a template string for syntax errors
 *
 * @param template The template to validate
 * @returns Array of error messages (empty if valid)
 */
export function validateTemplate(template: string): string[] {
  const errors: string[] = [];

  // Check for unclosed conditionals
  const openConditionals = template.match(/\{\{[#^](\w+)\}\}/g) || [];
  const closeConditionals = template.match(/\{\{\/(\w+)\}\}/g) || [];

  // Build maps of opened and closed fields
  const opened = new Map<string, number>();
  const closed = new Map<string, number>();

  for (const match of openConditionals) {
    const fieldName = match.match(/\{\{[#^](\w+)\}\}/)?.[1] ?? "";
    opened.set(fieldName, (opened.get(fieldName) || 0) + 1);
  }

  for (const match of closeConditionals) {
    const fieldName = match.match(/\{\{\/(\w+)\}\}/)?.[1] ?? "";
    closed.set(fieldName, (closed.get(fieldName) || 0) + 1);
  }

  // Check for mismatched conditionals
  for (const [field, count] of opened) {
    const closedCount = closed.get(field) || 0;
    if (count > closedCount) {
      errors.push(`Unclosed conditional for field "${field}"`);
    }
  }

  for (const [field, count] of closed) {
    const openedCount = opened.get(field) || 0;
    if (count > openedCount) {
      errors.push(`Extra closing tag for field "${field}"`);
    }
  }

  // Check for malformed placeholders
  const malformed = template.match(/\{\{[^}]*$/gm);
  if (malformed) {
    errors.push("Unclosed placeholder found");
  }

  return errors;
}

/**
 * Render a complete card (front and back)
 *
 * @param qfmt Question format template (front)
 * @param afmt Answer format template (back)
 * @param fields Field definitions
 * @param fieldValues Field values
 * @param clozeOrdinal For cloze cards, which ordinal is active
 * @param markdownEnabled Whether to render markdown in field values
 * @returns Object with front and back rendered HTML
 */
export function renderCard(
  qfmt: string,
  afmt: string,
  fields: FieldDefinition[],
  fieldValues: string[],
  clozeOrdinal?: number,
  markdownEnabled?: boolean
): { front: string; back: string } {
  // Render front side
  const front = renderTemplate(qfmt, {
    fields,
    fieldValues,
    clozeOrdinal: undefined, // Question side hides all clozes
    markdownEnabled,
  });

  // Render back side with front side available for {{FrontSide}}
  const back = renderTemplate(afmt, {
    fields,
    fieldValues,
    frontSide: front,
    clozeOrdinal, // Answer side reveals the active cloze
    markdownEnabled,
  });

  return { front, back };
}

/**
 * Apply CSS styling to rendered card content
 * Wraps content in a container with the note type CSS
 *
 * @param content The rendered HTML content
 * @param css The note type CSS
 * @param isDarkMode Whether dark mode is enabled
 * @param markdownEnabled Whether markdown styles should be included
 * @returns Styled HTML with CSS applied
 */
export function applyCardStyling(
  content: string,
  css: string,
  isDarkMode: boolean = false,
  markdownEnabled: boolean = false
): string {
  const modeClass = isDarkMode ? "nightMode" : "";
  const markdownClass = markdownEnabled ? "markdown-content" : "";

  // Include markdown styles if markdown is enabled
  const markdownStyles = markdownEnabled ? MARKDOWN_CSS : "";

  return `
    <style>${css}${markdownStyles}</style>
    <div class="card ${modeClass} ${markdownClass}">
      ${content}
    </div>
  `;
}

/**
 * Check if markdown is enabled based on CSS content
 * Markdown is enabled if the CSS contains the marker comment
 *
 * @param css The note type CSS string
 * @returns True if markdown is enabled
 */
export function isMarkdownEnabled(css: string): boolean {
  return css.includes("/* markdown-enabled */");
}

/**
 * CSS styles for markdown content rendering
 */
const MARKDOWN_CSS = `
/* Markdown rendering styles */
.markdown-content h1,
.markdown-content h2,
.markdown-content h3,
.markdown-content h4,
.markdown-content h5,
.markdown-content h6 {
  margin-top: 0.5em;
  margin-bottom: 0.25em;
  font-weight: 600;
  line-height: 1.25;
}

.markdown-content h1 { font-size: 1.75em; }
.markdown-content h2 { font-size: 1.5em; }
.markdown-content h3 { font-size: 1.25em; }
.markdown-content h4 { font-size: 1.1em; }
.markdown-content h5 { font-size: 1em; }
.markdown-content h6 { font-size: 0.9em; }

.markdown-content p {
  margin-top: 0;
  margin-bottom: 0.75em;
}

.markdown-content p:last-child {
  margin-bottom: 0;
}

.markdown-content ul,
.markdown-content ol {
  padding-left: 1.5em;
  margin-bottom: 0.75em;
  text-align: left;
}

.markdown-content li {
  margin-bottom: 0.25em;
}

.markdown-content blockquote {
  padding: 0.5em 1em;
  margin: 0.75em 0;
  border-left: 4px solid #6366f1;
  background: rgba(99, 102, 241, 0.1);
}

.markdown-content code {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 0.9em;
  padding: 0.15em 0.35em;
  background: rgba(0, 0, 0, 0.06);
  border-radius: 3px;
}

.markdown-content pre {
  padding: 0.75em;
  overflow-x: auto;
  background: rgba(0, 0, 0, 0.06);
  border-radius: 6px;
  margin-bottom: 0.75em;
  text-align: left;
}

.markdown-content pre code {
  padding: 0;
  background: transparent;
}

.markdown-content table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 0.75em;
}

.markdown-content th,
.markdown-content td {
  padding: 0.5em;
  border: 1px solid rgba(0, 0, 0, 0.1);
  text-align: left;
}

.markdown-content th {
  background: rgba(0, 0, 0, 0.04);
  font-weight: 600;
}

.markdown-content hr {
  border: none;
  border-top: 1px solid rgba(0, 0, 0, 0.1);
  margin: 1em 0;
}

.markdown-content a {
  color: #6366f1;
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

/* Dark mode adjustments for markdown */
.nightMode .markdown-content blockquote {
  background: rgba(129, 140, 248, 0.15);
  border-left-color: #818cf8;
}

.nightMode .markdown-content code,
.nightMode .markdown-content pre {
  background: rgba(255, 255, 255, 0.1);
}

.nightMode .markdown-content th {
  background: rgba(255, 255, 255, 0.08);
}

.nightMode .markdown-content th,
.nightMode .markdown-content td {
  border-color: rgba(255, 255, 255, 0.15);
}

.nightMode .markdown-content hr {
  border-top-color: rgba(255, 255, 255, 0.15);
}

.nightMode .markdown-content a {
  color: #818cf8;
}
`;
