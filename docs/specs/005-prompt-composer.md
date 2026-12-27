# Spec 005 — Prompt Composer

- **Status:** Implemented
- **ADRs:** [0005](../adr/0005-prompt-composition-and-submission.md), [0003](../adr/0003-interface-design-system.md)
- **Code:** `apps/web/src/app/page.tsx` (`ChatComposer`, `sendMessage`, `onPromptChange`, `handleKeyDown`), `apps/api/src/chat/chat.dto.ts`, `globals.css`

## 1. Overview

The composer is the text entry used on the welcome page and docked at the bottom of the conversation view. It supports multi-line free text, keyboard sending and length feedback.

### Non-goals
- Attachments, voice input, slash commands, prompt history, drafts persistence.

## 2. Functional requirements

| ID | Requirement |
| --- | --- |
| FR-005-01 | The composer MUST be a form with a single `textarea` (accessible name `Sua mensagem`, placeholder `Pergunte qualquer coisa...`, initially 1 row) and a submit button (accessible name `Enviar mensagem`, arrow-up icon). |
| FR-005-02 | The textarea MUST grow with its content up to **180 px**; beyond that it MUST scroll internally. After a send it MUST shrink back to a single row. |
| FR-005-03 | The textarea MUST enforce a maximum of **4,000** characters (`maxLength`). |
| FR-005-04 | When the textarea is empty, the helper text MUST read `Shift + Enter para pular linha`. When it has text, it MUST read `<remaining> caracteres` where `remaining = 4000 − length`. |
| FR-005-05 | When `remaining < 300` the counter MUST switch to the "low" (attention) style (amber `#ba7555`, see Spec 008). At exactly 300 it is still normal. |
| FR-005-06 | **Enter** MUST send; **Shift+Enter** MUST insert a line break and not send. Submitting the form via the button MUST behave like Enter. |
| FR-005-07 | The message sent MUST be the text trimmed of leading/trailing whitespace; if empty after trimming, nothing MUST be sent and no message created. |
| FR-005-08 | The submit button MUST be disabled when the trimmed text is empty or a response is in progress. |
| FR-005-09 | While a response is in progress, the textarea and the button MUST be disabled. |
| FR-005-10 | A second send MUST be impossible while a request is active, including rapid repeated Enter presses or suggestion clicks (guard by an synchronous ref, not only by React state). |
| FR-005-11 | On send, the user message MUST be appended immediately, followed by an empty assistant message (which renders as "Pensando", Spec 006); the textarea MUST be cleared. |
| FR-005-12 | When the request finishes (success, error or abort of the *current* request), focus MUST return to the textarea. |
| FR-005-13 | The same limits MUST be enforced by the API (Spec 001, FR-001-03); the UI limit is a convenience, not the guarantee. |
| FR-005-14 | The composer MUST appear centered in the welcome state (max 680 px) and anchored at the bottom of the conversation area (in the dock) once messages exist, keeping the same state (text, focus) across the transition when possible. |

## 3. States

| State | Textarea | Button | Helper |
| --- | --- | --- | --- |
| Idle, empty | enabled | disabled | `Shift + Enter para pular linha` |
| Idle, typing | enabled | enabled (if trimmed non-empty) | `N caracteres` |
| Idle, whitespace only | enabled | disabled | `N caracteres` |
| Low remaining (<300) | enabled | per above | counter in attention style |
| Sending | disabled | disabled | unchanged |

Focus: visible via border color and shadow change (Spec 008). Hover/disabled colors per Spec 008.

## 4. Edge cases

- Pasting more than 4,000 characters is truncated by `maxLength`.
- Characters are counted as UTF-16 code units by the browser, while the API counts string length the same way; emoji (2 units) therefore consume 2.
- Text that is only line breaks is treated as empty.
- Internal whitespace and line breaks are preserved when sending.

## 5. Acceptance criteria

1. **Enter sends (FR-005-06, 11)** — *Given* text "Olá", *when* Enter is pressed, *then* a user bubble `Olá` and a "Pensando" assistant placeholder appear and the textarea is empty and disabled.
2. **Shift+Enter (FR-005-06)** — *When* Shift+Enter is pressed, *then* a newline is inserted and nothing is sent.
3. **Trim (FR-005-07)** — *Given* `"  oi  "`, *then* the request body prompt is `"oi"`.
4. **Empty (FR-005-07, 08)** — *Given* only spaces, *then* the button is disabled and Enter sends nothing.
5. **Counter (FR-005-04, 05)** — *Given* 3,701 characters, *then* the helper shows `299 caracteres` in attention style; *given* 3,700, `300 caracteres` in normal style.
6. **Limit (FR-005-03)** — *Then* the 4,001st character cannot be typed.
7. **Growth (FR-005-02)** — *Given* 10 lines, *then* the textarea height is 180 px with an internal scrollbar.
8. **Single flight (FR-005-10)** — *Given* two Enter presses within the same tick, *then* exactly one POST is made.
9. **Focus (FR-005-12)** — *When* the stream ends, *then* `document.activeElement` is the textarea.

## 6. Open questions / known gaps

- When a response is aborted via **Nova conversa**, the `finally` block does not refocus (focus is set by `startNewConversation` instead); behavior is equivalent but split across two code paths.
- The helper text replaces the shortcut hint as soon as there is any text, so the Shift+Enter hint disappears while typing.
