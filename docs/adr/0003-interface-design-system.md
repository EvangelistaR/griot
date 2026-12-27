# ADR 0003: Interface Design System

- **Status:** Accepted
- **Date:** 2026-12-27
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead

## Context

In addition to colors, reproducing the interface depends on consistent typography, dimensions, components, responsiveness, icons, and motion behavior. These details are currently implemented in the global styles and main page.

## Decision

Adopt the following principles and values as the visual baseline:

### Typography and language

- Document language: `pt-BR` by default; it follows the interface language selected as per [ADR 0010](./0010-bilingual-interface.md).
- Text and controls: **DM Sans**, regular weight 400; use weights 500–700 where specified by the component.
- Brand and headings: **Manrope**, weights 400–800.
- Use antialiased font smoothing; preserve the heading hierarchy and compact letter spacing.

### Layout

- Column layout with a minimum height of `100dvh`.
- Desktop top bar: `76px` high; at the `640px` breakpoint or below: `64px`.
- Welcome content: maximum width `780px`; active conversation area: maximum width `780px`.
- Initial composer: maximum width `680px`.
- Mobile breakpoint: `max-width: 640px`.
- On mobile, hide the new-conversation button text and the third suggestion card.

### Components and shape

- Cards and controls use subtle borders, light backgrounds, and restrained hover/focus states, using the palette in [ADR 0002](./0002-color-palette.md).
- Composer: `19px` border radius on desktop and `16px` on mobile; indicate focus with a border and shadow change.
- Suggestion cards: minimum height `40px` on desktop and `36px` on mobile; `12px` radius.
- Brand/main icon: violet gradient; interface icons use Lucide.
- Responses use Markdown with dedicated styles for headings, lists, links, quotes, code, and tables.

### Motion and accessibility

- Use short animations and transitions that are not required to understand a state.
- Respect `prefers-reduced-motion` by reducing animations and transitions.
- Keep accessible names on interactive controls and announce the sending state as a live update.

## Consequences

- Visual specs must describe states (initial, focus, hover, disabled, loading, and mobile), not just static appearance.
- Exact reference values are in the CSS and must be preserved for a faithful reproduction; this ADR records core rules and does not replace component-level visual specs.
- Adding a dark theme, new fonts, or a component library requires a new decision.

## Baseline reference

[globals.css](../../apps/web/src/app/globals.css), [layout.tsx](../../apps/web/src/app/layout.tsx), and [page.tsx](../../apps/web/src/app/page.tsx)
