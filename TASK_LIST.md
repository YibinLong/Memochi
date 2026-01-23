# Memochi - Task List

**Status Legend:** [ ] Not Started | [~] In Progress | [x] Done | [!] Blocked

**Priority Legend:** P0 = Must-Have | P1 = Should-Have | P2 = Nice-to-Have

---

## EPIC 1: PROJECT SETUP

### Story 1.1: Initialize Tauri Project

**Story:** Set up Tauri 2.x project with React frontend and Rust backend

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 1.1.1:** Initialize Tauri 2.x project with `bun create tauri-app` using React + TypeScript template | P0 | - |
| [x] | **Task 1.1.2:** Configure `tauri.conf.json` (app name, bundle ID, window settings, permissions) | P0 | 1.1.1 |
| [x] | **Task 1.1.3:** Set up Rust workspace in `src-tauri/` with proper module structure | P0 | 1.1.1 |
| [x] | **Task 1.1.4:** Add Rust dependencies to `Cargo.toml` (rusqlite, serde, zip, chrono, thiserror) | P0 | 1.1.3 |
| [x] | **Task 1.1.5:** Add frontend dependencies via bun (react-router, zustand, tailwindcss) | P0 | 1.1.1 |
| [x] | **Task 1.1.6:** Configure Tailwind CSS with custom design tokens from DESIGN.md | P0 | 1.1.5 |
| [x] | **Task 1.1.7:** Set up Google Fonts (Fraunces, IBM Plex Sans, IBM Plex Mono) | P0 | 1.1.5 |
| [x] | **Task 1.1.8:** Test build and run on macOS and Windows | P0 | 1.1.1-1.1.7 |

**Acceptance:** App launches with blank React page, Tailwind styles working, fonts loaded.

---

### Story 1.2: Project Structure and Tooling

**Story:** Establish folder structure, linting, and development workflow

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 1.2.1:** Create frontend folder structure (`/src/components`, `/src/pages`, `/src/stores`, `/src/hooks`, `/src/utils`, `/src/types`) | P0 | 1.1.1 |
| [x] | **Task 1.2.2:** Create Rust module structure (`/src-tauri/src/db`, `/src-tauri/src/apkg`, `/src-tauri/src/scheduler`, `/src-tauri/src/commands`) | P0 | 1.1.3 |
| [x] | **Task 1.2.3:** Configure TypeScript strict mode and path aliases | P0 | 1.1.1 |
| [x] | **Task 1.2.4:** Set up ESLint and Prettier with project conventions | P1 | 1.1.1 |
| [x] | **Task 1.2.5:** Configure Rust clippy and rustfmt | P1 | 1.1.3 |
| [x] | **Task 1.2.6:** Create `.env.example` with configuration documentation | P0 | 1.1.1 |
| [x] | **Task 1.2.7:** Set up bun test configuration for frontend unit tests | P1 | 1.1.5 |
| [x] | **Task 1.2.8:** Set up Rust test configuration with test database fixtures | P1 | 1.1.4 |

**Acceptance:** Project structure matches conventions, linting passes, test runners work.

---

## EPIC 2: CORE DATA LAYER

### Story 2.1: SQLite Database Setup

**Story:** Initialize SQLite database with schema and migrations

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 2.1.1:** Create database initialization module with file path resolution (app data directory) | P0 | 1.1.4 |
| [x] | **Task 2.1.2:** Implement `notes` table schema (id, note_type_id, fields JSON, tags JSON, created_at, modified_at) | P0 | 2.1.1 |
| [x] | **Task 2.1.3:** Implement `cards` table schema (id, note_id, deck_id, template_index, due, interval, ease_factor, review_count, state, created_at, modified_at) | P0 | 2.1.1 |
| [x] | **Task 2.1.4:** Implement `decks` table schema (id, name, settings JSON, created_at) | P0 | 2.1.1 |
| [x] | **Task 2.1.5:** Implement `note_types` table schema (id, name, fields JSON, templates JSON, css) | P0 | 2.1.1 |
| [x] | **Task 2.1.6:** Implement `review_log` table schema (id, card_id, ease, interval, time_taken_ms, reviewed_at) | P0 | 2.1.1 |
| [x] | **Task 2.1.7:** Implement `media` table schema (id, filename, hash, data BLOB or path) | P0 | 2.1.1 |
| [x] | **Task 2.1.8:** Create database migration system for schema versioning | P0 | 2.1.2-2.1.7 |
| [x] | **Task 2.1.9:** Write unit tests for database initialization and migrations | P0 | 2.1.8 |

**Acceptance:** Database creates on first launch, schema matches spec, migrations run correctly.

---

### Story 2.2: Full-Text Search Setup

**Story:** Configure SQLite FTS5 for card content search

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 2.2.1:** Create FTS5 virtual table for card content indexing | P0 | 2.1.2, 2.1.3 |
| [x] | **Task 2.2.2:** Implement triggers to keep FTS index in sync with cards/notes tables | P0 | 2.2.1 |
| [x] | **Task 2.2.3:** Create search query builder supporting field prefixes (deck:, tag:, is:) | P1 | 2.2.1 |
| [x] | **Task 2.2.4:** Implement search result ranking and highlighting | P1 | 2.2.1 |
| [x] | **Task 2.2.5:** Write performance tests for FTS with 50k+ cards | P0 | 2.2.1-2.2.2 |

**Acceptance:** Full-text search returns results in under 500ms for 50k cards.

---

### Story 2.3: Database Operations Layer

**Story:** Create Rust CRUD operations for all entities

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 2.3.1:** Implement Note CRUD operations (create, read, update, delete, list) | P0 | 2.1.2 |
| [x] | **Task 2.3.2:** Implement Card CRUD operations with note association | P0 | 2.1.3 |
| [x] | **Task 2.3.3:** Implement Deck CRUD operations with hierarchical name handling | P0 | 2.1.4 |
| [x] | **Task 2.3.4:** Implement NoteType CRUD operations | P0 | 2.1.5 |
| [x] | **Task 2.3.5:** Implement ReviewLog append and query operations | P0 | 2.1.6 |
| [x] | **Task 2.3.6:** Implement Media storage and retrieval operations | P0 | 2.1.7 |
| [x] | **Task 2.3.7:** Create default note types (Basic, Basic with Reversed, Cloze) | P0 | 2.3.4 |
| [x] | **Task 2.3.8:** Write unit tests for all CRUD operations | P0 | 2.3.1-2.3.7 |

**Acceptance:** All database operations work correctly with proper error handling.

---

## EPIC 3: APKG IMPORT/EXPORT

### Story 3.1: APKG Parser

**Story:** Parse Anki .apkg files and extract all data

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 3.1.1:** Implement ZIP archive extraction for .apkg files | P0 | 1.1.4 |
| [x] | **Task 3.1.2:** Parse `collection.anki2` SQLite database schema | P0 | 3.1.1 |
| [x] | **Task 3.1.3:** Map Anki `notes` table to internal Note schema | P0 | 3.1.2, 2.3.1 |
| [x] | **Task 3.1.4:** Map Anki `cards` table to internal Card schema with scheduling data | P0 | 3.1.2, 2.3.2 |
| [x] | **Task 3.1.5:** Map Anki `decks` JSON to internal Deck schema | P0 | 3.1.2, 2.3.3 |
| [x] | **Task 3.1.6:** Map Anki `models` (note types) to internal NoteType schema | P0 | 3.1.2, 2.3.4 |
| [x] | **Task 3.1.7:** Parse Anki card templates including `{{FrontSide}}`, `{{cloze:}}` syntax | P0 | 3.1.6 |
| [x] | **Task 3.1.8:** Map Anki `revlog` to internal ReviewLog schema | P0 | 3.1.2, 2.3.5 |
| [x] | **Task 3.1.9:** Parse `media` JSON manifest and extract media files | P0 | 3.1.1, 2.3.6 |
| [x] | **Task 3.1.10:** Handle malformed/corrupted .apkg files with clear error messages | P0 | 3.1.1-3.1.9 |
| [x] | **Task 3.1.11:** Write integration tests with sample .apkg files | P0 | 3.1.1-3.1.10 |

**Acceptance:** Import preserves all cards, notes, decks, tags, media, scheduling data, and review history.

---

### Story 3.2: APKG Export

**Story:** Export decks to Anki-compatible .apkg format

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 3.2.1:** Create `collection.anki2` SQLite database from internal schema | P0 | 3.1.2 |
| [x] | **Task 3.2.2:** Export notes with proper field separator handling | P0 | 3.2.1 |
| [x] | **Task 3.2.3:** Export cards with scheduling data preserved | P0 | 3.2.1 |
| [x] | **Task 3.2.4:** Export decks JSON structure | P0 | 3.2.1 |
| [x] | **Task 3.2.5:** Export note types (models) with templates | P0 | 3.2.1 |
| [x] | **Task 3.2.6:** Export review history (revlog) | P0 | 3.2.1 |
| [x] | **Task 3.2.7:** Package media files with manifest | P0 | 3.2.1 |
| [x] | **Task 3.2.8:** Create ZIP archive as .apkg file | P0 | 3.2.1-3.2.7 |
| [x] | **Task 3.2.9:** Write round-trip test (import -> use -> export -> re-import to Anki) | P0 | 3.2.8 |

**Acceptance:** Exported .apkg opens in Anki Desktop without errors, all data preserved.

---

### Story 3.3: Import/Export UI

**Story:** Create frontend UI for import and export operations

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 3.3.1:** Create Tauri commands for import/export operations | P0 | 3.1.11, 3.2.8 |
| [x] | **Task 3.3.2:** Implement file picker dialog for .apkg selection | P0 | 3.3.1 |
| [x] | **Task 3.3.3:** Create import progress modal with status updates | P0 | 3.3.1 |
| [x] | **Task 3.3.4:** Create export dialog with deck selection | P0 | 3.3.1 |
| [x] | **Task 3.3.5:** Implement automatic backup before import (overwrite protection) | P0 | 3.3.1 |
| [x] | **Task 3.3.6:** Display import summary (cards imported, errors, warnings) | P0 | 3.3.3 |

**Acceptance:** Users can import/export .apkg files through UI with clear feedback.

---

## EPIC 4: CARD MANAGEMENT

### Story 4.1: Note Type and Template System

**Story:** Implement note types with HTML/CSS templates

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 4.1.1:** Create NoteType TypeScript types and Zustand store | P0 | 1.2.1 |
| [x] | **Task 4.1.2:** Implement template rendering engine with field substitution | P0 | 2.3.4 |
| [x] | **Task 4.1.3:** Support `{{FieldName}}` basic substitution | P0 | 4.1.2 |
| [x] | **Task 4.1.4:** Support `{{FrontSide}}` on back template | P0 | 4.1.2 |
| [x] | **Task 4.1.5:** Support `{{cloze:FieldName}}` cloze deletion rendering | P0 | 4.1.2 |
| [x] | **Task 4.1.6:** Support `{{#FieldName}}...{{/FieldName}}` conditional sections | P0 | 4.1.2 |
| [x] | **Task 4.1.7:** Apply note type CSS styling to rendered cards | P0 | 4.1.2 |
| [x] | **Task 4.1.8:** Create note type editor UI for custom templates | P1 | 4.1.1-4.1.7 |
| [x] | **Task 4.1.9:** Write unit tests for template rendering | P0 | 4.1.2-4.1.7 |

**Acceptance:** Cards render correctly using note type templates with all substitution types.

---

### Story 4.2: Card Editor

**Story:** Create UI for adding and editing cards

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 4.2.1:** Create Card/Note TypeScript types and API hooks | P0 | 1.2.1 |
| [x] | **Task 4.2.2:** Implement card editor modal component following DESIGN.md | P0 | 1.1.6, 4.2.1 |
| [x] | **Task 4.2.3:** Create field input components with auto-expanding textarea | P0 | 4.2.2 |
| [x] | **Task 4.2.4:** Implement note type selector dropdown | P0 | 4.2.2, 4.1.1 |
| [x] | **Task 4.2.5:** Implement deck selector dropdown with hierarchical display | P0 | 4.2.2 |
| [x] | **Task 4.2.6:** Implement tag input with autocomplete and chip display | P0 | 4.2.2 |
| [x] | **Task 4.2.7:** Add rich text toolbar (bold, italic, cloze, image) | P0 | 4.2.3 |
| [x] | **Task 4.2.8:** Implement cloze deletion creation (select text + Cmd+Shift+C) | P0 | 4.2.7 |
| [x] | **Task 4.2.9:** Implement image insertion with media storage | P0 | 4.2.7, 2.3.6 |
| [x] | **Task 4.2.10:** Create Tauri commands for card CRUD operations | P0 | 2.3.1, 2.3.2 |
| [x] | **Task 4.2.11:** Implement keyboard shortcut Cmd+N for new card | P0 | 4.2.2 |
| [x] | **Task 4.2.12:** Implement keyboard shortcut Cmd+Enter to save | P0 | 4.2.2 |
| [x] | **Task 4.2.13:** Add "Save and Add Another" flow for batch card creation | P1 | 4.2.2 |
| [x] | **Task 4.2.14:** Write component tests for card editor | P0 | 4.2.2-4.2.12 |

**Acceptance:** Users can create and edit cards with all field types, tags, and media.

---

### Story 4.3: Tagging System

**Story:** Implement hierarchical tagging for notes

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 4.3.1:** Create tag store with hierarchical structure (:: separator) | P0 | 1.2.1 |
| [x] | **Task 4.3.2:** Implement tag autocomplete with existing tags | P0 | 4.3.1 |
| [x] | **Task 4.3.3:** Create tag management UI (rename, delete, merge) | P1 | 4.3.1 |
| [x] | **Task 4.3.4:** Implement bulk tag operations (add/remove tags from multiple notes) | P0 | 4.3.1 |

**Acceptance:** Tags work hierarchically, autocomplete suggests existing tags.

---

## EPIC 5: DECK MANAGEMENT

### Story 5.1: Deck Operations

**Story:** Implement deck CRUD with hierarchical structure

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 5.1.1:** Create Deck TypeScript types and Zustand store | P0 | 1.2.1 |
| [x] | **Task 5.1.2:** Implement deck tree builder from flat list (:: separator parsing) | P0 | 5.1.1 |
| [x] | **Task 5.1.3:** Create Tauri commands for deck CRUD | P0 | 2.3.3 |
| [x] | **Task 5.1.4:** Implement create deck dialog | P0 | 5.1.1 |
| [x] | **Task 5.1.5:** Implement rename deck with child deck updates | P0 | 5.1.3 |
| [x] | **Task 5.1.6:** Implement delete deck with card reassignment options | P0 | 5.1.3 |
| [x] | **Task 5.1.7:** Implement move cards between decks | P0 | 5.1.3 |
| [x] | **Task 5.1.8:** Calculate deck statistics (total cards, due cards, new cards) | P0 | 5.1.3 |
| [x] | **Task 5.1.9:** Write unit tests for deck operations | P0 | 5.1.3-5.1.8 |

**Acceptance:** Decks support nesting, statistics are accurate, operations cascade correctly.

---

### Story 5.2: Dashboard UI

**Story:** Create main dashboard with deck list and summary

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 5.2.1:** Implement Dashboard page layout following DESIGN.md | P0 | 1.1.6 |
| [x] | **Task 5.2.2:** Create DeckCard component with due/new counts and progress bar | P0 | 5.1.8 |
| [x] | **Task 5.2.3:** Implement nested deck indentation with vertical line connectors | P0 | 5.1.2 |
| [x] | **Task 5.2.4:** Highlight deck with most due cards (left border accent) | P0 | 5.2.2 |
| [x] | **Task 5.2.5:** Create summary panel (today's due, new, average time, streak) | P0 | 5.2.1 |
| [x] | **Task 5.2.6:** Implement "Start Review" floating action button | P0 | 5.2.1 |
| [x] | **Task 5.2.7:** Add Enter keyboard shortcut to start review of selected deck | P0 | 5.2.6 |
| [x] | **Task 5.2.8:** Implement deck context menu (rename, delete, export) | P1 | 5.2.2 |
| [x] | **Task 5.2.9:** Write component tests for dashboard | P0 | 5.2.1-5.2.7 |

**Acceptance:** Dashboard displays all decks with accurate counts, review can be started via click or keyboard.

---

## EPIC 6: SPACED REPETITION ENGINE

### Story 6.1: SM-2 Algorithm Implementation

**Story:** Implement SM-2 scheduling algorithm

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 6.1.1:** Define card states enum (New, Learning, Review, Suspended) | P0 | 1.1.3 |
| [x] | **Task 6.1.2:** Implement SM-2 ease factor calculation | P0 | 6.1.1 |
| [x] | **Task 6.1.3:** Implement interval calculation based on rating (Again, Hard, Good, Easy) | P0 | 6.1.2 |
| [x] | **Task 6.1.4:** Implement learning step progression (1m, 10m graduation) | P0 | 6.1.3 |
| [x] | **Task 6.1.5:** Implement lapse handling (reset to learning on "Again" for review cards) | P0 | 6.1.3 |
| [x] | **Task 6.1.6:** Calculate next due date based on interval | P0 | 6.1.3 |
| [x] | **Task 6.1.7:** Create scheduler module with public API | P0 | 6.1.1-6.1.6 |
| [x] | **Task 6.1.8:** Write comprehensive unit tests for scheduling edge cases | P0 | 6.1.7 |

**Acceptance:** Scheduling matches expected SM-2 behavior, all edge cases handled.

---

### Story 6.2: Review Queue Management

**Story:** Build review queue with card ordering

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 6.2.1:** Query due cards for deck (including subdecks) | P0 | 6.1.7, 5.1.2 |
| [x] | **Task 6.2.2:** Order queue: learning cards first, then due cards by due date | P0 | 6.2.1 |
| [x] | **Task 6.2.3:** Interleave new cards into queue based on new cards/day setting | P0 | 6.2.2 |
| [x] | **Task 6.2.4:** Create review session state manager | P0 | 6.2.1-6.2.3 |
| [x] | **Task 6.2.5:** Implement "Again" card re-insertion (back to queue for learning) | P0 | 6.2.4 |
| [x] | **Task 6.2.6:** Record review to review_log on each rating | P0 | 6.2.4, 2.3.5 |
| [x] | **Task 6.2.7:** Write tests for queue ordering and re-insertion | P0 | 6.2.1-6.2.6 |

**Acceptance:** Cards appear in correct order, "Again" cards reappear, reviews are logged.

---

## EPIC 7: REVIEW SESSION UI

### Story 7.1: Card Display

**Story:** Render cards with templates and flip animation

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 7.1.1:** Create Review page layout following DESIGN.md | P0 | 1.1.6 |
| [x] | **Task 7.1.2:** Implement card container with centered positioning | P0 | 7.1.1 |
| [x] | **Task 7.1.3:** Render card front using note type template | P0 | 7.1.2, 4.1.2 |
| [x] | **Task 7.1.4:** Implement 3D card flip animation (200ms, Y-axis rotation) | P0 | 7.1.2 |
| [x] | **Task 7.1.5:** Render card back after flip | P0 | 7.1.4, 4.1.2 |
| [x] | **Task 7.1.6:** Display embedded images from media storage | P0 | 7.1.3, 2.3.6 |
| [x] | **Task 7.1.7:** Add front/back label in top-left corner of card | P0 | 7.1.2 |
| [x] | **Task 7.1.8:** Write component tests for card rendering | P0 | 7.1.1-7.1.7 |

**Acceptance:** Cards render correctly with styling, flip animation is smooth.

---

### Story 7.2: Rating Interface

**Story:** Implement rating buttons and keyboard controls

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 7.2.1:** Create rating button bar component (Again, Hard, Good, Easy) | P0 | 7.1.1 |
| [x] | **Task 7.2.2:** Display next interval on each rating button | P0 | 7.2.1, 6.1.7 |
| [x] | **Task 7.2.3:** Apply rating colors from DESIGN.md to buttons | P0 | 7.2.1 |
| [x] | **Task 7.2.4:** Show rating bar only after card flip | P0 | 7.2.1, 7.1.4 |
| [x] | **Task 7.2.5:** Implement Space key to flip card | P0 | 7.1.4 |
| [x] | **Task 7.2.6:** Implement 1/2/3/4 keys for ratings | P0 | 7.2.1 |
| [x] | **Task 7.2.7:** Implement rating submission and next card transition | P0 | 7.2.6, 6.2.4 |
| [x] | **Task 7.2.8:** Add card slide-out/fade-in transition between cards | P0 | 7.2.7 |
| [x] | **Task 7.2.9:** Display keyboard hints (Space: Flip, 1-4: Rate) | P0 | 7.2.5, 7.2.6 |
| [x] | **Task 7.2.10:** Fade keyboard hints after first few cards | P1 | 7.2.9 |

**Acceptance:** Rating works via buttons and keyboard, transitions feel smooth.

---

### Story 7.3: Review Progress

**Story:** Show review session progress and completion

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 7.3.1:** Create progress bar component at top of screen | P0 | 7.1.1 |
| [x] | **Task 7.3.2:** Display cards done / cards remaining | P0 | 7.3.1, 6.2.4 |
| [x] | **Task 7.3.3:** Implement progress bar fade on inactivity (3 seconds) | P1 | 7.3.1 |
| [x] | **Task 7.3.4:** Create session complete screen with summary | P1 | 7.1.1 |
| [x] | **Task 7.3.5:** Display session stats (cards reviewed, time, accuracy) | P1 | 7.3.4, 6.2.6 |
| [x] | **Task 7.3.6:** Add "Return to Dashboard" button on completion | P1 | 7.3.4 |

**Acceptance:** User can track progress during review, sees summary at end.

---

### Story 7.4: Undo Functionality

**Story:** Allow undoing the last rating

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 7.4.1:** Store previous card state before rating | P1 | 7.2.7 |
| [x] | **Task 7.4.2:** Implement undo command to restore previous state | P1 | 7.4.1 |
| [x] | **Task 7.4.3:** Delete last review_log entry on undo | P1 | 7.4.2, 2.3.5 |
| [x] | **Task 7.4.4:** Implement U or Cmd+Z keyboard shortcut for undo | P1 | 7.4.2 |
| [x] | **Task 7.4.5:** Show toast notification on undo | P1 | 7.4.2 |

**Acceptance:** Users can undo last rating, card and history state restored.

---

## EPIC 8: CARD BROWSER

### Story 8.1: Browser Layout

**Story:** Create three-panel browser interface

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 8.1.1:** Create Browser page with three-panel layout (filters, list, preview) | P0 | 1.1.6 |
| [x] | **Task 8.1.2:** Implement collapsible filter panel (left) | P0 | 8.1.1 |
| [x] | **Task 8.1.3:** Implement collapsible preview panel (right) | P1 | 8.1.1 |
| [x] | **Task 8.1.4:** Create card list component with sortable columns | P0 | 8.1.1 |
| [x] | **Task 8.1.5:** Implement responsive behavior (collapse panels at breakpoints) | P1 | 8.1.1-8.1.3 |

**Acceptance:** Browser displays three panels, panels collapse at smaller widths.

---

### Story 8.2: Search and Filter

**Story:** Implement search and filtering for cards

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 8.2.1:** Create search input with debounced query (150ms) | P0 | 8.1.1 |
| [x] | **Task 8.2.2:** Connect search to FTS5 backend | P0 | 8.2.1, 2.2.1 |
| [x] | **Task 8.2.3:** Display search results in card list | P0 | 8.2.2, 8.1.4 |
| [x] | **Task 8.2.4:** Create deck filter with checkbox tree | P0 | 8.1.2, 5.1.2 |
| [x] | **Task 8.2.5:** Create card state filter (Due, New, Suspended, Learning) | P0 | 8.1.2 |
| [x] | **Task 8.2.6:** Create tag filter with checkbox list | P0 | 8.1.2, 4.3.1 |
| [x] | **Task 8.2.7:** Display active filters as removable pills | P0 | 8.2.4-8.2.6 |
| [x] | **Task 8.2.8:** Implement advanced search syntax (deck:, tag:, is:due, is:new) | P1 | 8.2.2 |
| [x] | **Task 8.2.9:** Show search syntax hints on input focus | P1 | 8.2.8 |
| [x] | **Task 8.2.10:** Implement Cmd+F keyboard shortcut to focus search | P0 | 8.2.1 |

**Acceptance:** Search and filters work together, results update live.

---

### Story 8.3: Card List

**Story:** Display card list with selection and sorting

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 8.3.1:** Create card row component (40px height, alternating backgrounds) | P0 | 8.1.4 |
| [x] | **Task 8.3.2:** Display columns: Front (truncated), Due, Interval, Ease, Tags | P0 | 8.3.1 |
| [x] | **Task 8.3.3:** Implement column sorting (click header to sort) | P0 | 8.3.2 |
| [x] | **Task 8.3.4:** Implement single-row selection with click | P0 | 8.3.1 |
| [x] | **Task 8.3.5:** Implement multi-row selection with checkboxes | P0 | 8.3.4 |
| [x] | **Task 8.3.6:** Show checkboxes on hover or when any row selected | P0 | 8.3.5 |
| [x] | **Task 8.3.7:** Implement keyboard navigation (Up/Down arrows) | P0 | 8.3.4 |
| [x] | **Task 8.3.8:** Implement Cmd+A to select all visible | P1 | 8.3.5 |
| [x] | **Task 8.3.9:** Implement virtual scrolling for performance with large lists | P0 | 8.3.1 |

**Acceptance:** List displays 50k+ cards smoothly, selection and sorting work.

---

### Story 8.4: Card Preview

**Story:** Preview selected card in browser

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [x] | **Task 8.4.1:** Create preview panel component | P1 | 8.1.3 |
| [x] | **Task 8.4.2:** Render selected card front and back | P1 | 8.4.1, 4.1.2 |
| [x] | **Task 8.4.3:** Display card metadata (deck, tags, due date, ease) | P1 | 8.4.1 |
| [x] | **Task 8.4.4:** Add "Edit" button to open card editor | P1 | 8.4.1, 4.2.2 |
| [x] | **Task 8.4.5:** Implement Enter key to open editor for selected card | P0 | 8.4.4 |

**Acceptance:** Preview shows selected card content and metadata.

---

### Story 8.5: Bulk Operations

**Story:** Implement bulk actions on selected cards

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 8.5.1:** Create bulk action toolbar (appears when cards selected) | P0 | 8.3.5 |
| [ ] | **Task 8.5.2:** Display selection count in toolbar | P0 | 8.5.1 |
| [ ] | **Task 8.5.3:** Implement bulk move to deck action | P0 | 8.5.1, 5.1.7 |
| [ ] | **Task 8.5.4:** Implement bulk add/remove tags action | P0 | 8.5.1, 4.3.4 |
| [ ] | **Task 8.5.5:** Implement bulk suspend/unsuspend action | P0 | 8.5.1 |
| [ ] | **Task 8.5.6:** Implement bulk delete with confirmation | P0 | 8.5.1 |
| [ ] | **Task 8.5.7:** Show keyboard shortcuts in toolbar buttons | P1 | 8.5.1 |

**Acceptance:** Users can perform bulk operations on multiple selected cards.

---

## EPIC 9: STATISTICS DASHBOARD

### Story 9.1: Statistics Data Layer

**Story:** Calculate statistics from review data

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 9.1.1:** Create statistics calculation module in Rust | P0 | 2.3.5 |
| [ ] | **Task 9.1.2:** Calculate daily review counts from review_log | P0 | 9.1.1 |
| [ ] | **Task 9.1.3:** Calculate time spent per day from review_log | P0 | 9.1.1 |
| [ ] | **Task 9.1.4:** Calculate card state distribution (new/learning/young/mature) | P0 | 9.1.1, 2.3.2 |
| [ ] | **Task 9.1.5:** Calculate review forecast for next 30 days | P0 | 9.1.1, 2.3.2 |
| [ ] | **Task 9.1.6:** Calculate retention rate (% of cards not lapsed) | P0 | 9.1.1 |
| [ ] | **Task 9.1.7:** Calculate answer accuracy breakdown by rating | P0 | 9.1.1 |
| [ ] | **Task 9.1.8:** Calculate study streak (consecutive days with reviews) | P1 | 9.1.2 |
| [ ] | **Task 9.1.9:** Create Tauri commands for statistics queries | P0 | 9.1.1-9.1.8 |
| [ ] | **Task 9.1.10:** Write unit tests for statistics calculations | P0 | 9.1.1-9.1.8 |

**Acceptance:** Statistics calculate correctly from review history.

---

### Story 9.2: Statistics UI

**Story:** Create statistics dashboard with visualizations

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 9.2.1:** Create Statistics page layout with card grid | P0 | 1.1.6 |
| [ ] | **Task 9.2.2:** Create stat card component (label, value, trend) | P0 | 9.2.1 |
| [ ] | **Task 9.2.3:** Display today's review count stat card | P0 | 9.2.2, 9.1.2 |
| [ ] | **Task 9.2.4:** Display streak stat card | P1 | 9.2.2, 9.1.8 |
| [ ] | **Task 9.2.5:** Display retention rate with circular progress | P0 | 9.2.2, 9.1.6 |
| [ ] | **Task 9.2.6:** Create review heatmap component (GitHub-style, 52 weeks) | P1 | 9.2.1, 9.1.2 |
| [ ] | **Task 9.2.7:** Create forecast bar chart (next 14 days) | P0 | 9.2.1, 9.1.5 |
| [ ] | **Task 9.2.8:** Create card distribution horizontal stacked bar | P0 | 9.2.1, 9.1.4 |
| [ ] | **Task 9.2.9:** Create interval distribution histogram | P1 | 9.2.1, 9.1.1 |
| [ ] | **Task 9.2.10:** Use monospace font for all numbers | P0 | 9.2.2-9.2.9 |

**Acceptance:** Statistics dashboard displays accurate data with clean visualizations.

---

## EPIC 10: UI POLISH

### Story 10.1: Dark Mode

**Story:** Implement dark mode toggle

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 10.1.1:** Create theme store with light/dark mode state | P1 | 1.2.1 |
| [ ] | **Task 10.1.2:** Define dark mode CSS variables per DESIGN.md | P1 | 1.1.6 |
| [ ] | **Task 10.1.3:** Apply theme class to root element | P1 | 10.1.1, 10.1.2 |
| [ ] | **Task 10.1.4:** Create theme toggle button in header | P1 | 10.1.1 |
| [ ] | **Task 10.1.5:** Persist theme preference to local storage | P1 | 10.1.1 |
| [ ] | **Task 10.1.6:** Respect system preference on first load | P1 | 10.1.5 |
| [ ] | **Task 10.1.7:** Test all components in both themes | P1 | 10.1.3 |

**Acceptance:** Dark mode looks good, preference persists, respects system setting.

---

### Story 10.2: Global Navigation and Keyboard Shortcuts

**Story:** Implement app-wide navigation and shortcuts

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 10.2.1:** Create navigation sidebar or header with page links | P0 | 1.1.6 |
| [ ] | **Task 10.2.2:** Implement react-router navigation between pages | P0 | 10.2.1 |
| [ ] | **Task 10.2.3:** Create keyboard shortcut system (global event listener) | P1 | 1.2.1 |
| [ ] | **Task 10.2.4:** Register global shortcuts (Cmd+N, Cmd+F, Esc) | P1 | 10.2.3 |
| [ ] | **Task 10.2.5:** Show keyboard shortcut hints in UI elements | P1 | 10.2.4 |
| [ ] | **Task 10.2.6:** Create keyboard shortcut help modal | P1 | 10.2.4 |

**Acceptance:** Navigation works, all documented shortcuts functional.

---

### Story 10.3: Toast Notifications and Feedback

**Story:** Implement user feedback system

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 10.3.1:** Create toast notification component | P1 | 1.1.6 |
| [ ] | **Task 10.3.2:** Implement toast animation (slide in from top-right) | P1 | 10.3.1 |
| [ ] | **Task 10.3.3:** Create toast store for managing notifications | P1 | 10.3.1 |
| [ ] | **Task 10.3.4:** Add success toasts for save, delete, import, export | P1 | 10.3.3 |
| [ ] | **Task 10.3.5:** Add error toasts with clear messages | P1 | 10.3.3 |
| [ ] | **Task 10.3.6:** Auto-dismiss toasts after 3 seconds | P1 | 10.3.1 |

**Acceptance:** Users receive clear feedback for all actions.

---

### Story 10.4: Loading States and Error Handling

**Story:** Implement graceful loading and error states

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 10.4.1:** Create loading spinner component | P0 | 1.1.6 |
| [ ] | **Task 10.4.2:** Create skeleton loader components for lists | P1 | 1.1.6 |
| [ ] | **Task 10.4.3:** Add loading states to all async operations | P0 | 10.4.1 |
| [ ] | **Task 10.4.4:** Create error boundary component | P0 | 1.2.1 |
| [ ] | **Task 10.4.5:** Display user-friendly error messages | P0 | 10.4.4 |
| [ ] | **Task 10.4.6:** Add retry functionality for failed operations | P1 | 10.4.5 |

**Acceptance:** App handles loading and errors gracefully without crashing.

---

## EPIC 11: ADVANCED FEATURES (P2)

### Story 11.1: Markdown Support

**Story:** Render markdown in card content

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 11.1.1:** Add markdown parsing library (e.g., marked, remark) | P2 | 1.1.5 |
| [ ] | **Task 11.1.2:** Create markdown renderer component | P2 | 11.1.1 |
| [ ] | **Task 11.1.3:** Integrate markdown rendering into card templates | P2 | 11.1.2, 4.1.2 |
| [ ] | **Task 11.1.4:** Add markdown toggle option in note type settings | P2 | 11.1.3 |

**Acceptance:** Markdown renders correctly in cards when enabled.

---

### Story 11.2: Command Palette

**Story:** Implement global command palette (Cmd+K)

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 11.2.1:** Create command palette modal component | P2 | 1.1.6 |
| [ ] | **Task 11.2.2:** Implement fuzzy search for commands | P2 | 11.2.1 |
| [ ] | **Task 11.2.3:** Register navigation commands (go to deck, browser, stats) | P2 | 11.2.2 |
| [ ] | **Task 11.2.4:** Register action commands (new card, import, export) | P2 | 11.2.2 |
| [ ] | **Task 11.2.5:** Implement Cmd+K keyboard shortcut | P2 | 11.2.1 |
| [ ] | **Task 11.2.6:** Show recent commands at top of palette | P2 | 11.2.2 |

**Acceptance:** Command palette provides quick access to all app functions.

---

### Story 11.3: CSV Import

**Story:** Import cards from CSV/TSV files

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 11.3.1:** Create CSV parser module in Rust | P2 | 1.1.4 |
| [ ] | **Task 11.3.2:** Implement field mapping UI (CSV columns to note fields) | P2 | 11.3.1 |
| [ ] | **Task 11.3.3:** Create import preview showing first few rows | P2 | 11.3.2 |
| [ ] | **Task 11.3.4:** Implement batch card creation from CSV | P2 | 11.3.3, 2.3.1 |
| [ ] | **Task 11.3.5:** Handle duplicate detection and merge options | P2 | 11.3.4 |

**Acceptance:** Users can import cards from CSV with field mapping.

---

### Story 11.4: Study Streaks and Gamification

**Story:** Add streak tracking and basic gamification

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 11.4.1:** Track daily study completion in database | P2 | 2.1.1 |
| [ ] | **Task 11.4.2:** Calculate current and longest streak | P2 | 11.4.1 |
| [ ] | **Task 11.4.3:** Display streak on dashboard with visual indicator | P2 | 11.4.2, 5.2.5 |
| [ ] | **Task 11.4.4:** Show streak milestone notifications (7 days, 30 days, etc.) | P2 | 11.4.2, 10.3.3 |

**Acceptance:** Users can see their study streak and receive milestone celebrations.

---

## EPIC 12: PERFORMANCE AND RELIABILITY

### Story 12.1: Performance Optimization

**Story:** Ensure app meets performance targets

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 12.1.1:** Profile app startup time, optimize to under 1 second | P0 | All prior |
| [ ] | **Task 12.1.2:** Profile card load time with 50k cards, optimize to under 2 seconds | P0 | 2.1.1-2.3.8 |
| [ ] | **Task 12.1.3:** Profile FTS search with 50k cards, optimize to under 500ms | P0 | 2.2.5 |
| [ ] | **Task 12.1.4:** Profile card flip transition, ensure under 50ms | P0 | 7.1.4 |
| [ ] | **Task 12.1.5:** Implement database connection pooling if needed | P1 | 2.1.1 |
| [ ] | **Task 12.1.6:** Add performance monitoring/logging | P1 | All prior |

**Acceptance:** All performance metrics meet targets defined in PRD.

---

### Story 12.2: Data Safety

**Story:** Implement backup and crash recovery

| Status | Task | Priority | Dependencies |
|--------|------|----------|--------------|
| [ ] | **Task 12.2.1:** Implement automatic database backup before destructive operations | P0 | 2.1.1 |
| [ ] | **Task 12.2.2:** Create backup rotation (keep last 5 backups) | P1 | 12.2.1 |
| [ ] | **Task 12.2.3:** Implement WAL mode for SQLite (crash recovery) | P0 | 2.1.1 |
| [ ] | **Task 12.2.4:** Test crash recovery scenarios | P0 | 12.2.3 |
| [ ] | **Task 12.2.5:** Add manual backup/restore functionality in settings | P1 | 12.2.1 |

**Acceptance:** Data is protected against crashes and accidental deletion.

---

## Dependency Summary

```
EPIC 1 (Setup)
    |
    v
EPIC 2 (Data Layer) --> EPIC 3 (Import/Export)
    |                        |
    v                        v
EPIC 4 (Cards) ---------> EPIC 5 (Decks)
    |                        |
    +----------+-------------+
               |
               v
         EPIC 6 (Scheduler)
               |
               v
         EPIC 7 (Review UI)
               |
    +----------+----------+
    |                     |
    v                     v
EPIC 8 (Browser)    EPIC 9 (Stats)
    |                     |
    +----------+----------+
               |
               v
         EPIC 10 (Polish)
               |
               v
         EPIC 11 (Advanced)
               |
               v
         EPIC 12 (Performance)
```

---

## Verification Checklist

After implementation, verify these acceptance tests pass:

- [ ] **Import Test**: Import a sample .apkg file with 1000+ cards
- [ ] **Review Test**: Complete a review session of 20+ cards
- [ ] **Export Test**: Export deck and re-import to Anki Desktop
- [ ] **Performance Test**: Load 50k card database, verify timing
- [ ] **Search Test**: Search across 50k cards, verify under 500ms
- [ ] **Round-trip Test**: Import -> review -> edit -> export -> Anki import
