# Memochi

**A modern, high-performance spaced repetition flashcard app built with Tauri.**

Memochi is a clean, fast alternative to Anki with full `.apkg` import/export compatibility. Built for power users who want a modern interface without sacrificing their existing flashcard collections.

---

## Why Memochi?

Anki is the gold standard for spaced repetition, but its desktop app shows its age. Memochi offers:

- **Speed** — Handle 50,000+ cards without breaking a sweat
- **Modern UI** — Clean, minimal interface with keyboard-first design
- **Full Compatibility** — Import and export `.apkg` files seamlessly
- **Privacy** — 100% local, no telemetry, no cloud required

## Features

### Core
- Import/export Anki `.apkg` files with full data preservation
- SM-2 spaced repetition algorithm
- Basic and cloze deletion card types
- Custom note types with HTML/CSS templates
- Hierarchical decks and tags
- Full-text search across all cards

### Review Experience
- Keyboard-driven workflow (Space to flip, 1-4 to rate)
- Smooth card flip animations
- Session progress tracking
- Undo last rating

### Card Browser
- Three-panel layout (filters, list, preview)
- Advanced search syntax (`deck:`, `tag:`, `is:due`)
- Bulk operations (move, tag, suspend, delete)
- Virtual scrolling for large collections

### Statistics
- Daily review counts and time tracking
- Card maturity distribution
- Review forecast
- Retention rate analysis

## Tech Stack

| Layer | Technology |
|-------|------------|
| Desktop Framework | Tauri 2.x |
| Backend | Rust |
| Frontend | React 18 + TypeScript |
| Styling | Tailwind CSS |
| Database | SQLite with FTS5 |

## Getting Started

### Prerequisites

- [Rust](https://rustup.rs/) (stable)
- [Bun](https://bun.sh/) (or Node.js 18+)
- Platform-specific requirements:
  - **macOS**: Xcode Command Line Tools
  - **Windows**: Visual Studio Build Tools with C++ workload

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/YibinLong/Memochi.git
   cd Memochi
   ```

2. **Install dependencies**
   ```bash
   bun install
   ```

3. **Run in development mode**
   ```bash
   bun run tauri dev
   ```

4. **Build for production**
   ```bash
   bun run tauri build
   ```

The built application will be in `src-tauri/target/release/bundle/`.

## Project Structure

```
Memochi/
├── src/                    # React frontend
│   ├── components/         # Reusable UI components
│   ├── pages/              # Page components (Dashboard, Review, Browser, Stats)
│   ├── stores/             # Zustand state stores
│   ├── hooks/              # Custom React hooks
│   ├── utils/              # Utility functions
│   └── types/              # TypeScript type definitions
├── src-tauri/              # Rust backend
│   ├── src/
│   │   ├── db/             # Database operations
│   │   ├── apkg/           # .apkg import/export
│   │   ├── scheduler/      # SM-2 algorithm
│   │   └── commands/       # Tauri command handlers
│   └── migrations/         # SQL migrations
├── PRD.md                  # Product requirements
├── DESIGN.md               # Design system
└── TASK_LIST.md            # Development progress
```

## Development

### Running Tests

```bash
# Frontend tests
bun test

# Rust tests
cd src-tauri && cargo test
```

### Code Style

```bash
# Frontend linting
bun run lint

# Rust formatting
cd src-tauri && cargo fmt

# Rust linting
cd src-tauri && cargo clippy
```

### Database

The SQLite database is stored in the app data directory:
- **macOS**: `~/Library/Application Support/com.memochi.app/`
- **Windows**: `%APPDATA%\com.memochi.app\`

## Keyboard Shortcuts

### Review Session
| Key | Action |
|-----|--------|
| `Space` | Flip card |
| `1` | Rate: Again |
| `2` | Rate: Hard |
| `3` | Rate: Good |
| `4` | Rate: Easy |
| `U` / `Cmd+Z` | Undo last rating |

### Global
| Key | Action |
|-----|--------|
| `Cmd+N` | New card |
| `Cmd+F` | Search / Focus browser |
| `Esc` | Close modal / Cancel |

## Roadmap

See [TASK_LIST.md](./TASK_LIST.md) for detailed progress. High-level milestones:

- [x] Project setup (Tauri + React + Tailwind)
- [ ] Core data layer (SQLite schema, FTS5)
- [ ] .apkg import/export
- [ ] Card management and editor
- [ ] Spaced repetition engine (SM-2)
- [ ] Review session UI
- [ ] Card browser
- [ ] Statistics dashboard
- [ ] Dark mode and polish

## Contributing

Contributions are welcome! Please read through the following before submitting:

1. Check [TASK_LIST.md](./TASK_LIST.md) for available tasks
2. Open an issue to discuss significant changes
3. Follow the existing code style
4. Write tests for new functionality
5. Update documentation as needed

### Development Workflow

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feat/amazing-feature`)
5. Open a Pull Request

## License

This project is open source and available under the [MIT License](LICENSE).

## Acknowledgments

- [Anki](https://apps.ankiweb.net/) for pioneering spaced repetition software
- [Tauri](https://tauri.app/) for making native desktop apps accessible
- The open source community for inspiration and tooling

---

<p align="center">
  Built with Rust and React
</p>
