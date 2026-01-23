// Card Renderer component for displaying rendered card content

import { useMemo } from "react";
import { renderCard, applyCardStyling } from "../utils/templateRenderer";
import type { FieldDefinition } from "../types";

interface CardRendererProps {
  /** Question format template */
  qfmt: string;
  /** Answer format template */
  afmt: string;
  /** Field definitions */
  fields: FieldDefinition[];
  /** Field values (in order matching fields) */
  fieldValues: string[];
  /** Note type CSS */
  css: string;
  /** Which side to show */
  side: "front" | "back";
  /** For cloze cards: which ordinal is being tested */
  clozeOrdinal?: number;
  /** Whether dark mode is enabled */
  isDarkMode?: boolean;
  /** Additional className for the container */
  className?: string;
}

/**
 * Renders a flashcard using the template system
 */
export function CardRenderer({
  qfmt,
  afmt,
  fields,
  fieldValues,
  css,
  side,
  clozeOrdinal,
  isDarkMode = false,
  className = "",
}: CardRendererProps) {
  // Render the card content
  const { front, back } = useMemo(() => {
    return renderCard(qfmt, afmt, fields, fieldValues, clozeOrdinal);
  }, [qfmt, afmt, fields, fieldValues, clozeOrdinal]);

  // Get the content for the current side
  const content = side === "front" ? front : back;

  // Apply styling
  const styledContent = useMemo(() => {
    return applyCardStyling(content, css, isDarkMode);
  }, [content, css, isDarkMode]);

  return (
    <div
      className={`card-renderer ${className}`}
      dangerouslySetInnerHTML={{ __html: styledContent }}
    />
  );
}

interface CardPreviewProps {
  /** Question format template */
  qfmt: string;
  /** Answer format template */
  afmt: string;
  /** Field definitions */
  fields: FieldDefinition[];
  /** Field values (in order matching fields) */
  fieldValues: string[];
  /** Note type CSS */
  css: string;
  /** For cloze cards: which ordinal is being tested */
  clozeOrdinal?: number;
  /** Whether dark mode is enabled */
  isDarkMode?: boolean;
  /** Additional className for the container */
  className?: string;
}

/**
 * Shows both front and back of a card for preview purposes
 */
export function CardPreview({
  qfmt,
  afmt,
  fields,
  fieldValues,
  css,
  clozeOrdinal,
  isDarkMode = false,
  className = "",
}: CardPreviewProps) {
  return (
    <div className={`space-y-4 ${className}`}>
      <div>
        <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
          Front
        </div>
        <div className="border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm">
          <CardRenderer
            qfmt={qfmt}
            afmt={afmt}
            fields={fields}
            fieldValues={fieldValues}
            css={css}
            side="front"
            clozeOrdinal={clozeOrdinal}
            isDarkMode={isDarkMode}
          />
        </div>
      </div>

      <div>
        <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
          Back
        </div>
        <div className="border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm">
          <CardRenderer
            qfmt={qfmt}
            afmt={afmt}
            fields={fields}
            fieldValues={fieldValues}
            css={css}
            side="back"
            clozeOrdinal={clozeOrdinal}
            isDarkMode={isDarkMode}
          />
        </div>
      </div>
    </div>
  );
}
