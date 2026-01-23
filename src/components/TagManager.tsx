// Tag Manager component for managing tags (rename, delete, merge)

import { useState, useCallback, useEffect } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { useTagStore } from "../stores";

interface TagManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

type ActionMode = "none" | "rename" | "delete" | "merge";

export function TagManager({ isOpen, onClose }: TagManagerProps) {
  const { tags, isLoading, error, fetchTags, renameTag, deleteTag, mergeTags } =
    useTagStore();

  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<ActionMode>("none");
  const [newName, setNewName] = useState("");
  const [mergeTarget, setMergeTarget] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Load tags when opened
  useEffect(() => {
    if (isOpen) {
      fetchTags();
      setSelectedTag(null);
      setActionMode("none");
      setActionError(null);
      setActionSuccess(null);
    }
  }, [isOpen, fetchTags]);

  // Filter tags based on search
  const filteredTags = searchQuery
    ? tags.filter((t) => t.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : tags;

  // Handle tag selection
  const handleTagSelect = useCallback((tagName: string) => {
    setSelectedTag(tagName);
    setActionMode("none");
    setNewName(tagName);
    setMergeTarget("");
    setActionError(null);
    setActionSuccess(null);
  }, []);

  // Handle rename
  const handleRename = useCallback(async () => {
    if (!selectedTag || !newName.trim()) return;
    if (newName === selectedTag) {
      setActionError("New name must be different from current name");
      return;
    }

    setActionError(null);
    const success = await renameTag(selectedTag, newName.trim());
    if (success) {
      setActionSuccess(`Tag renamed to "${newName.trim()}"`);
      setSelectedTag(newName.trim());
      setActionMode("none");
    }
  }, [selectedTag, newName, renameTag]);

  // Handle delete
  const handleDelete = useCallback(async () => {
    if (!selectedTag) return;

    setActionError(null);
    const success = await deleteTag(selectedTag);
    if (success) {
      setActionSuccess(`Tag "${selectedTag}" deleted`);
      setSelectedTag(null);
      setActionMode("none");
    }
  }, [selectedTag, deleteTag]);

  // Handle merge
  const handleMerge = useCallback(async () => {
    if (!selectedTag || !mergeTarget) return;
    if (mergeTarget === selectedTag) {
      setActionError("Cannot merge a tag into itself");
      return;
    }

    setActionError(null);
    const success = await mergeTags(selectedTag, mergeTarget);
    if (success) {
      setActionSuccess(`Tag "${selectedTag}" merged into "${mergeTarget}"`);
      setSelectedTag(mergeTarget);
      setActionMode("none");
    }
  }, [selectedTag, mergeTarget, mergeTags]);

  // Clear messages after delay
  useEffect(() => {
    if (actionSuccess) {
      const timeout = setTimeout(() => setActionSuccess(null), 3000);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [actionSuccess]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manage Tags"
      maxWidth="lg"
    >
      <div className="flex flex-col h-[500px]">
        {/* Search bar */}
        <div className="mb-4">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tags..."
            className="w-full px-3 py-2 border border-[var(--border-primary)] rounded-lg
                       bg-[var(--bg-primary)] text-[var(--text-primary)] text-body
                       focus:outline-none focus:border-[var(--border-focus)]
                       focus:ring-2 focus:ring-[var(--brand-primary)] focus:ring-opacity-20
                       placeholder:text-[var(--text-tertiary)]"
          />
        </div>

        {/* Error/Success messages */}
        {(error || actionError) && (
          <div className="mb-4 p-3 bg-[var(--error-bg)] text-[var(--error)] rounded-lg text-body">
            {error || actionError}
          </div>
        )}
        {actionSuccess && (
          <div className="mb-4 p-3 bg-[var(--success-bg)] text-[var(--success)] rounded-lg text-body">
            {actionSuccess}
          </div>
        )}

        <div className="flex flex-1 gap-4 overflow-hidden">
          {/* Tag list */}
          <div className="flex-1 overflow-y-auto border border-[var(--border-primary)] rounded-lg">
            {isLoading ? (
              <div className="flex items-center justify-center h-full text-[var(--text-secondary)]">
                Loading tags...
              </div>
            ) : filteredTags.length === 0 ? (
              <div className="flex items-center justify-center h-full text-[var(--text-secondary)]">
                {searchQuery ? "No tags match your search" : "No tags found"}
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-primary)]">
                {filteredTags.map((tag) => (
                  <li
                    key={tag.name}
                    onClick={() => handleTagSelect(tag.name)}
                    className={`flex items-center justify-between px-3 py-2 cursor-pointer
                               transition-colors duration-fast
                               ${
                                 selectedTag === tag.name
                                   ? "bg-[var(--bg-hover)] border-l-2 border-l-[var(--brand-primary)]"
                                   : "hover:bg-[var(--bg-hover)]"
                               }`}
                  >
                    <span className="text-body text-[var(--text-primary)] truncate">
                      {tag.name}
                    </span>
                    <span className="text-caption text-[var(--text-tertiary)] ml-2 flex-shrink-0">
                      {tag.count} {tag.count === 1 ? "note" : "notes"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Actions panel */}
          <div className="w-64 flex-shrink-0">
            {selectedTag ? (
              <div className="space-y-4">
                <div className="p-3 bg-[var(--bg-secondary)] rounded-lg">
                  <div className="text-caption text-[var(--text-secondary)] mb-1">
                    Selected Tag
                  </div>
                  <div className="text-body text-[var(--text-primary)] font-medium truncate">
                    {selectedTag}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="space-y-2">
                  <Button
                    variant={actionMode === "rename" ? "primary" : "secondary"}
                    className="w-full"
                    onClick={() => setActionMode(actionMode === "rename" ? "none" : "rename")}
                  >
                    Rename
                  </Button>
                  <Button
                    variant={actionMode === "merge" ? "primary" : "secondary"}
                    className="w-full"
                    onClick={() => setActionMode(actionMode === "merge" ? "none" : "merge")}
                  >
                    Merge Into...
                  </Button>
                  <Button
                    variant={actionMode === "delete" ? "danger" : "secondary"}
                    className="w-full"
                    onClick={() => setActionMode(actionMode === "delete" ? "none" : "delete")}
                  >
                    Delete
                  </Button>
                </div>

                {/* Action form */}
                {actionMode === "rename" && (
                  <div className="p-3 bg-[var(--bg-secondary)] rounded-lg space-y-3">
                    <label className="block text-caption text-[var(--text-secondary)]">
                      New Name
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full px-3 py-2 border border-[var(--border-primary)] rounded-lg
                                 bg-[var(--bg-primary)] text-[var(--text-primary)] text-body
                                 focus:outline-none focus:border-[var(--border-focus)]"
                      autoFocus
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full"
                      onClick={handleRename}
                      disabled={!newName.trim() || newName === selectedTag}
                    >
                      Rename Tag
                    </Button>
                  </div>
                )}

                {actionMode === "merge" && (
                  <div className="p-3 bg-[var(--bg-secondary)] rounded-lg space-y-3">
                    <label className="block text-caption text-[var(--text-secondary)]">
                      Merge Into
                    </label>
                    <select
                      value={mergeTarget}
                      onChange={(e) => setMergeTarget(e.target.value)}
                      className="w-full px-3 py-2 border border-[var(--border-primary)] rounded-lg
                                 bg-[var(--bg-primary)] text-[var(--text-primary)] text-body
                                 focus:outline-none focus:border-[var(--border-focus)]"
                    >
                      <option value="">Select target tag...</option>
                      {tags
                        .filter((t) => t.name !== selectedTag)
                        .map((t) => (
                          <option key={t.name} value={t.name}>
                            {t.name}
                          </option>
                        ))}
                    </select>
                    <p className="text-caption text-[var(--text-tertiary)]">
                      All notes with "{selectedTag}" will be updated to use the target tag.
                    </p>
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full"
                      onClick={handleMerge}
                      disabled={!mergeTarget}
                    >
                      Merge Tags
                    </Button>
                  </div>
                )}

                {actionMode === "delete" && (
                  <div className="p-3 bg-[var(--error-bg)] rounded-lg space-y-3">
                    <p className="text-body text-[var(--error)]">
                      Are you sure you want to delete "{selectedTag}"? This will remove it from all
                      notes.
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => setActionMode("none")}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        className="flex-1"
                        onClick={handleDelete}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-[var(--text-secondary)]">
                Select a tag to manage
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 pt-4 border-t border-[var(--border-primary)] flex justify-between items-center">
          <span className="text-caption text-[var(--text-tertiary)]">
            {tags.length} total {tags.length === 1 ? "tag" : "tags"}
          </span>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
