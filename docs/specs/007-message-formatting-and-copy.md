# Spec 007 — Message Formatting and Copy

- **Status:** Implemented
- **ADRs:** [0008](../adr/0008-message-formatting-and-actions.md), [0003](../adr/0003-interface-design-system.md)
- **Code:** `apps/web/src/app/page.tsx` (message rendering, `copyMessage`), `globals.css` (`.markdown-content`, `.copy-button`, `.user-bubble`); libraries `react-markdown`, `remark-gfm`, `lucide-react`

## 1. Overview

Assistant answers are rendered as GitHub Flavored Markdown; user messages are shown literally. Completed assistant answers offer a **Copiar resposta** action.

### Non-goals
- Syntax highlighting, math/diagram rendering, per-code-block copy, message editing/deleting, actions on user messages, raw HTML rendering.

## 2. Functional requirements — rendering

| ID | Requirement |
| --- | --- |
| FR-007-01 | Assistant content MUST be rendered with a Markdown renderer with GFM support (tables, strikethrough, task lists, autolinks). |
| FR-007-02 | Styles MUST exist for headings, paragraphs, ordered/unordered lists, links, blockquotes, inline code, fenced code blocks (monospace, horizontally scrollable) and tables. |
| FR-007-03 | Raw HTML inside answers MUST NOT be rendered as HTML (default renderer behavior; no `rehype-raw`). |
| FR-007-04 | Rendering MUST work incrementally on partial Markdown during streaming without crashing; the final render MUST reflect the complete text. |
| FR-007-05 | User messages MUST be rendered as plain text inside a bubble with line breaks preserved (`white-space: pre-wrap` or equivalent), and MUST NOT be interpreted as Markdown or HTML. |
| FR-007-06 | Error and interruption texts (Spec 006) use the same Markdown pipeline as answers. |

## 3. Functional requirements — copy

| ID | Requirement |
| --- | --- |
| FR-007-10 | A **Copiar resposta** icon button (`aria-label` and `title` `Copiar resposta`) MUST appear on an assistant message that has content, only when no response is being generated. |
| FR-007-11 | While any response is being generated, no copy button MUST be shown. |
| FR-007-12 | Activating it MUST write the message's raw content (the Markdown source as received, not the rendered text) to the clipboard via `navigator.clipboard.writeText`. |
| FR-007-13 | On success the icon MUST change from "copy" to "check" for **1.5 s** on that message only, then revert. |
| FR-007-14 | On failure (API unavailable or permission denied) the app MUST show the notice `Não foi possível copiar a resposta para a área de transferência.` and MUST NOT change the conversation. |
| FR-007-15 | User messages MUST NOT have copy or other controls. |

## 4. Edge cases

- The copy button also appears on failed/interrupted assistant messages (they have content); the copied text is that content.
- Empty assistant messages (Pensando) have no button.
- `navigator.clipboard` requires a secure context (HTTPS or localhost).
- Long unbroken text/links MUST NOT overflow the message column horizontally; code blocks and tables scroll inside their own container.

## 5. Accessibility

| ID | Requirement |
| --- | --- |
| NFR-007-01 | The copy button MUST be keyboard-focusable, show a visible focus indicator, and have a ≥ 24 px hit target (baseline: 30×29 px; the focus indicator currently relies on browser defaults). |
| NFR-007-02 | Link text in answers MUST be distinguishable from body text by color (`#6559d0`) and underline (offset 2 px), not by hover only. |

## 6. Acceptance criteria

1. **Markdown (FR-007-01, 02)** — *Given* an answer with a heading, a list, a table and a fenced code block, *then* each is rendered with styles, and the table is a real `<table>`.
2. **HTML safety (FR-007-03)** — *Given* an answer containing `<script>alert(1)</script>`, *then* no script executes and the tag is not injected as DOM.
3. **User literal (FR-007-05)** — *Given* a user prompt `**negrito**\nlinha 2`, *then* the bubble shows the asterisks literally and two lines.
4. **Copy visibility (FR-007-10, 11)** — *Then* the button is absent during streaming and present after completion.
5. **Copy content (FR-007-12, 13)** — *When* clicked, *then* the clipboard contains the raw Markdown, the icon is a check for 1.5 s, then returns to copy.
6. **Copy failure (FR-007-14)** — *Given* clipboard permission denied, *then* the notice appears and messages are unchanged.
7. **No user actions (FR-007-15)** — *Then* hovering a user bubble shows no controls.

## 7. Open questions / known gaps

- Timers for the 1.5 s reset are not cleared on unmount/new copy; copying two messages quickly clears the state of the earlier one at the earlier timer's expiry.
- The notice (`session-notice`) has no auto-dismiss; it persists until replaced or reload (shared with Spec 002/006). Define a dismissal rule.
- The global `isSending` flag hides copy buttons on *all* messages during generation, not just the one being generated (matches ADR wording "após o término da geração").
