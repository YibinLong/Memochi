// Auto-expanding textarea field input component

import { useRef, useEffect, useCallback, type ChangeEvent, type KeyboardEvent } from "react";

interface FieldInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export function FieldInput({
  label,
  value,
  onChange,
  placeholder,
  autoFocus = false,
  onKeyDown,
  inputRef,
}: FieldInputProps) {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = inputRef || internalRef;

  // Auto-expand textarea based on content
  const adjustHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      // Reset height to auto to get the correct scrollHeight
      textarea.style.height = "auto";
      // Set height to scrollHeight, with a minimum of 60px
      const newHeight = Math.max(60, textarea.scrollHeight);
      textarea.style.height = `${newHeight}px`;
    }
  }, [textareaRef]);

  // Adjust height when value changes
  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  // Initial height adjustment on mount
  useEffect(() => {
    adjustHeight();
  }, [adjustHeight]);

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value);
  };

  return (
    <div className="field-input">
      <label className="block text-caption text-[var(--text-secondary)] mb-1.5 font-medium">
        {label}
      </label>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full px-3 py-2.5 border border-[var(--border-primary)] rounded-lg
                   bg-[var(--bg-primary)] text-[var(--text-primary)] text-body
                   resize-none overflow-hidden
                   transition-colors duration-fast
                   hover:border-[var(--border-secondary)]
                   focus:outline-none focus:border-[var(--border-focus)]
                   focus:ring-2 focus:ring-[var(--brand-primary)] focus:ring-opacity-20
                   placeholder:text-[var(--text-tertiary)]"
        style={{ minHeight: "60px" }}
      />
    </div>
  );
}
