# ADR 0008: Message Formatting and Actions

- **Status:** Accepted
- **Date:** 2026-12-27
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead

## Context

Assistant messages may contain Markdown and code. The current interface lets users copy a generated response without adding controls to user messages.

## Decision

- Render assistant responses as Markdown with GitHub Flavored Markdown support.
- Style headings, paragraphs, lists, links, quotes, inline code, code blocks, and tables.
- Show the **Copiar resposta** action after generation completes.
- Copy the response content to the clipboard and confirm the action for `1.5` seconds with a check icon.
- If the clipboard is unavailable, show an error notice.
- Display user messages as literal text, preserving line breaks; do not parse them as Markdown.

## Consequences

- Assistant output remains readable for both prose and code.
- Copy controls are not shown while a response is still being generated.
- Copy failures are reported explicitly and do not alter conversation content.

## Baseline reference

[page.tsx](../../apps/web/src/app/page.tsx) and [globals.css](../../apps/web/src/app/globals.css)
