# Agent Work Log

## Session Metadata
- **Story/Task ID:** Story 4.1 (Note Type and Template System)
- **Started:** 2026-01-22 22:00:00 EST
- **Completed:** 2026-01-22 22:34:05 EST
- **Exit Status:** success

---

## Task Summary
Implemented the Note Type and Template System (Story 4.1) including Zustand store, template rendering engine with all Anki-compatible features, NoteType editor UI, and comprehensive tests.

## What Was Accomplished

### Frontend - Zustand Store
- **`src/stores/noteTypeStore.ts`** - Created Zustand store for NoteType management:
  - `fetchNoteTypes()` - Get all note types
  - `getNoteType()` - Get by ID
  - `createNoteType()` - Create new
  - `updateNoteType()` - Update existing
  - `deleteNoteType()` - Delete
  - `selectNoteType()` - UI selection state
  - Helper functions: `createBasicNoteTypeRequest()`, `createReversedNoteTypeRequest()`, `createClozeNoteTypeRequest()`
  - `DEFAULT_CSS` constant matching Rust backend

### Frontend - Template Rendering Engine
- **`src/utils/templateRenderer.ts`** - Full Anki-compatible template rendering:
  - `renderTemplate()` - Main rendering function
  - `{{FieldName}}` - Basic field substitution (case-insensitive)
  - `{{FrontSide}}` - Insert rendered front on back template
  - `{{cloze:FieldName}}` - Cloze deletion with hidden/revealed states
  - `{{#FieldName}}...{{/FieldName}}` - Positive conditional (show if non-empty)
  - `{{^FieldName}}...{{/FieldName}}` - Inverted conditional (show if empty)
  - `renderClozeField()` - Cloze rendering with hints and ordinals
  - `extractClozeOrdinals()` - Get unique cloze numbers from text
  - `validateTemplate()` - Syntax validation
  - `renderCard()` - Complete card rendering
  - `applyCardStyling()` - CSS wrapper with dark mode support

### Frontend - UI Components
- **`src/components/NoteTypeEditor.tsx`** - Modal editor for note types:
  - Name editing
  - Field management (add, remove, reorder)
  - Template management (add, remove, edit front/back)
  - CSS styling editor with reset to default
  - Tabbed interface for Fields/Templates/CSS
  - Full CRUD integration with Zustand store

- **`src/components/CardRenderer.tsx`** - Card display components:
  - `CardRenderer` - Renders single side of card with template
  - `CardPreview` - Shows both front and back for preview

- Updated **`src/components/index.ts`** with new exports

### Backend - Template Rendering Engine
- **`src-tauri/src/template/mod.rs`** - Rust template engine (feature parity with frontend):
  - Same rendering capabilities as frontend
  - Uses `regex-lite` (no backreferences or lookahead)
  - Custom conditional processing without regex backreferences
  - All cloze rendering features
  - 12 unit tests covering all features

- Updated **`src-tauri/src/lib.rs`** to include template module

### Tests
- **`src/test/templateRenderer.test.ts`** - 33 frontend tests:
  - Basic field substitution
  - Case-insensitive fields
  - FrontSide substitution
  - Conditional sections (positive and inverted)
  - Cloze deletions (question side, answer side, hints)
  - Extract cloze ordinals
  - Template validation
  - Card rendering
  - CSS styling

- **Rust template tests** - 12 tests covering same functionality

## Implementation Approach

1. **Type-first design** - TypeScript types already existed in `src/types/index.ts`
2. **Zustand pattern** - Followed existing `useImportExport` hook pattern
3. **Dual rendering engines** - Both frontend (TypeScript) and backend (Rust) can render templates
4. **regex-lite compatibility** - Rust engine works within regex-lite constraints (no backreferences/lookahead)
5. **Test-driven** - Comprehensive tests for both engines

---

## Issues & Resolutions

### Bugs Encountered
- **Symptom:** Rust template tests failed with "backreferences not supported"
- **Root cause:** `regex-lite` crate doesn't support `\1` backreferences
- **Fix:** Rewrote `process_conditional_type()` to manually find/match opening and closing tags

- **Symptom:** Rust template tests failed with "look-around not supported"
- **Root cause:** `regex-lite` doesn't support `(?!...)` negative lookahead
- **Fix:** Rewrote `process_field_substitution()` to match all `{{word}}` patterns and filter special ones

### Blockers (if any)
None

---

## Context for Future Agents

### Files Created
- `src/stores/noteTypeStore.ts` - Zustand store for NoteTypes
- `src/utils/templateRenderer.ts` - Frontend template engine
- `src/components/NoteTypeEditor.tsx` - Editor UI component
- `src/components/CardRenderer.tsx` - Card display components
- `src-tauri/src/template/mod.rs` - Rust template engine
- `src/test/templateRenderer.test.ts` - Frontend tests

### Files Modified
- `src-tauri/src/lib.rs` - Added template module
- `src/components/index.ts` - Added new exports
- `TASK_LIST.md` - Marked Story 4.1 tasks complete

### Dependencies Introduced
- None (uses existing zustand package)

### Gotchas / Non-Obvious Details
- `regex-lite` has significant limitations vs full `regex` crate:
  - No backreferences (`\1`)
  - No lookahead/lookbehind (`(?!...)`, `(?=...)`)
  - Must use manual string matching for complex patterns
- The Rust template module is independent but has feature parity with TypeScript
- Both engines use case-insensitive field matching
- Empty field detection strips HTML tags and whitespace

### Suggested Next Steps
- Story 4.2: Card Editor - Create UI for adding/editing cards
- Integrate CardRenderer into review session UI (Story 7.1)
- Consider caching compiled regex patterns for performance

---

## Raw Notes
- All 54+ Rust tests pass (including 12 new template tests)
- All 36 TypeScript tests pass (including 33 new template tests)
- Story 4.1 is now complete
- EPIC 4 progress: 1/3 stories done
