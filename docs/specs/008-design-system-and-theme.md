# Spec 008 — Design System and Theme

- **Status:** Implemented
- **ADRs:** [0002](../adr/0002-color-palette.md), [0003](../adr/0003-interface-design-system.md)
- **Code:** `apps/web/src/app/globals.css`, `layout.tsx`, `page.tsx`

## 1. Overview

A single light theme with violet accents and neutral surfaces, shared by every screen. This spec is the cross-cutting visual contract; feature specs reference it for exact values. The full list of component-level hex values is in [ADR 0002](../adr/0002-color-palette.md) and `globals.css`, which remain the canonical source for pixel fidelity.

### Non-goals
- Dark mode, additional brand colors, new fonts or a component library (each requires a new ADR).

## 2. Functional requirements — tokens

| ID | Requirement |
| --- | --- |
| FR-008-01 | The following CSS custom properties MUST be defined on the root and used instead of per-component literals where they apply: |

| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#1b2330` | Primary text |
| `--muted` | `#7a8492` | Secondary text |
| `--line` | `#e9edf2` | Neutral borders |
| `--accent` | `#7165e8` | Primary action and highlight |
| `--accent-dark` | `#5d51d4` | Accent hover |
| `--surface` | `#ffffff` | Component surfaces |
| `--canvas` | `#fbfcfe` | Page background |

| ID | Requirement |
| --- | --- |
| FR-008-02 | Brand/hero mark MUST use the gradient `#978bff` → `#6e61e4` (at 58%) → `#4e48bb` with white content. |
| FR-008-03 | Interaction colors: hover `#cfcaf7` / `#d4cff5`; focus `#c8c2f3`; disabled send `#e9e8f4` background with `#a19bbd` icon. |
| FR-008-04 | State colors: session-indicator green `#6b9c83`; low character counter amber `#ba7555`; notice text `#986247` on `#fffaf7` with border `#f0d6c8`; thinking dots `#9388e8`. |
| FR-008-05 | Shadows/transparencies MUST use the ADR 0002 values (`#7165e833`, `#7568e533`, `#7165e81a`, `#252d3b0a`, `#252d3b08`, `#252d3b0b`, `#fbfcfe00`). |
| FR-008-06 | No dark theme or `prefers-color-scheme` variant MUST be introduced. |

## 3. Functional requirements — typography

| ID | Requirement |
| --- | --- |
| FR-008-10 | Body text and controls MUST use **DM Sans** (weights 400/500/600/700, normal weight 400). |
| FR-008-11 | Brand name and headings MUST use **Manrope** (weights 400–800). |
| FR-008-12 | Fonts are loaded from Google Fonts with `display=swap`; fallback `sans-serif`. Code uses `ui-monospace, SFMono-Regular, Menlo, monospace`. |
| FR-008-13 | Font smoothing MUST be antialiased; heading letter-spacing is tight (negative), line-height compact (≈ 1.18 for `h1`). |
| FR-008-14 | `<html lang="pt-BR">`. |

## 4. Functional requirements — layout and components

| ID | Requirement |
| --- | --- |
| FR-008-20 | The app shell MUST be a column with `min-height: 100dvh`. |
| FR-008-21 | Top bar height: **76 px** (desktop), **64 px** (≤ 640 px). |
| FR-008-22 | Welcome content and active conversation area: max width **780 px**. Initial composer: max width **680 px**. |
| FR-008-23 | Mobile breakpoint: `max-width: 640px` (the only breakpoint). |
| FR-008-24 | Composer: border radius **19 px** desktop / **16 px** mobile; focus shown by border and shadow change (`.composer:focus-within`), never by removing the outline without replacement. |
| FR-008-25 | Suggestion cards: min height **40 px** desktop / **36 px** mobile, radius **12 px**; hover/focus subtle. |
| FR-008-26 | Interface icons MUST come from `lucide-react` (sparkles, ellipsis-vertical for the mobile kebab trigger, message-circle for **Nova conversa**, shield-check for **Sessão local**, globe for **Idioma**, download for **Instalar**, arrow-up, copy, check, loader-circle, x, github, chevron-down). Suggestion cards use text glyphs `✦`, `⌘`, `↗`. |
| FR-008-27 | User bubble: max width `min(82%, 560px)` desktop, `90%` mobile; wraps long words (`overflow-wrap: anywhere`). |
| FR-008-28 | Footer note and sending indicator use the small sizes defined in `globals.css` (≈ 10 px, 9 px mobile). |
| FR-008-29 | Mobile: **Sessão local** remains fully visible and is non-interactive; **Nova conversa**, **Idioma** and **Instalar** are grouped behind a kebab trigger (EllipsisVertical) that opens a right sidebar, with icons visible on every action and no button/card border or fill on the items. Sidebar item text and icons MUST use `var(--accent-dark)`; the third suggestion is hidden and welcome width is `calc(100% - 34px)`. |

## 5. Motion and accessibility

| ID | Requirement |
| --- | --- |
| FR-008-30 | Animations are short and decorative: message appear (220 ms, 7 px rise), thinking pulse, spinner (1.2 s). Meaning MUST NOT depend on animation. |
| FR-008-31 | With `prefers-reduced-motion: reduce`, all animations/transitions MUST be effectively disabled (≈ 0.01 ms, single iteration) and smooth scrolling off. |
| FR-008-32 | At the mobile breakpoint, the composer textarea MUST use a font size of at least 16 px so focusing it does not trigger automatic page zoom on iOS. |
| NFR-008-01 | Every actionable control MUST have an accessible name (visible text or `aria-label`). |
| NFR-008-02 | The sending indicator is an `aria-live="polite"` region; the notice has `role="status"`. |
| NFR-008-03 | Text color pairs SHOULD meet WCAG AA contrast for body-size text. |

## 6. Component states a faithful implementation must show

Initial, hover, focus, disabled, loading (thinking / generating) and mobile for: top bar controls, composer, send button, suggestion card, copy button, stop button, notice.

## 7. Acceptance criteria

1. **Tokens (FR-008-01)** — *Then* computed `:root` custom properties equal the table.
2. **Fonts (FR-008-10, 11)** — *Then* body computed font is DM Sans and `h1`/brand is Manrope.
3. **Dimensions (FR-008-21, 22, 24)** — *Then* top bar is 76 px at 1280 px width and 64 px at 390 px; composer radius is 19 px / 16 px.
4. **Reduced motion (FR-008-31)** — *Given* the OS setting, *then* the message appear animation does not run and scrolling is instantaneous.
5. **Visual regression** — Screenshots of welcome and conversation states at 1280 px and 390 px match the baseline.
6. **No dark mode (FR-008-06)** — *Given* the OS is in dark mode, *then* the app remains light.
7. **Mobile focus** — *Given* iOS Safari or the installed app at mobile width, *when* the user taps **Nova conversa** and the composer receives focus, *then* the page remains at its default zoom and the top-bar controls remain visible.

## 8. Open questions / known gaps

- Many literal hex values in `globals.css` are not tokenized; ADR 0002 lists them but the spec only requires the 7 tokens plus the state colors above. Decide whether to tokenize more.
- Fonts are fetched from Google Fonts at runtime via CSS `@import`; this adds a third-party request and flash of fallback text (compare with `next/font`). Not covered by an ADR.
- No explicit `:focus-visible` styles exist for the copy, stop, suggestion and send buttons beyond browser defaults.
- The older ADR 0003 mobile note about hiding **Nova conversa** text and the prior CSS behavior hiding **Sessão local** are superseded for the current mobile menu: the status text remains fully visible and the actions stay in a sidebar.
