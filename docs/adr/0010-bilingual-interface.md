# ADR 0010: Bilingual Interface (PT-BR and EN)

- **Status:** Accepted
- **Date:** 2026-12-27
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead

## Context

The Griot interface is written entirely in Brazilian Portuguese. [ADR 0003](./0003-interface-design-system.md) fixes the document language as `pt-BR`, [ADR 0004](./0004-homepage-and-suggestions.md) defines fixed Portuguese texts for the home page, and [ADR 0009](./0009-web-pwa.md) defines Portuguese labels for the installation flow.

The application must be usable in English as well, keeping Portuguese as the default. The language must be selectable from the top bar.

The API already instructs Copilot to answer in the language used by the person (`systemMessage` in `apps/api/src/chat/chat.service.ts`), so response language does not depend on this decision.

## Decision

### Languages and default

- Support exactly two interface languages: `pt-BR` and `en`.
- `pt-BR` is the default. Do not detect the language from `navigator.language` or `Accept-Language`.

### Language selector

- Add an accessible dropdown to the top bar, between the **Sessão local** indicator and the **Nova conversa** button, with a globe icon and the options **PT-BR** and **EN**.
- The **Instalar** call to action from [ADR 0009](./0009-web-pwa.md), when shown, stays next to **Nova conversa**.
- The control has an accessible name (**Idioma** / **Language**) in the current language, including when the mobile layout shows only the icon and the language code.
- Changing the selection takes effect immediately, without reloading the page.
- At viewport widths ≤ 640 px, keep **Sessão local** fully visible and non-interactive, matching the desktop status treatment.
- Move **Nova conversa**, **Idioma** and **Instalar** behind a kebab trigger (Lucide `EllipsisVertical`) on mobile. Activating it opens a right sidebar/dialog with Lucide icons for **Nova conversa** (`MessageCircle`), **Idioma** (`Globe`) and **Instalar** (`Download`). The items are plain sidebar rows, not bordered or filled button cards, and all item text and icons use `var(--accent-dark)`. This sidebar is session-only and is not persisted.

### Scope of translation

- Translate all interface text: top bar, welcome page, **Para começar** suggestions, composer placeholder and hints, streaming states, error messages, copy actions and feedback, the iOS installation dialog, `aria-label` and `title` attributes.
- Suggestion cards send their prompt in the language selected in the interface.
- The PWA manifest keeps the neutral name `Griot`; it is not localized.

### Mechanism

- Use typed dictionaries, one per language, with identical keys enforced by TypeScript, plus a React context/hook in the web app to read the current language and translate keys.
- Do not add an i18n library and do not use locale-based routes (such as `/en`). `start_url` and `scope` stay at `/`, as defined in ADR 0009.
- Keep `<html lang>` in sync with the selected language (initially `pt-BR`).

### Persistence

- Store only the language preference in the browser (`localStorage`, a single key). It is a UI preference, not conversation data, so it does not change the rules of [ADR 0007](./0007-conversation-lifecycle.md) and ADR 0009 about not persisting conversations.
- Without a stored preference, use `pt-BR`.

### Behavior during a conversation

- Changing the language only changes the interface. It does not translate messages already displayed, does not restart the Copilot session, and is not a new conversation.
- Copilot answers keep following the language of the user's question, not the interface language. The API contract does not change.
- Error messages produced by the web app are translated; free text returned by the API is shown as received.

## Alternatives considered

1. **Typed dictionaries plus context, no library — recommended.** Enough for two languages in a single-page app; no routing, PWA, or deployment changes.
2. **`next-intl` / `react-i18next` with locale routes.** Not selected: adds routing and build complexity that two languages do not justify.
3. **Automatic detection from the browser.** Not selected: the requirement is an explicit PT-BR default.
4. **Do not persist the preference.** Not selected: users would have to reselect the language on every reload.

## Consequences

- Every new user-facing string must exist in both dictionaries; a test checks key parity.
- Existing tests that look for Portuguese texts remain valid because PT-BR is the default; new tests must cover English, switching, `lang`, and persistence.
- The specs listed in the [specs README](../specs/README.md) that quote UI strings (004, 005, 006, 007, 009) need an updated convention and a new spec for the bilingual interface.
- A minimal browser persistence (language only) now exists. Adding more languages, locale routes, or localized API errors requires revisiting this ADR.
