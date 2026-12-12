# Design system

## Concept

**An AI research lab's operating system.** The site opens on a calm desktop: a dotted grid, a slow neural-graph background, a status bar and a dock. Each section of the portfolio is an "app" in a window: About, Projects Explorer, AI Playground, Vision Lab, Certifications, Skills & Experience, Roadmap, Blog, Terminal, Contact and System. On phones the same apps open as full pages from a launcher. Recruiter Mode drops the metaphor and gives a fast, printable one-page summary.

Priorities, in order: **legibility, accessibility, speed, then delight.** Effects are subtle and optional; every animation has a reduced-motion path, and nothing important is conveyed by motion alone.

### About the reference sites
The brief listed five portfolio sites as inspiration. **They could not be opened from the build environment** (its network did not resolve them), so they were not studied directly. The design draws only on widely shared patterns of "OS-style" and interactive portfolios: windows, a dock, a command palette, a terminal and a recruiter fast path. **No branding, copy, imagery, code or other assets from those sites were used.** If you review them yourself and want specific ideas adopted, change the tokens and components described below.

## Tokens

Defined as CSS custom properties in `src/styles/index.css` and exposed to Tailwind v4 via `@theme` (`bg-surface`, `text-fg-muted` and so on). Dark mode is a **separately chosen palette**, not an automatic inversion.

| Token | Role |
| --- | --- |
| `bg`, `bg-elev` | Page background and raised chrome (top bar, dock) |
| `surface`, `surface-2` | Windows and cards; nested panels and hover states |
| `line`, `line-strong` | Hairlines and stronger borders |
| `fg`, `fg-muted`, `fg-subtle` | Primary, secondary and tertiary text |
| `accent` (+ `accent-soft`, `accent-fg`) | Primary actions, focus rings, "online" state (green) |
| `signal` (+ `signal-soft`) | Featured and attention (amber) |
| `danger` (+ `danger-soft`) | Errors and destructive actions |
| `info` | Links and informational accents (blue) |

### Measured contrast (WCAG 2.1)

Every text token meets **AA (≥ 4.5 : 1) on every surface** it can appear on. Numbers are computed from the token values, and axe checks the rendered pages in CI.

**Light**

| Text token | `bg` #f4f5f1 | `bg-elev` #eceee8 | `surface` #ffffff | `surface-2` #f3f5f2 |
|---|---:|---:|---:|---:|
| `fg` #0e1620 | 16.61 | 15.56 | 18.19 | 16.59 |
| `fg-muted` #4a5868 | 6.64 | 6.22 | 7.27 | 6.63 |
| `fg-subtle` #5f6b7a | 4.95 | 4.64 | 5.43 | 4.95 |
| `accent` #087a5a | 4.87 | 4.56 | 5.33 | 4.86 |
| `signal` #8a5a0f | 5.40 | 5.06 | 5.92 | 5.40 |
| `danger` #b42318 | 6.00 | 5.62 | 6.57 | 6.00 |
| `info` #1d5fb8 | 5.67 | 5.31 | 6.21 | 5.66 |

**Dark**

| Text token | `bg` #0a0e13 | `bg-elev` #0f141b | `surface` #131a23 | `surface-2` #1a2330 |
|---|---:|---:|---:|---:|
| `fg` #e7edf4 | 16.42 | 15.68 | 14.85 | 13.43 |
| `fg-muted` #9aa8b8 | 7.99 | 7.63 | 7.22 | 6.53 |
| `fg-subtle` #8797a9 | 6.48 | 6.19 | 5.86 | 5.30 |
| `accent` #34d3a0 | 10.11 | 9.66 | 9.14 | 8.27 |
| `signal` #f2b84b | 10.81 | 10.33 | 9.78 | 8.84 |
| `danger` #f87171 | 7.00 | 6.68 | 6.33 | 5.72 |
| `info` #7ab8ff | 9.33 | 8.91 | 8.44 | 7.63 |

Badge pairs (text on its own soft background), light / dark: accent 4.60 / 7.26, signal 5.19 / 7.58, danger 5.59 / 5.86. Button text on accent: 5.33 / 9.87.

If you change a colour, re-check these pairs. The quickest check is `npm run test:e2e -- tests/e2e/a11y.spec.ts`.

## Typography

| Use | Latin | Arabic |
| --- | --- | --- |
| UI and body | Inter (variable) | IBM Plex Sans Arabic |
| Headings | Space Grotesk (variable) | IBM Plex Sans Arabic |
| Code, terminal, labels | JetBrains Mono (variable) | n/a |

All fonts are self-hosted through `@fontsource`; there are no requests to font CDNs. When `lang="ar"`, the font stacks swap so Arabic text uses Plex first, and body line-height increases to 1.7 for readability. `.label-mono` (small uppercase mono with tracking) is the "system label" style used for section headers.

## Layout

- **Desktop mode from 1024 px:** draggable, resizable and maximisable windows, a dock, desktop widgets and the command palette (Ctrl/⌘ + K).
- **Below 1024 px:** a launcher grid and full-screen app pages with a back button.
- Content inside apps uses container queries (`@container`), so it adapts to the **window** width, not just the viewport.
- Radii: 8–12 px for controls, 16–20 px for windows and cards. Borders do most of the separation work; shadows are reserved for windows.

## Motion

- Framer Motion for windows, the dock and page transitions, with short durations.
- **Reduced motion:** a three-way preference in the System app (*System default / Reduce / Full*) feeds Framer Motion's `MotionConfig`. When motion is reduced, the boot sequence is skipped, the neural background is not animated, and Framer Motion drops transform and layout animations (simple opacity fades remain).
- The neural background also pauses whenever the tab is hidden.
- The boot sequence (about 1.3 s) plays once per session, can be skipped with any key or tap, and can be turned off entirely in Site settings.

## Bidirectional (RTL) rules

- `<html lang dir>` follows the chosen language; the choice is stored and applied before first paint (`public/boot-prefs.js`), so there is no flash.
- Use **logical** utilities only: `ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`, `border-s`. Never use `left`/`right` for layout.
- **LTR islands:** code, terminal output, file paths, URLs, emails, credential IDs and keyboard shortcuts are wrapped in `dir="ltr"`. Charts set `direction: ltr` on the SVG so axes read naturally.
- Arabic inputs in the admin are `dir="rtl" lang="ar"`; English inputs are `dir="ltr"`.
- Dates and numbers are formatted with `Intl` in the active locale.
- Directional icons (arrows, chevrons) flip in RTL (`rtl:-scale-x-100` / `rtl:rotate-180`).

## Accessibility checklist (enforced)

- Landmarks (`header`, `nav`, `main`) and a skip link; one `h1` per view; windows are labelled regions, and their title receives focus on open.
- Visible `:focus-visible` ring (2 px accent) on every interactive element. Dialogs trap and restore focus; Escape closes them.
- Icon-only buttons have accessible names, and visible labels are included in each button's accessible name.
- Images need alt text: the admin asks for it in both languages, and decorative images use `alt=""`.
- Forms: every input has a label; help and error text are tied to fields with `aria-describedby`, and invalid fields set `aria-invalid`.
- Colour is never the only signal: status badges include text, and chart values are available as a table.
- **Automated:** axe-core (WCAG 2.1 A/AA) runs on 14 public routes plus the admin sign-in page, in dark and light themes, on desktop and mobile, plus an Arabic RTL page, in CI.

## Components

`src/components/ui/`: `Button` (variants primary, secondary, outline, ghost, danger; sizes sm, md, lg, icon; plus `ButtonLink`, `ExternalButton`, `Spinner`), `Dialog`, `Form` (Field, Input, Textarea, Select, Switch, SearchInput, Segmented), `Toast`, `Primitives` (Badge, Card, SectionTitle, Chip, Kbd, EmptyState, LoadingState, ErrorState, Skeleton, QueryView), `Content` (bilingual text with fallback notice, media images) and `Markdown` (sanitised rendering).
