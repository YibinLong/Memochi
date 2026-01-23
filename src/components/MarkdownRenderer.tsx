// Markdown Renderer component for displaying markdown content

import { useMemo } from "react";
import { parseMarkdown, parseMarkdownWithCloze } from "../utils/markdownParser";

interface MarkdownRendererProps {
  /** The markdown content to render */
  content: string;
  /** Whether to preserve cloze syntax during parsing */
  preserveCloze?: boolean;
  /** Additional className for the container */
  className?: string;
  /** Whether to render as inline (no block elements) */
  inline?: boolean;
}

/**
 * Renders markdown content as HTML
 */
export function MarkdownRenderer({
  content,
  preserveCloze = false,
  className = "",
  inline = false,
}: MarkdownRendererProps) {
  const html = useMemo(() => {
    if (!content) return "";

    if (preserveCloze) {
      return parseMarkdownWithCloze(content);
    }

    return parseMarkdown(content);
  }, [content, preserveCloze]);

  if (inline) {
    return (
      <span
        className={`markdown-content ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <div
      className={`markdown-content ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

interface MarkdownPreviewProps {
  /** The markdown content to preview */
  content: string;
  /** Additional className for the container */
  className?: string;
}

/**
 * Preview component showing raw markdown and rendered output side-by-side
 */
export function MarkdownPreview({ content, className = "" }: MarkdownPreviewProps) {
  return (
    <div className={`grid grid-cols-2 gap-4 ${className}`}>
      <div>
        <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
          Markdown
        </div>
        <pre className="p-3 bg-gray-50 rounded-lg text-sm font-mono whitespace-pre-wrap overflow-auto max-h-64">
          {content}
        </pre>
      </div>
      <div>
        <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
          Preview
        </div>
        <div className="p-3 bg-white border border-gray-200 rounded-lg overflow-auto max-h-64">
          <MarkdownRenderer content={content} />
        </div>
      </div>
    </div>
  );
}
