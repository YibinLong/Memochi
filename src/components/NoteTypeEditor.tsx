// Note Type Editor component for creating and editing note types with templates

import { useState, useEffect, useCallback } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import type {
  NoteType,
  FieldDefinition,
  CardTemplate,
  CreateNoteTypeRequest,
  UpdateNoteTypeRequest,
} from "../types";
import { DEFAULT_CSS } from "../stores/noteTypeStore";
import { isMarkdownEnabled } from "../utils/templateRenderer";

interface NoteTypeEditorProps {
  isOpen: boolean;
  onClose: () => void;
  noteType?: NoteType | null; // null = creating new
  onSave: (request: CreateNoteTypeRequest | UpdateNoteTypeRequest) => Promise<boolean>;
}

export function NoteTypeEditor({
  isOpen,
  onClose,
  noteType,
  onSave,
}: NoteTypeEditorProps) {
  const isEditing = noteType !== null && noteType !== undefined;

  // Form state
  const [name, setName] = useState("");
  const [fields, setFields] = useState<FieldDefinition[]>([]);
  const [templates, setTemplates] = useState<CardTemplate[]>([]);
  const [css, setCss] = useState(DEFAULT_CSS);
  const [markdownEnabled, setMarkdownEnabled] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"fields" | "templates" | "css" | "markdown">("fields");
  const [selectedTemplateIndex, setSelectedTemplateIndex] = useState(0);

  // Initialize form when noteType changes
  useEffect(() => {
    if (noteType) {
      setName(noteType.name);
      setFields([...noteType.fields]);
      setTemplates([...noteType.templates]);
      setCss(noteType.css);
      setMarkdownEnabled(isMarkdownEnabled(noteType.css));
    } else {
      // Default for new note type
      setName("");
      setFields([
        { name: "Front", ord: 0 },
        { name: "Back", ord: 1 },
      ]);
      setTemplates([
        {
          name: "Card 1",
          qfmt: "{{Front}}",
          afmt: "{{FrontSide}}<hr id=answer>{{Back}}",
          ord: 0,
        },
      ]);
      setCss(DEFAULT_CSS);
      setMarkdownEnabled(false);
    }
    setActiveTab("fields");
    setSelectedTemplateIndex(0);
  }, [noteType, isOpen]);

  // Field management
  const addField = useCallback(() => {
    const newOrd = fields.length;
    setFields([...fields, { name: `Field ${newOrd + 1}`, ord: newOrd }]);
  }, [fields]);

  const updateField = useCallback((index: number, newName: string) => {
    setFields((prev) =>
      prev.map((f, i) => (i === index ? { ...f, name: newName } : f))
    );
  }, []);

  const removeField = useCallback((index: number) => {
    if (fields.length <= 1) return; // Must have at least one field
    setFields((prev) =>
      prev.filter((_, i) => i !== index).map((f, i) => ({ ...f, ord: i }))
    );
  }, [fields]);

  const moveField = useCallback((index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === fields.length - 1) return;

    const newIndex = direction === "up" ? index - 1 : index + 1;
    const newFields = [...fields];
    const currentField = newFields[index];
    const swapField = newFields[newIndex];
    if (currentField && swapField) {
      [newFields[index], newFields[newIndex]] = [swapField, currentField];
    }
    // Update ord values
    newFields.forEach((f, i) => (f.ord = i));
    setFields(newFields);
  }, [fields]);

  // Template management
  const addTemplate = useCallback(() => {
    const newOrd = templates.length;
    setTemplates([
      ...templates,
      {
        name: `Card ${newOrd + 1}`,
        qfmt: "{{Front}}",
        afmt: "{{FrontSide}}<hr id=answer>{{Back}}",
        ord: newOrd,
      },
    ]);
    setSelectedTemplateIndex(newOrd);
  }, [templates]);

  const updateTemplate = useCallback(
    (index: number, updates: Partial<CardTemplate>) => {
      setTemplates((prev) =>
        prev.map((t, i) => (i === index ? { ...t, ...updates } : t))
      );
    },
    []
  );

  const removeTemplate = useCallback((index: number) => {
    if (templates.length <= 1) return; // Must have at least one template
    setTemplates((prev) =>
      prev.filter((_, i) => i !== index).map((t, i) => ({ ...t, ord: i }))
    );
    if (selectedTemplateIndex >= templates.length - 1) {
      setSelectedTemplateIndex(Math.max(0, templates.length - 2));
    }
  }, [templates, selectedTemplateIndex]);

  // Markdown toggle handler - adds/removes marker comment from CSS
  const handleMarkdownToggle = useCallback((enabled: boolean) => {
    setMarkdownEnabled(enabled);
    setCss((prevCss) => {
      const marker = "/* markdown-enabled */";
      const hasMarker = prevCss.includes(marker);

      if (enabled && !hasMarker) {
        // Add marker at the beginning of CSS
        return `${marker}\n${prevCss}`;
      } else if (!enabled && hasMarker) {
        // Remove marker from CSS
        return prevCss.replace(`${marker}\n`, "").replace(marker, "");
      }
      return prevCss;
    });
  }, []);

  // Save handler
  const handleSave = async () => {
    if (!name.trim()) return;
    if (fields.length === 0) return;
    if (templates.length === 0) return;

    setIsSaving(true);
    try {
      if (isEditing && noteType) {
        const request: UpdateNoteTypeRequest = {
          id: noteType.id,
          name: name.trim(),
          fields,
          templates,
          css,
        };
        const success = await onSave(request);
        if (success) onClose();
      } else {
        const request: CreateNoteTypeRequest = {
          name: name.trim(),
          fields,
          templates,
          css,
        };
        const success = await onSave(request);
        if (success) onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const selectedTemplate = templates[selectedTemplateIndex];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEditing ? "Edit Note Type" : "New Note Type"}>
      <div className="space-y-6">
        {/* Name field */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Note type name"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            {(["fields", "templates", "css", "markdown"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab
                    ? "border-indigo-500 text-indigo-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab content */}
        <div className="min-h-[300px]">
          {/* Fields tab */}
          {activeTab === "fields" && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">
                Fields define the data stored in each note. Use{" "}
                <code className="bg-gray-100 px-1 rounded">{"{{FieldName}}"}</code>{" "}
                in templates to display field values.
              </p>

              <div className="space-y-2">
                {fields.map((field, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg"
                  >
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={() => moveField(index, "up")}
                        disabled={index === 0}
                        className="text-gray-400 hover:text-gray-600 disabled:opacity-30"
                      >
                        ▲
                      </button>
                      <button
                        onClick={() => moveField(index, "down")}
                        disabled={index === fields.length - 1}
                        className="text-gray-400 hover:text-gray-600 disabled:opacity-30"
                      >
                        ▼
                      </button>
                    </div>
                    <input
                      type="text"
                      value={field.name}
                      onChange={(e) => updateField(index, e.target.value)}
                      className="flex-1 px-3 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      onClick={() => removeField(index)}
                      disabled={fields.length <= 1}
                      className="text-red-500 hover:text-red-700 disabled:opacity-30 px-2"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <Button variant="secondary" onClick={addField}>
                + Add Field
              </Button>
            </div>
          )}

          {/* Templates tab */}
          {activeTab === "templates" && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">
                Templates define how cards are displayed. Each template creates
                a separate card for each note.
              </p>

              {/* Template selector */}
              <div className="flex items-center gap-2 flex-wrap">
                {templates.map((template, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedTemplateIndex(index)}
                    className={`px-3 py-1 rounded-full text-sm ${
                      selectedTemplateIndex === index
                        ? "bg-indigo-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {template.name}
                  </button>
                ))}
                <button
                  onClick={addTemplate}
                  className="px-3 py-1 rounded-full text-sm bg-gray-100 text-gray-700 hover:bg-gray-200"
                >
                  +
                </button>
              </div>

              {selectedTemplate && (
                <div className="space-y-4">
                  {/* Template name */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={selectedTemplate.name}
                      onChange={(e) =>
                        updateTemplate(selectedTemplateIndex, { name: e.target.value })
                      }
                      className="flex-1 px-3 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      placeholder="Template name"
                    />
                    {templates.length > 1 && (
                      <button
                        onClick={() => removeTemplate(selectedTemplateIndex)}
                        className="text-red-500 hover:text-red-700 px-2"
                      >
                        Delete
                      </button>
                    )}
                  </div>

                  {/* Front template */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Front Template
                    </label>
                    <textarea
                      value={selectedTemplate.qfmt}
                      onChange={(e) =>
                        updateTemplate(selectedTemplateIndex, { qfmt: e.target.value })
                      }
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      placeholder="{{Front}}"
                    />
                  </div>

                  {/* Back template */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Back Template
                    </label>
                    <textarea
                      value={selectedTemplate.afmt}
                      onChange={(e) =>
                        updateTemplate(selectedTemplateIndex, { afmt: e.target.value })
                      }
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      placeholder="{{FrontSide}}<hr>{{Back}}"
                    />
                  </div>

                  {/* Help text */}
                  <div className="text-sm text-gray-500 bg-gray-50 p-3 rounded-lg">
                    <p className="font-medium mb-1">Available placeholders:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>
                        <code className="bg-gray-100 px-1 rounded">{"{{FieldName}}"}</code> - Insert
                        field value
                      </li>
                      <li>
                        <code className="bg-gray-100 px-1 rounded">{"{{FrontSide}}"}</code> - Insert
                        rendered front (back only)
                      </li>
                      <li>
                        <code className="bg-gray-100 px-1 rounded">{"{{#Field}}...{{/Field}}"}</code>{" "}
                        - Conditional (if field non-empty)
                      </li>
                      <li>
                        <code className="bg-gray-100 px-1 rounded">{"{{cloze:Field}}"}</code> - Cloze
                        deletion
                      </li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* CSS tab */}
          {activeTab === "css" && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">
                Custom CSS styles applied to cards using this note type.
              </p>

              <textarea
                value={css}
                onChange={(e) => setCss(e.target.value)}
                rows={12}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                placeholder=".card { }"
              />

              <Button
                variant="secondary"
                onClick={() => {
                  setCss(DEFAULT_CSS);
                  setMarkdownEnabled(false);
                }}
                className="text-sm"
              >
                Reset to Default
              </Button>
            </div>
          )}

          {/* Markdown tab */}
          {activeTab === "markdown" && (
            <div className="space-y-6">
              <p className="text-sm text-gray-500">
                Enable markdown rendering to format card content using markdown syntax.
              </p>

              {/* Markdown toggle */}
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900">Enable Markdown</div>
                  <div className="text-sm text-gray-500">
                    Render markdown syntax in field values
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markdownEnabled}
                    onChange={(e) => handleMarkdownToggle(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              {/* Markdown syntax help */}
              <div className="text-sm bg-gray-50 p-4 rounded-lg">
                <p className="font-medium text-gray-900 mb-3">Supported Markdown Syntax:</p>
                <div className="grid grid-cols-2 gap-4 text-gray-600">
                  <div>
                    <code className="bg-gray-200 px-1 rounded">**bold**</code>
                    <span className="ml-2">→ <strong>bold</strong></span>
                  </div>
                  <div>
                    <code className="bg-gray-200 px-1 rounded">*italic*</code>
                    <span className="ml-2">→ <em>italic</em></span>
                  </div>
                  <div>
                    <code className="bg-gray-200 px-1 rounded"># Heading</code>
                    <span className="ml-2">→ Heading</span>
                  </div>
                  <div>
                    <code className="bg-gray-200 px-1 rounded">`code`</code>
                    <span className="ml-2">→ <code className="bg-gray-200 px-1 rounded text-xs">code</code></span>
                  </div>
                  <div>
                    <code className="bg-gray-200 px-1 rounded">- list item</code>
                    <span className="ml-2">→ • list item</span>
                  </div>
                  <div>
                    <code className="bg-gray-200 px-1 rounded">[link](url)</code>
                    <span className="ml-2">→ <span className="text-indigo-600 underline">link</span></span>
                  </div>
                  <div>
                    <code className="bg-gray-200 px-1 rounded">&gt; quote</code>
                    <span className="ml-2">→ blockquote</span>
                  </div>
                  <div>
                    <code className="bg-gray-200 px-1 rounded">~~strike~~</code>
                    <span className="ml-2">→ <s>strike</s></span>
                  </div>
                </div>
              </div>

              {/* Note about cloze compatibility */}
              <div className="text-sm bg-blue-50 text-blue-800 p-4 rounded-lg">
                <p className="font-medium mb-1">Note:</p>
                <p>
                  Markdown rendering is compatible with cloze deletions. Cloze syntax like{" "}
                  <code className="bg-blue-100 px-1 rounded">{"{{c1::answer}}"}</code>{" "}
                  will be preserved and rendered correctly.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={isSaving || !name.trim()}
          >
            {isSaving ? "Saving..." : isEditing ? "Update" : "Create"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
