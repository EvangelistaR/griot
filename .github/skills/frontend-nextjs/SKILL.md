---
name: frontend-nextjs
description: Implements and verifies Next.js, React, responsive UI, accessibility, PWA, and typed bilingual interface behavior.
---

# Frontend Next.js

Apply this skill when changing `apps/web/`.

## Repository conventions

- Inspect existing components and tests before introducing helpers or abstractions.
- Follow specs 003, 008, 009, and 011 for design, PWA, and bilingual behavior.
- Keep free-text API responses unchanged and localize only web-interface strings.
- Keep message and conversation state independent from interface preferences.

## UI quality checklist

- Semantic HTML and accessible names.
- Keyboard focus, open, choose, and close behavior.
- Visible focus and reduced-motion support.
- Responsive touch targets.
- No layout or behavior regression between language variants.
- No new network request for language-only state changes.

## Validation

- Run `npm test --workspace @griot/web`.
- Run `npm run build --workspace @griot/web` for client and server compilation.
- Run repository lint for changed TypeScript or React files.
