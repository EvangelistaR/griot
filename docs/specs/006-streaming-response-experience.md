# Spec 006 — Streaming Response Experience

- **Status:** Implemented
- **ADRs:** [0006](../adr/0006-copilot-responses.md), [0003](../adr/0003-interface-design-system.md), [0001](../adr/0001-stack.md)
- **Code:** `apps/web/src/app/page.tsx` (`sendMessage`, message list, sending indicator), `globals.css`
- **Depends on:** [Spec 001](./001-chat-streaming-api.md) (SSE contract), [Spec 005](./005-prompt-composer.md)

## 1. Overview

The client sends each prompt to the API and renders the assistant answer incrementally from the SSE stream, with explicit states for waiting, generating, stopping and failing.

### Non-goals
- Retry/regenerate, editing prior messages, message persistence, citations or sources.

## 2. Functional requirements

| ID | Requirement |
| --- | --- |
| FR-006-01 | The client MUST `POST {API_URL}/chat` with `{ conversationId, prompt }`, where `API_URL` is `NEXT_PUBLIC_API_URL` (default `http://localhost:3001/api`), with an `AbortController` signal. |
| FR-006-02 | The client MUST parse the response body as an SSE stream: split on a blank line (`\n\n`), read the `data: ` line, `JSON.parse` it as a stream event, and handle events that span multiple network chunks. A trailing unterminated event in the buffer MUST be processed at end of stream. |
| FR-006-03 | Each `delta` with non-empty `content` MUST be appended to the current assistant message immediately. |
| FR-006-04 | An `error` event MUST end processing and render the failure state (FR-006-09) using the event's `message`. A `done` event needs no action beyond normal stream end. |
| FR-006-05 | An assistant message with no content MUST render a "thinking" state: three animated dots and the label `Pensando`. |
| FR-006-06 | While a request is active, a fixed indicator MUST show a spinner, the text `Gerando resposta`, and a stop button (`aria-label="Parar resposta"`); the indicator container MUST be an `aria-live="polite"` region. It MUST disappear when the request ends. |
| FR-006-07 | Activating stop MUST abort the request. The assistant message MUST then end with the text `*Resposta interrompida.*` (appended after a blank line if content exists, alone otherwise), and the app MUST return to the idle state. |
| FR-006-08 | Assistant messages MUST be headed by an avatar (sparkle), the name `Griot` and the label `com GitHub Copilot`. |
| FR-006-09 | On failure the assistant message content MUST be **replaced** by `**Não foi possível responder.** <message>`. Messages used: the event's `message`; for a non-OK HTTP status or missing body, `A API não está disponível. Verifique se o servidor está em execução.`; for a network `TypeError`/other error, the error's message, falling back to `Ocorreu um erro inesperado. Tente novamente.`; for a stream that ends with no delta, `O Copilot não retornou uma resposta. Tente novamente.` |
| FR-006-10 | A stream that ends without any `delta` MUST be treated as failure, never as an empty success. |
| FR-006-11 | After every update to the message list the view MUST scroll smoothly so the latest message is visible. |
| FR-006-12 | User messages MUST appear in a right-aligned bubble; assistant messages left-aligned (max widths per Spec 008). New messages animate in (220 ms) unless reduced motion is requested. |
| FR-006-13 | Unmounting the page MUST abort any active request. |
| FR-006-14 | The UI MUST NOT show citations, links or claims of web search that were not in the model's text; the footer disclaimers (Spec 004, FR-004-07) remain visible. |
| FR-006-15 | A transient notice (used for lifecycle and clipboard errors) MUST render as a `role="status"` message fixed near the bottom right, using the warning colors in Spec 008. |

## 3. States of one assistant message

```
empty (Pensando) --delta--> streaming (Markdown, no copy button)
streaming --done--> complete (copy button visible)
empty|streaming --error--> failed (content replaced by failure text)
empty|streaming --abort--> interrupted (partial content + "Resposta interrompida.")
```

Global sending state is true from send until the request settles; it disables the composer (Spec 005) and hides copy buttons (Spec 007).

## 4. Edge cases

- Partial content already received is **kept** on abort but **discarded** on error (replaced by the failure message). Partial content followed by a server error therefore shows only the error.
- An abort triggered by **Nova conversa** clears messages anyway (Spec 002), so the interrupted text is not visible.
- A late stream callback from an aborted request MUST NOT reset the sending state of a newer request (guarded by comparing controllers).
- Server-side limits (20 turns, busy, capacity, 120 s) arrive as `error` events and are displayed via FR-006-09.

## 5. Acceptance criteria

1. **Progressive render (FR-006-02, 03)** — *Given* a stream of three `delta` events, *then* the assistant message grows after each event, not only at the end.
2. **Chunk boundaries (FR-006-02)** — *Given* an event split across two network reads, *then* it is parsed once, correctly.
3. **Thinking (FR-006-05)** — *Given* a request sent but no delta yet, *then* `Pensando` and the dots are visible.
4. **Generating + stop (FR-006-06, 07)** — *When* stop is clicked mid-answer, *then* the stream aborts, partial text remains followed by `Resposta interrompida.`, the indicator disappears, and the composer is enabled again.
5. **API down (FR-006-09)** — *Given* the API is unreachable/non-OK, *then* the assistant bubble shows `Não foi possível responder.` plus the matching message, and the app stays usable.
6. **Server error event (FR-006-04, 09)** — *Given* `{"type":"error","message":"X"}`, *then* the bubble shows `Não foi possível responder. X`.
7. **Empty (FR-006-10)** — *Given* a stream with only `done`, *then* `O Copilot não retornou uma resposta. Tente novamente.` is shown.
8. **Authorship (FR-006-08)** — *Then* each assistant message shows `Griot` and `com GitHub Copilot`.
9. **Scroll (FR-006-11)** — *Given* a long answer, *then* the last text stays in view while streaming.
10. **Live region (FR-006-06)** — *Then* a screen reader is notified of `Gerando resposta` politely.

## 6. Open questions / known gaps

- Any non-OK response (including 400 validation) maps to the "API não está disponível" copy, which is misleading for 400s.
- The failure message prefix and `Resposta interrompida.` are Markdown strings rendered through the Markdown pipeline (Spec 007).
- Smooth scrolling runs on every message update (each delta), which can feel janky on very fast streams; consider throttling.
- ADR 0003 asks the "sending state announced as a live update"; only the stop indicator is a live region (the `Pensando` placeholder is not).
