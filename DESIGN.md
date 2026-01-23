# Memochi - Design Specification

This document defines the visual design system for Memochi, including colors, typography, spacing, and component specifications.

---

## Design Philosophy

- **Modern & Minimal:** Clean interface with ample whitespace, no visual clutter
- **Light Mode Default:** Bright, welcoming aesthetic; dark mode available via toggle
- **Keyboard-First:** Every action achievable via keyboard; mouse optional
- **Information Density:** Show relevant data without overwhelming; progressive disclosure

---

## Color System

### Light Mode (Default)

```css
:root {
  /* Background Colors */
  --bg-primary: #FFFFFF;
  --bg-secondary: #F8F9FA;
  --bg-tertiary: #F1F3F4;
  --bg-hover: #E8EAED;
  --bg-active: #E1E3E6;

  /* Text Colors */
  --text-primary: #1A1A1A;
  --text-secondary: #5F6368;
  --text-tertiary: #80868B;
  --text-disabled: #BBBFC4;
  --text-inverse: #FFFFFF;

  /* Brand Colors */
  --brand-primary: #4F46E5;     /* Indigo - primary actions */
  --brand-primary-hover: #4338CA;
  --brand-secondary: #7C3AED;   /* Purple - accents */

  /* Semantic Colors */
  --success: #10B981;           /* Green */
  --success-bg: #D1FAE5;
  --warning: #F59E0B;           /* Amber */
  --warning-bg: #FEF3C7;
  --error: #EF4444;             /* Red */
  --error-bg: #FEE2E2;
  --info: #3B82F6;              /* Blue */
  --info-bg: #DBEAFE;

  /* Rating Colors (Review Session) */
  --rating-again: #EF4444;      /* Red - forgot */
  --rating-again-bg: #FEE2E2;
  --rating-hard: #F59E0B;       /* Amber - difficult */
  --rating-hard-bg: #FEF3C7;
  --rating-good: #10B981;       /* Green - correct */
  --rating-good-bg: #D1FAE5;
  --rating-easy: #3B82F6;       /* Blue - easy */
  --rating-easy-bg: #DBEAFE;

  /* Card State Colors */
  --state-new: #8B5CF6;         /* Purple */
  --state-learning: #F59E0B;    /* Amber */
  --state-review: #10B981;      /* Green */
  --state-suspended: #6B7280;   /* Gray */

  /* Border Colors */
  --border-primary: #E5E7EB;
  --border-secondary: #D1D5DB;
  --border-focus: #4F46E5;

  /* Shadow Colors */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  --shadow-card: 0 2px 8px rgba(0, 0, 0, 0.08);
}
```

### Dark Mode

```css
.dark {
  /* Background Colors */
  --bg-primary: #1A1A1A;
  --bg-secondary: #242424;
  --bg-tertiary: #2E2E2E;
  --bg-hover: #383838;
  --bg-active: #424242;

  /* Text Colors */
  --text-primary: #F5F5F5;
  --text-secondary: #A0A0A0;
  --text-tertiary: #707070;
  --text-disabled: #505050;
  --text-inverse: #1A1A1A;

  /* Brand Colors */
  --brand-primary: #818CF8;     /* Lighter indigo for dark mode */
  --brand-primary-hover: #A5B4FC;
  --brand-secondary: #A78BFA;

  /* Semantic Colors (slightly muted for dark mode) */
  --success: #34D399;
  --success-bg: #064E3B;
  --warning: #FBBF24;
  --warning-bg: #78350F;
  --error: #F87171;
  --error-bg: #7F1D1D;
  --info: #60A5FA;
  --info-bg: #1E3A5F;

  /* Rating Colors */
  --rating-again: #F87171;
  --rating-again-bg: #7F1D1D;
  --rating-hard: #FBBF24;
  --rating-hard-bg: #78350F;
  --rating-good: #34D399;
  --rating-good-bg: #064E3B;
  --rating-easy: #60A5FA;
  --rating-easy-bg: #1E3A5F;

  /* Card State Colors */
  --state-new: #A78BFA;
  --state-learning: #FBBF24;
  --state-review: #34D399;
  --state-suspended: #9CA3AF;

  /* Border Colors */
  --border-primary: #333333;
  --border-secondary: #444444;
  --border-focus: #818CF8;

  /* Shadow Colors */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.5);
  --shadow-card: 0 2px 8px rgba(0, 0, 0, 0.3);
}
```

---

## Typography

### Font Families

```css
:root {
  /* Display/Headings - Fraunces (variable weight) */
  --font-display: 'Fraunces', Georgia, serif;

  /* Body Text - IBM Plex Sans */
  --font-body: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;

  /* Monospace - IBM Plex Mono */
  --font-mono: 'IBM Plex Mono', 'SF Mono', Consolas, monospace;
}
```

### Font Loading (Google Fonts)

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
```

### Type Scale

| Name | Size | Line Height | Weight | Usage |
|------|------|-------------|--------|-------|
| `display-lg` | 32px / 2rem | 1.2 | 600 | Page titles (Dashboard, Statistics) |
| `display-md` | 24px / 1.5rem | 1.3 | 600 | Section headers, deck names |
| `heading` | 20px / 1.25rem | 1.4 | 600 | Card titles, modal headers |
| `subheading` | 16px / 1rem | 1.5 | 600 | Subsection labels |
| `body-lg` | 16px / 1rem | 1.6 | 400 | Primary body text, card content |
| `body` | 14px / 0.875rem | 1.5 | 400 | Default UI text |
| `body-sm` | 13px / 0.8125rem | 1.5 | 400 | Secondary text, hints |
| `caption` | 12px / 0.75rem | 1.4 | 400 | Labels, metadata, timestamps |
| `mono` | 14px / 0.875rem | 1.5 | 400 | Numbers, statistics, code |

### Typography CSS

```css
.text-display-lg {
  font-family: var(--font-display);
  font-size: 2rem;
  line-height: 1.2;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.text-display-md {
  font-family: var(--font-display);
  font-size: 1.5rem;
  line-height: 1.3;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.text-heading {
  font-family: var(--font-body);
  font-size: 1.25rem;
  line-height: 1.4;
  font-weight: 600;
}

.text-subheading {
  font-family: var(--font-body);
  font-size: 1rem;
  line-height: 1.5;
  font-weight: 600;
}

.text-body-lg {
  font-family: var(--font-body);
  font-size: 1rem;
  line-height: 1.6;
  font-weight: 400;
}

.text-body {
  font-family: var(--font-body);
  font-size: 0.875rem;
  line-height: 1.5;
  font-weight: 400;
}

.text-body-sm {
  font-family: var(--font-body);
  font-size: 0.8125rem;
  line-height: 1.5;
  font-weight: 400;
}

.text-caption {
  font-family: var(--font-body);
  font-size: 0.75rem;
  line-height: 1.4;
  font-weight: 400;
}

.text-mono {
  font-family: var(--font-mono);
  font-size: 0.875rem;
  line-height: 1.5;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
```

---

## Spacing System

Base unit: 4px

| Token | Value | Usage |
|-------|-------|-------|
| `space-0` | 0 | - |
| `space-1` | 4px | Tight spacing, icon padding |
| `space-2` | 8px | Inline element spacing |
| `space-3` | 12px | Small component padding |
| `space-4` | 16px | Standard padding |
| `space-5` | 20px | Medium spacing |
| `space-6` | 24px | Section spacing |
| `space-8` | 32px | Large section gaps |
| `space-10` | 40px | Page section margins |
| `space-12` | 48px | Major section breaks |
| `space-16` | 64px | Page margins |

---

## Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `radius-none` | 0 | - |
| `radius-sm` | 4px | Tags, small elements |
| `radius-md` | 8px | Buttons, inputs, cards |
| `radius-lg` | 12px | Modals, large cards |
| `radius-xl` | 16px | Large containers |
| `radius-full` | 9999px | Pills, avatars |

---

## Animation & Transitions

### Duration Scale

| Token | Value | Usage |
|-------|-------|-------|
| `duration-fast` | 100ms | Hover states, micro-interactions |
| `duration-normal` | 200ms | Standard transitions, card flip |
| `duration-slow` | 300ms | Modal open/close, page transitions |

### Easing Functions

```css
:root {
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);      /* Fast start, slow end */
  --ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);   /* Balanced */
  --ease-spring: cubic-bezier(0.175, 0.885, 0.32, 1.275); /* Slight overshoot */
}
```

### Card Flip Animation

```css
.card-container {
  perspective: 1000px;
}

.card {
  transform-style: preserve-3d;
  transition: transform var(--duration-normal) var(--ease-out);
}

.card.flipped {
  transform: rotateY(180deg);
}

.card-front,
.card-back {
  backface-visibility: hidden;
  position: absolute;
  inset: 0;
}

.card-back {
  transform: rotateY(180deg);
}
```

---

## Component Specifications

### Buttons

#### Primary Button
```css
.btn-primary {
  background: var(--brand-primary);
  color: var(--text-inverse);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  font-weight: 500;
  font-size: 0.875rem;
  transition: background var(--duration-fast) var(--ease-out);
}

.btn-primary:hover {
  background: var(--brand-primary-hover);
}

.btn-primary:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: 2px;
}
```

#### Secondary Button
```css
.btn-secondary {
  background: transparent;
  color: var(--text-primary);
  border: 1px solid var(--border-primary);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  font-weight: 500;
  font-size: 0.875rem;
}

.btn-secondary:hover {
  background: var(--bg-hover);
}
```

#### Rating Buttons
```css
.btn-rating {
  padding: var(--space-3) var(--space-5);
  border-radius: var(--radius-md);
  font-weight: 600;
  font-size: 0.875rem;
  min-width: 80px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
}

.btn-rating-again {
  background: var(--rating-again-bg);
  color: var(--rating-again);
  border: 1px solid var(--rating-again);
}

.btn-rating-hard {
  background: var(--rating-hard-bg);
  color: var(--rating-hard);
  border: 1px solid var(--rating-hard);
}

.btn-rating-good {
  background: var(--rating-good-bg);
  color: var(--rating-good);
  border: 1px solid var(--rating-good);
}

.btn-rating-easy {
  background: var(--rating-easy-bg);
  color: var(--rating-easy);
  border: 1px solid var(--rating-easy);
}

.btn-rating .interval {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 400;
  opacity: 0.8;
}
```

### Input Fields

```css
.input {
  background: var(--bg-primary);
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-md);
  padding: var(--space-3) var(--space-4);
  font-size: 0.875rem;
  color: var(--text-primary);
  transition: border-color var(--duration-fast) var(--ease-out);
}

.input:hover {
  border-color: var(--border-secondary);
}

.input:focus {
  outline: none;
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
}

.input::placeholder {
  color: var(--text-tertiary);
}
```

### Cards (Flashcard Display)

```css
.flashcard {
  background: var(--bg-primary);
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
  padding: var(--space-8);
  min-height: 300px;
  max-width: 600px;
  width: 100%;
}

.flashcard-label {
  font-size: 0.75rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-tertiary);
  margin-bottom: var(--space-4);
}

.flashcard-content {
  font-size: 1.25rem;
  line-height: 1.6;
  color: var(--text-primary);
}
```

### Deck Cards (Dashboard)

```css
.deck-card {
  background: var(--bg-primary);
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-md);
  padding: var(--space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-out);
}

.deck-card:hover {
  background: var(--bg-hover);
  border-color: var(--border-secondary);
}

.deck-card.has-due {
  border-left: 3px solid var(--brand-primary);
}

.deck-card-name {
  font-weight: 500;
  color: var(--text-primary);
}

.deck-card-counts {
  display: flex;
  gap: var(--space-3);
  font-family: var(--font-mono);
  font-size: 0.875rem;
}

.count-due {
  color: var(--state-review);
}

.count-new {
  color: var(--state-new);
}

.count-learning {
  color: var(--state-learning);
}
```

### Progress Bar

```css
.progress-bar {
  height: 4px;
  background: var(--bg-tertiary);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  background: var(--brand-primary);
  border-radius: var(--radius-full);
  transition: width var(--duration-normal) var(--ease-out);
}
```

### Tags

```css
.tag {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-2);
  background: var(--bg-tertiary);
  border-radius: var(--radius-sm);
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.tag-removable {
  padding-right: var(--space-1);
}

.tag-remove-btn {
  margin-left: var(--space-1);
  opacity: 0.6;
}

.tag-remove-btn:hover {
  opacity: 1;
}
```

### Modal

```css
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-6);
}

.modal {
  background: var(--bg-primary);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  max-width: 560px;
  width: 100%;
  max-height: 90vh;
  overflow: auto;
}

.modal-header {
  padding: var(--space-5) var(--space-6);
  border-bottom: 1px solid var(--border-primary);
}

.modal-body {
  padding: var(--space-6);
}

.modal-footer {
  padding: var(--space-4) var(--space-6);
  border-top: 1px solid var(--border-primary);
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
}
```

### Toast Notification

```css
.toast {
  position: fixed;
  top: var(--space-4);
  right: var(--space-4);
  background: var(--bg-primary);
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
  padding: var(--space-3) var(--space-4);
  display: flex;
  align-items: center;
  gap: var(--space-3);
  animation: toast-slide-in var(--duration-slow) var(--ease-out);
}

.toast-success {
  border-left: 3px solid var(--success);
}

.toast-error {
  border-left: 3px solid var(--error);
}

@keyframes toast-slide-in {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}
```

---

## Layout Specifications

### Page Layout

```css
.app-container {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 240px;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-primary);
  padding: var(--space-4);
}

.main-content {
  flex: 1;
  padding: var(--space-6) var(--space-8);
  max-width: 1200px;
}
```

### Dashboard Layout

```css
.dashboard {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: var(--space-8);
}

.deck-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.summary-panel {
  background: var(--bg-secondary);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
}
```

### Browser Layout (Three-Panel)

```css
.browser {
  display: grid;
  grid-template-columns: 240px 1fr 320px;
  height: calc(100vh - 60px); /* Account for header */
}

.browser-filters {
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-primary);
  padding: var(--space-4);
  overflow-y: auto;
}

.browser-list {
  overflow-y: auto;
}

.browser-preview {
  background: var(--bg-secondary);
  border-left: 1px solid var(--border-primary);
  padding: var(--space-4);
  overflow-y: auto;
}

/* Collapsed states */
.browser.filters-collapsed {
  grid-template-columns: 0 1fr 320px;
}

.browser.preview-collapsed {
  grid-template-columns: 240px 1fr 0;
}
```

### Review Session Layout

```css
.review-session {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: var(--space-8);
}

.review-progress {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  padding: var(--space-4) var(--space-6);
  background: var(--bg-primary);
  border-bottom: 1px solid var(--border-primary);
}

.review-card-area {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 640px;
}

.review-actions {
  padding: var(--space-6);
}

.rating-buttons {
  display: flex;
  gap: var(--space-3);
  justify-content: center;
}
```

---

## Keyboard Shortcut Display

```css
.kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 var(--space-2);
  background: var(--bg-tertiary);
  border: 1px solid var(--border-secondary);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--text-secondary);
}

.shortcut-hint {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: 0.75rem;
  color: var(--text-tertiary);
}
```

---

## Statistics Components

### Stat Card

```css
.stat-card {
  background: var(--bg-primary);
  border: 1px solid var(--border-primary);
  border-radius: var(--radius-md);
  padding: var(--space-4);
}

.stat-card-label {
  font-size: 0.75rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-tertiary);
  margin-bottom: var(--space-2);
}

.stat-card-value {
  font-family: var(--font-mono);
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.stat-card-trend {
  font-size: 0.75rem;
  margin-top: var(--space-1);
}

.stat-card-trend.positive {
  color: var(--success);
}

.stat-card-trend.negative {
  color: var(--error);
}
```

### Heatmap

```css
.heatmap {
  display: grid;
  grid-template-columns: repeat(52, 12px);
  grid-template-rows: repeat(7, 12px);
  gap: 2px;
}

.heatmap-cell {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  background: var(--bg-tertiary);
}

.heatmap-cell[data-level="1"] { background: #c6e48b; }
.heatmap-cell[data-level="2"] { background: #7bc96f; }
.heatmap-cell[data-level="3"] { background: #449945; }
.heatmap-cell[data-level="4"] { background: #196127; }

.dark .heatmap-cell[data-level="1"] { background: #0e4429; }
.dark .heatmap-cell[data-level="2"] { background: #006d32; }
.dark .heatmap-cell[data-level="3"] { background: #26a641; }
.dark .heatmap-cell[data-level="4"] { background: #39d353; }
```

---

## Responsive Breakpoints

```css
/* Mobile */
@media (max-width: 640px) {
  .sidebar { display: none; }
  .main-content { padding: var(--space-4); }
  .dashboard { grid-template-columns: 1fr; }
  .browser { grid-template-columns: 1fr; }
}

/* Tablet */
@media (max-width: 1024px) {
  .sidebar { width: 200px; }
  .dashboard { grid-template-columns: 1fr; }
  .browser { grid-template-columns: 200px 1fr; }
  .browser-preview { display: none; }
}

/* Desktop */
@media (min-width: 1025px) {
  /* Default styles apply */
}
```

---

## Tailwind CSS Configuration

Add these custom values to `tailwind.config.js`:

```javascript
module.exports = {
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#4F46E5',
          'primary-hover': '#4338CA',
          secondary: '#7C3AED',
        },
        rating: {
          again: '#EF4444',
          'again-bg': '#FEE2E2',
          hard: '#F59E0B',
          'hard-bg': '#FEF3C7',
          good: '#10B981',
          'good-bg': '#D1FAE5',
          easy: '#3B82F6',
          'easy-bg': '#DBEAFE',
        },
        state: {
          new: '#8B5CF6',
          learning: '#F59E0B',
          review: '#10B981',
          suspended: '#6B7280',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        body: ['IBM Plex Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['IBM Plex Mono', 'SF Mono', 'Consolas', 'monospace'],
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
      borderRadius: {
        'card': '12px',
      },
      transitionDuration: {
        'fast': '100ms',
        'normal': '200ms',
        'slow': '300ms',
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'spring': 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
      },
    },
  },
  darkMode: 'class',
}
```

---

## Accessibility Guidelines

1. **Color Contrast:** All text meets WCAG AA standards (4.5:1 for normal text, 3:1 for large text)
2. **Focus States:** All interactive elements have visible focus indicators
3. **Keyboard Navigation:** All functionality accessible via keyboard
4. **Screen Readers:** Use semantic HTML and ARIA labels where needed
5. **Motion:** Respect `prefers-reduced-motion` for animations

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```
