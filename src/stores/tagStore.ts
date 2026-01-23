// Zustand store for Tag management with hierarchical structure support

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";

// Tag tree node for hierarchical display
export interface TagTreeNode {
  name: string; // Full tag name (e.g., "languages::japanese::vocabulary")
  displayName: string; // Short name (e.g., "vocabulary")
  children: TagTreeNode[];
  count: number; // Number of notes with this tag
}

// Tag with metadata
export interface TagInfo {
  name: string;
  count: number;
}

// Store state interface
interface TagState {
  tags: TagInfo[]; // All unique tags with counts
  tagTree: TagTreeNode[]; // Hierarchical tree structure
  isLoading: boolean;
  error: string | null;
}

// Bulk tag update request
export interface BulkTagRequest {
  noteIds: number[];
  tagsToAdd?: string[];
  tagsToRemove?: string[];
}

// Store actions interface
interface TagActions {
  // Fetch all unique tags from the database
  fetchTags: () => Promise<void>;
  // Build tag tree from flat tag list
  buildTagTree: (tags: TagInfo[]) => TagTreeNode[];
  // Rename a tag across all notes
  renameTag: (oldName: string, newName: string) => Promise<boolean>;
  // Delete a tag from all notes
  deleteTag: (tagName: string) => Promise<boolean>;
  // Merge one tag into another
  mergeTags: (sourceTag: string, targetTag: string) => Promise<boolean>;
  // Bulk add/remove tags from multiple notes
  bulkUpdateTags: (request: BulkTagRequest) => Promise<number>;
  // Get all tag names (for autocomplete)
  getTagNames: () => string[];
  // Get tag suggestions based on input (hierarchical aware)
  getTagSuggestions: (input: string) => string[];
  // Clear error
  clearError: () => void;
}

type TagStore = TagState & TagActions;

// Helper to parse hierarchical tag name
function parseTagHierarchy(tagName: string): string[] {
  return tagName.split("::");
}

export const useTagStore = create<TagStore>()((set, get) => ({
  // Initial state
  tags: [],
  tagTree: [],
  isLoading: false,
  error: null,

  // Actions
  fetchTags: async () => {
    set({ isLoading: true, error: null });
    try {
      const tags = await invoke<TagInfo[]>("get_all_tags");
      const tagTree = get().buildTagTree(tags);
      set({ tags, tagTree, isLoading: false });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
    }
  },

  buildTagTree: (tags: TagInfo[]): TagTreeNode[] => {
    const root: TagTreeNode[] = [];
    const nodeMap = new Map<string, TagTreeNode>();

    // Sort tags to ensure parents are processed before children
    const sortedTags = [...tags].sort((a, b) => a.name.localeCompare(b.name));

    for (const tag of sortedTags) {
      const parts = parseTagHierarchy(tag.name);
      let currentPath = "";
      let currentLevel = root;

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i]!;
        currentPath = currentPath ? `${currentPath}::${part}` : part;

        let node = nodeMap.get(currentPath);
        if (!node) {
          node = {
            name: currentPath,
            displayName: part,
            children: [],
            count: 0,
          };
          nodeMap.set(currentPath, node);
          currentLevel.push(node);
        }

        // Set count for the full tag path
        if (i === parts.length - 1) {
          node.count = tag.count;
        }

        currentLevel = node.children;
      }
    }

    return root;
  },

  renameTag: async (oldName: string, newName: string) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("rename_tag", { oldName, newName });
      // Refresh tags after rename
      await get().fetchTags();
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  deleteTag: async (tagName: string) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("delete_tag", { tagName });
      // Refresh tags after delete
      await get().fetchTags();
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  mergeTags: async (sourceTag: string, targetTag: string) => {
    set({ isLoading: true, error: null });
    try {
      await invoke("merge_tags", { sourceTag, targetTag });
      // Refresh tags after merge
      await get().fetchTags();
      return true;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return false;
    }
  },

  bulkUpdateTags: async (request: BulkTagRequest) => {
    set({ isLoading: true, error: null });
    try {
      const updatedCount = await invoke<number>("bulk_update_tags", { request });
      // Refresh tags after bulk update
      await get().fetchTags();
      return updatedCount;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      set({ error: errorMessage, isLoading: false });
      return 0;
    }
  },

  getTagNames: () => {
    return get().tags.map((t) => t.name);
  },

  getTagSuggestions: (input: string) => {
    const { tags } = get();
    const lowerInput = input.toLowerCase();

    // Filter tags that match the input
    const suggestions = tags
      .filter((t) => t.name.toLowerCase().includes(lowerInput))
      .map((t) => t.name);

    // Also suggest parent tags if typing a new hierarchical tag
    if (input.includes("::")) {
      const parts = input.split("::");
      parts.pop(); // Remove incomplete last part
      const parentPath = parts.join("::");

      // Find all children of this parent
      const parentPrefix = parentPath + "::";
      const childSuggestions = tags
        .filter((t) => t.name.startsWith(parentPrefix))
        .map((t) => t.name);

      // Add unique suggestions
      for (const s of childSuggestions) {
        if (!suggestions.includes(s)) {
          suggestions.push(s);
        }
      }
    }

    return suggestions.slice(0, 10); // Limit to 10 suggestions
  },

  clearError: () => {
    set({ error: null });
  },
}));

// Helper function to flatten tag tree for display
export function flattenTagTree(
  nodes: TagTreeNode[],
  depth = 0
): Array<{ node: TagTreeNode; depth: number }> {
  const result: Array<{ node: TagTreeNode; depth: number }> = [];

  for (const node of nodes) {
    result.push({ node, depth });
    if (node.children.length > 0) {
      result.push(...flattenTagTree(node.children, depth + 1));
    }
  }

  return result;
}
