// Rich text toolbar component for card editor

import type { RefObject, ReactNode } from "react";

interface RichTextToolbarProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onTextChange: (newValue: string) => void;
  currentValue: string;
  onImageInsert?: () => void;
}

interface ToolbarButton {
  id: string;
  icon: ReactNode;
  title: string;
  shortcut?: string;
  action: () => void;
}

export function RichTextToolbar({
  textareaRef,
  onTextChange,
  currentValue,
  onImageInsert,
}: RichTextToolbarProps) {
  // Get current selection in textarea
  const getSelection = (): { start: number; end: number; text: string } => {
    const textarea = textareaRef.current;
    if (!textarea) return { start: 0, end: 0, text: "" };
    return {
      start: textarea.selectionStart,
      end: textarea.selectionEnd,
      text: currentValue.substring(textarea.selectionStart, textarea.selectionEnd),
    };
  };

  // Wrap selected text with tags
  const wrapSelection = (before: string, after: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const { start, end, text } = getSelection();
    const newValue =
      currentValue.substring(0, start) +
      before +
      text +
      after +
      currentValue.substring(end);

    onTextChange(newValue);

    // Restore cursor position after the wrapped text
    setTimeout(() => {
      textarea.focus();
      const newCursorPos = start + before.length + text.length + after.length;
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  // Insert cloze deletion
  const insertCloze = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const { start, end, text } = getSelection();

    // Find the highest existing cloze number in the current value
    const clozeMatches = currentValue.match(/\{\{c(\d+)::/g);
    let nextClozeNum = 1;
    if (clozeMatches) {
      const numbers = clozeMatches.map((m) => parseInt(m.match(/\d+/)?.[0] || "0"));
      nextClozeNum = Math.max(...numbers) + 1;
    }

    const clozeText = text || "...";
    const newValue =
      currentValue.substring(0, start) +
      `{{c${nextClozeNum}::${clozeText}}}` +
      currentValue.substring(end);

    onTextChange(newValue);

    // Position cursor appropriately
    setTimeout(() => {
      textarea.focus();
      if (text) {
        // If text was selected, position after the cloze
        const newPos = start + `{{c${nextClozeNum}::${clozeText}}}`.length;
        textarea.setSelectionRange(newPos, newPos);
      } else {
        // If no text, select the placeholder
        const placeholderStart = start + `{{c${nextClozeNum}::`.length;
        const placeholderEnd = placeholderStart + 3;
        textarea.setSelectionRange(placeholderStart, placeholderEnd);
      }
    }, 0);
  };

  const buttons: ToolbarButton[] = [
    {
      id: "bold",
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M4 2h5a3 3 0 0 1 2.12 5.12A3.5 3.5 0 0 1 9.5 14H4V2zm2 5h2.5a1 1 0 1 0 0-2H6v2zm0 2v3h3a1.5 1.5 0 1 0 0-3H6z" />
        </svg>
      ),
      title: "Bold",
      shortcut: "Cmd+B",
      action: () => wrapSelection("<b>", "</b>"),
    },
    {
      id: "italic",
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M6 2h6v2h-2.2l-2.6 8H9v2H3v-2h2.2l2.6-8H6V2z" />
        </svg>
      ),
      title: "Italic",
      shortcut: "Cmd+I",
      action: () => wrapSelection("<i>", "</i>"),
    },
    {
      id: "underline",
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M4 2v6a4 4 0 0 0 8 0V2h2v6a6 6 0 0 1-12 0V2h2zM2 15h12v1H2v-1z" />
        </svg>
      ),
      title: "Underline",
      shortcut: "Cmd+U",
      action: () => wrapSelection("<u>", "</u>"),
    },
    {
      id: "cloze",
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M2 4h12v2H2V4zm0 3h8v2H2V7zm0 3h10v2H2v-2zm11-1a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" />
        </svg>
      ),
      title: "Cloze Deletion",
      shortcut: "Cmd+Shift+C",
      action: insertCloze,
    },
    ...(onImageInsert
      ? [
          {
            id: "image",
            icon: (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M14 2H2a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1zm-1 10H3l2.5-6L8 10l2-3 3 5zM5.5 7a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
              </svg>
            ),
            title: "Insert Image",
            action: onImageInsert,
          },
        ]
      : []),
  ];

  return (
    <div className="flex gap-1 p-1 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-primary)]">
      {buttons.map((button) => (
        <button
          key={button.id}
          type="button"
          onClick={button.action}
          title={button.shortcut ? `${button.title} (${button.shortcut})` : button.title}
          className="p-2 rounded-md text-[var(--text-secondary)]
                     hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]
                     transition-colors duration-fast"
        >
          {button.icon}
        </button>
      ))}
    </div>
  );
}

/**
 * Handle keyboard shortcuts for rich text formatting
 * Call this from the textarea's onKeyDown handler
 */
export function handleRichTextShortcut(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  value: string,
  onChange: (newValue: string) => void
): boolean {
  const textarea = e.currentTarget;
  const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
  const modKey = isMac ? e.metaKey : e.ctrlKey;

  if (!modKey) return false;

  const selection = {
    start: textarea.selectionStart,
    end: textarea.selectionEnd,
    text: value.substring(textarea.selectionStart, textarea.selectionEnd),
  };

  const wrapSelection = (before: string, after: string) => {
    const newValue =
      value.substring(0, selection.start) +
      before +
      selection.text +
      after +
      value.substring(selection.end);

    onChange(newValue);

    setTimeout(() => {
      const newCursorPos = selection.start + before.length + selection.text.length + after.length;
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  // Bold: Cmd+B
  if (e.key === "b" && !e.shiftKey) {
    e.preventDefault();
    wrapSelection("<b>", "</b>");
    return true;
  }

  // Italic: Cmd+I
  if (e.key === "i" && !e.shiftKey) {
    e.preventDefault();
    wrapSelection("<i>", "</i>");
    return true;
  }

  // Underline: Cmd+U
  if (e.key === "u" && !e.shiftKey) {
    e.preventDefault();
    wrapSelection("<u>", "</u>");
    return true;
  }

  // Cloze: Cmd+Shift+C
  if (e.key === "c" && e.shiftKey) {
    e.preventDefault();

    // Find the highest existing cloze number
    const clozeMatches = value.match(/\{\{c(\d+)::/g);
    let nextClozeNum = 1;
    if (clozeMatches) {
      const numbers = clozeMatches.map((m) => parseInt(m.match(/\d+/)?.[0] || "0"));
      nextClozeNum = Math.max(...numbers) + 1;
    }

    const clozeText = selection.text || "...";
    const newValue =
      value.substring(0, selection.start) +
      `{{c${nextClozeNum}::${clozeText}}}` +
      value.substring(selection.end);

    onChange(newValue);

    setTimeout(() => {
      if (selection.text) {
        const newPos = selection.start + `{{c${nextClozeNum}::${clozeText}}}`.length;
        textarea.setSelectionRange(newPos, newPos);
      } else {
        const placeholderStart = selection.start + `{{c${nextClozeNum}::`.length;
        const placeholderEnd = placeholderStart + 3;
        textarea.setSelectionRange(placeholderStart, placeholderEnd);
      }
    }, 0);
    return true;
  }

  return false;
}
