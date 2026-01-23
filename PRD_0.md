# Memochi

**Organization:** Personal Project (Open Source)

---

## 1. Executive Summary

Memochi is a modern, high-performance spaced repetition flashcard application built as a desktop app using Tauri. It serves as a clean, fast alternative to Anki with full import/export compatibility via `.apkg` files. The app prioritizes a minimal UI, keyboard-driven workflow, and the ability to handle large card collections (50k+ cards) without performance degradation.

## 2. Problem Statement

Anki is the de facto standard for spaced repetition learning, but its desktop application suffers from an outdated UI and performance issues when handling large card collections. Users who have invested significant time building flashcard decks are locked into Anki's ecosystem due to the proprietary `.apkg` format.

Learners need a modern alternative that:
- Feels fast and responsive, even with tens of thousands of cards
- Offers a clean, contemporary interface that doesn't feel like software from 2006
- Maintains full compatibility with Anki's file format, eliminating migration risk and vendor lock-in

Without an alternative, users must either tolerate Anki's UX limitations or abandon their existing card collections.

## 3. Goals & Success Metrics

| Goal | Success Metric | Measurement Method |
|------|----------------|-------------------|
| Fast performance at scale | Load and display 50,000 cards in under 2 seconds | Automated benchmark test on reference hardware |
| Anki compatibility | 100% successful round-trip import/export of `.apkg` files without data loss | Test suite with various `.apkg` files including edge cases |
| Modern, responsive UI | App startup to interactive state in under 1 second | Cold start timing measurement |
| Efficient review sessions | Zero perceptible delay between card transitions during review | Manual UX testing, target <50ms transition |
| Keyboard efficiency | All core review and navigation actions achievable without mouse | Feature checklist verification |

## 4. Target Users & Personas

### Primary User: Power Learner (Self)
- **Role:** Individual using spaced repetition for long-term knowledge retention
- **Needs:** Fast review sessions, reliable scheduling algorithm, ability to manage large card collections, full control over data
- **Frustrations:** Anki's dated UI, slow performance with large decks, clunky card browser, lack of modern design patterns

### Secondary User: Anki Migrator
- **Role:** Existing Anki user looking for a better experience
- **Needs:** Seamless import of existing `.apkg` collections, familiar core functionality, ability to export back to Anki if needed
- **Frustrations:** Fear of losing years of accumulated cards and review history, learning curve of new tools

## 5. User Stories

### Deck Management
- As a user, I want to import my existing Anki `.apkg` files so that I can migrate without losing my cards or review history.
- As a user, I want to export my decks to `.apkg` format so that I can use Anki as a fallback or share decks with others.
- As a user, I want to organize decks hierarchically (nested decks) so that I can structure my knowledge domains logically.

### Card Creation
- As a user, I want to create basic front/back cards so that I can add new material to learn.
- As a user, I want to create cloze deletion cards so that I can test recall of specific facts within context.
- As a user, I want to add images to my cards so that I can include visual learning material.
- As a user, I want to define custom note types with HTML/CSS templates so that I can control how my cards look and behave.
- As a user, I want to tag cards so that I can categorize and filter them across decks.

### Review Sessions
- As a user, I want to review due cards using the SM-2 spaced repetition algorithm so that I retain information efficiently over time.
- As a user, I want to use keyboard shortcuts for all review actions (flip card, rate difficulty) so that I can review quickly without touching the mouse.
- As a user, I want card transitions to feel instant so that my review flow isn't interrupted.

### Card Browser
- As a user, I want to search across all card content using full-text search so that I can find specific cards quickly.
- As a user, I want to filter cards by deck, tags, and card state so that I can focus on specific subsets.
- As a user, I want to bulk edit cards (move, tag, delete, suspend) so that I can manage my collection efficiently.

### Statistics
- As a user, I want to see my review count and time spent per day so that I can track my study habits.
- As a user, I want to see card maturity distribution (new/learning/mature) so that I understand my deck composition.
- As a user, I want to see a forecast of upcoming reviews so that I can plan my study time.
- As a user, I want to see my retention rate and answer accuracy so that I can assess my learning effectiveness.

## 6. Functional Requirements

### P0 (Must-Have)

**Import/Export**
- Parse and import `.apkg` files, extracting cards, notes, decks, tags, media, and review history
- Export decks to `.apkg` format compatible with Anki Desktop
- Handle media files (images) embedded in `.apkg` archives

**Card Types**
- Support basic front/back card type
- Support cloze deletion card type with multiple cloze markers per note
- Render images embedded in card content

**Note Types & Templates**
- Support custom note types with user-defined fields
- Support HTML/CSS card templates with field substitution
- Provide sensible default templates for basic and cloze types

**Deck Management**
- Create, rename, and delete decks
- Support nested deck hierarchy (using `::` separator convention like Anki)
- Move cards between decks

**Tagging**
- Add and remove tags from notes
- Support hierarchical tags (using `::` separator)

**Spaced Repetition**
- Implement SM-2 algorithm for scheduling reviews
- Track per-card review history (ease, interval, due date, review count)
- Support card states: new, learning, review, suspended

**Review Session**
- Display due cards for selected deck (including subdecks)
- Show card front, allow flip to reveal back
- Accept user rating (Again, Hard, Good, Easy) and update scheduling
- Keyboard shortcuts for flip (Space) and ratings (1-4)

**Card Browser**
- Full-text search across card content (front, back, extra fields)
- Filter by deck, tags, card state
- Sort by common fields (due date, created date, ease, interval)
- Select and perform bulk operations (delete, suspend, move to deck, add/remove tags)

**Statistics Dashboard**
- Daily review count and time spent
- Card state distribution (new/learning/young/mature)
- Review forecast (next 30 days)
- Answer accuracy / retention rate breakdown

### P1 (Should-Have)

**UI/UX Enhancements**
- Dark mode toggle
- Keyboard shortcuts for all navigation (not just review)
- Undo for recent actions (card edits, deletions)
- Study session summary screen

**Card Browser Enhancements**
- Preview card in browser without opening editor
- Advanced search syntax (e.g., `deck:`, `tag:`, `is:due`)

**Statistics Enhancements**
- Review heatmap (GitHub-style contribution graph)
- Interval distribution histogram

### P2 (Nice-to-Have)

- Markdown support in card content (rendered to HTML)
- Global search with keyboard launcher (Cmd/Ctrl+K)
- Import from CSV/TSV
- Card templates marketplace or sharing mechanism
- Study streak tracking and gamification elements

## 7. Non-Functional Requirements

### Performance
- Application cold start to interactive: < 1 second
- Load and index 50,000 cards: < 2 seconds
- Card flip and transition during review: < 50ms
- Full-text search across 50,000 cards: < 500ms
- `.apkg` import (50,000 cards): < 30 seconds

### Security
- All data stored locally; no network requests except for optional update checks
- No telemetry or analytics collection
- SQLite database stored in user-accessible location for transparency

### Reliability
- Graceful handling of corrupted or malformed `.apkg` files with clear error messages
- Automatic database backup before destructive operations (import that overwrites, bulk delete)
- Crash recovery: no data loss if app terminates unexpectedly during review

### Compatibility
- Support Anki 2.1.x `.apkg` format (current standard)
- Preserve all importable data on round-trip (import → use → export → re-import to Anki)

### Accessibility
- Full keyboard navigation
- Respect system font size preferences
- Sufficient color contrast in both light and dark modes

## 8. User Experience & Design Considerations

### Design Philosophy
- **Modern & Minimal:** Clean interface with ample whitespace, no visual clutter
- **Light Mode Default:** Bright, welcoming aesthetic; dark mode available via toggle
- **Keyboard-First:** Every action achievable via keyboard; mouse optional
- **Information Density:** Show relevant data without overwhelming; progressive disclosure

### Primary Workflows

**Daily Review Flow:**
1. Open app → See dashboard with due card count
2. Click deck or press Enter → Begin review session
3. See card front → Press Space to flip
4. See card back → Press 1-4 to rate
5. Repeat until done → See session summary

**Card Creation Flow:**
1. Press Cmd/Ctrl+N → Open new card dialog
2. Select note type → Fill in fields
3. Add tags (optional) → Select deck
4. Press Cmd/Ctrl+Enter → Save and optionally add another

**Card Search Flow:**
1. Press Cmd/Ctrl+F or navigate to Browser
2. Type search query → See results update live
3. Click card or use arrow keys → Preview card
4. Select multiple → Apply bulk action

### Target Platforms
- macOS (Apple Silicon and Intel)
- Windows 10/11 (x64)

### Design Constraints
- No custom mascot or character branding
- System-native window controls (title bar, close/minimize/maximize)
- Consistent with platform conventions (Cmd on macOS, Ctrl on Windows)

## 9. Technical Requirements

### Tech Stack
| Layer | Technology |
|-------|------------|
| Desktop Framework | Tauri 2.x |
| Backend Language | Rust |
| Frontend Framework | React 18+ with TypeScript |
| Styling | Tailwind CSS (or similar utility-first framework) |
| Database | SQLite via `rusqlite` or `tauri-plugin-sql` |
| Full-Text Search | SQLite FTS5 extension |

### Data Architecture

**Database Schema (Simplified)**

The internal schema will be cleaner than Anki's but must support bidirectional conversion:

```
notes
├── id (primary key)
├── note_type_id (foreign key)
├── fields (JSON array of field values)
├── tags (JSON array)
├── created_at
└── modified_at

cards
├── id (primary key)
├── note_id (foreign key)
├── deck_id (foreign key)
├── template_index (which card template generated this card)
├── due (next review timestamp)
├── interval (days)
├── ease_factor
├── review_count
├── state (new/learning/review/suspended)
├── created_at
└── modified_at

decks
├── id (primary key)
├── name (full path, e.g., "Languages::Japanese::Vocab")
├── settings (JSON)
└── created_at

note_types
├── id (primary key)
├── name
├── fields (JSON array of field definitions)
├── templates (JSON array of card templates with front/back HTML)
└── css

review_log
├── id (primary key)
├── card_id (foreign key)
├── ease (1-4)
├── interval
├── time_taken_ms
└── reviewed_at

media
├── id (primary key)
├── filename
├── hash (for deduplication)
└── data (BLOB) or external file reference
```

### .apkg Parser Requirements
- Unzip `.apkg` archive
- Parse `collection.anki2` (SQLite) and map to internal schema
- Parse `media` JSON and extract media files
- Handle Anki's note type and template format (including special fields like `{{FrontSide}}`, `{{cloze:}}`)
- Preserve scheduling data (due dates, intervals, ease factors)
- Preserve review history for statistics continuity

### External Integrations
- None required (fully offline application)

## 10. Dependencies & Assumptions

### Dependencies
- Tauri 2.x stable release
- Rust toolchain (stable)
- Node.js for frontend build
- Platform-specific build tools (Xcode for macOS, Visual Studio Build Tools for Windows)

### Assumptions
- Users have existing `.apkg` files they want to import
- Anki 2.1.x `.apkg` format remains stable (widely documented, unlikely to change drastically)
- SQLite FTS5 provides sufficient full-text search performance at target scale
- Target users are comfortable with keyboard-driven interfaces
- No need for real-time sync between devices (single-device use)

## 11. Out of Scope

The following are explicitly excluded from this project:

- **Audio/video support:** Cards will not play audio or video; these media types will be ignored on import
- **AnkiWeb sync:** No cloud sync functionality; data is local-only
- **Add-ons/plugin system:** No extensibility API; features are built-in only
- **Filtered/custom study decks:** No support for Anki's filtered deck feature
- **Mobile support:** Desktop only (no iOS/Android apps)
- **Linux support:** Windows and macOS only (may be added later)
- **LaTeX rendering:** Mathematical notation via LaTeX will not be rendered (consider MathJax in future)
- **Study options customization:** No per-deck study options (new cards/day, etc.); global defaults only
- **Shared decks / AnkiWeb download:** No built-in access to shared deck repositories
- **Multi-profile support:** Single user per installation
