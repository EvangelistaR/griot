# Spec 001 — Chat Streaming API

- **Status:** Implemented
- **ADRs:** [0001](../adr/0001-stack.md), [0005](../adr/0005-prompt-composition-and-submission.md), [0006](../adr/0006-copilot-responses.md)
- **Code:** `apps/api/src/chat/chat.controller.ts`, `chat.service.ts`, `chat.dto.ts`, `apps/api/src/main.ts`

## 1. Overview

`POST /api/chat` accepts one user prompt for a conversation and streams the assistant's answer as Server-Sent Events (SSE). Answers are generated exclusively by a GitHub Copilot session managed by the API (session lifecycle: see [Spec 002](./002-conversation-session-lifecycle.md)).

### Goals
- Deliver answer fragments to the client as soon as Copilot produces them.
- Enforce input validation and usage limits on the server, independent of the UI.
- Fail explicitly, with a user-presentable message, never faking success.

### Non-goals
- Web search, citations, tool use (the Copilot session is created with no tools).
- Authentication/authorization of API callers; conversation history retrieval.

## 2. User stories

- As a user, I see the answer appear progressively so the chat feels responsive.
- As an operator, I want limits enforced server-side so a misbehaving client cannot burn Copilot quota.

## 3. Functional requirements

| ID | Requirement |
| --- | --- |
| FR-001-01 | The API MUST expose `POST /api/chat` (global prefix `api`) with a JSON body `{ conversationId: string, prompt: string }`. |
| FR-001-02 | `conversationId` MUST match `^[a-zA-Z0-9_-]{16,64}$`. |
| FR-001-03 | `prompt` MUST be a string of 1 to 4,000 characters. |
| FR-001-04 | Requests with unknown properties, or failing validation, MUST be rejected (`whitelist` + `forbidNonWhitelisted`) with HTTP 400 before any Copilot call. |
| FR-001-05 | On a valid request the response MUST be HTTP 200 with headers `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, `X-Accel-Buffering: no`, and headers MUST be flushed immediately. |
| FR-001-06 | The prompt MUST be trimmed server-side; a prompt that is empty after trimming MUST yield an `error` event with `Digite uma mensagem para continuar.` and end the stream. |
| FR-001-07 | Each Copilot `assistant.message_delta` event from the main agent (no `agentId`) MUST be forwarded as a `delta` event, in order, without waiting for the full answer. Sub-agent deltas MUST NOT be forwarded. |
| FR-001-08 | When the answer completes with non-empty content, the API MUST increment the conversation turn counter and emit a single `done` event, then end the stream. |
| FR-001-09 | If Copilot completes without content, the API MUST emit an `error` event (the generic Copilot message, see §5) and MUST NOT count the turn. |
| FR-001-10 | A conversation MUST accept at most **20** successful turns. The 21st prompt MUST yield `error`: `Esta conversa chegou ao limite de 20 perguntas. Inicie uma nova conversa.` |
| FR-001-11 | A conversation MUST process one prompt at a time. A prompt sent while another is in flight for the same `conversationId` MUST yield `error`: `Aguarde a resposta atual antes de enviar outra mensagem.` and MUST NOT disturb the in-flight answer. |
| FR-001-12 | The API MUST wait at most **120,000 ms** for the Copilot answer. |
| FR-001-13 | If the client disconnects before the stream finishes, the API MUST abort the in-flight Copilot request, stop writing, and MUST NOT log it as a Copilot failure. |
| FR-001-14 | The Copilot session MUST be created with: model per Spec 003 selection rules, no tools (`availableTools: []`), streaming enabled, and an appended system message instructing: answer in the user's language, be direct and concise, no real-time web access. |
| FR-001-15 | CORS MUST allow only origins `http://localhost:3000` and `http://127.0.0.1:3000`. |

## 4. Contract

### Request
```http
POST /api/chat
Content-Type: application/json

{ "conversationId": "3f9c1e0a-7b2d-4c55-9a10-0d5e6f7a8b9c", "prompt": "Responda apenas OK" }
```

### SSE stream
Each event is one line `data: <JSON>` followed by a blank line (`\n\n`).

| Event | Shape | Meaning |
| --- | --- | --- |
| `delta` | `{ "type": "delta", "content": string }` | A fragment to append to the assistant message. |
| `done` | `{ "type": "done" }` | Answer complete. Terminal. |
| `error` | `{ "type": "error", "message": string }` | Failure; `message` is user-presentable (pt-BR). Terminal. |

A well-formed stream is `delta* done` or `delta* error`. Exactly one terminal event is sent, and then the response ends. `error` MAY follow zero or more `delta` events.

## 5. Error handling

Errors are delivered as `error` events on an HTTP 200 stream (except validation → 400). Message mapping, evaluated against the underlying failure:

| Condition | User-facing message |
| --- | --- |
| Failure text matches `/not signed in/i` | `O container da API não encontrou uma sessão GitHub. Rode o login do gh neste diretório, reinicie a API e tente novamente.` |
| Failure matches `Model ".*" is not available` or configured-model-unavailable | `O modelo configurado não está disponível. Consulte /api/chat/status para ver os modelos liberados para esta conta.` |
| Server at capacity with no idle session to evict | `O servidor está ocupado. Tente novamente em alguns instantes.` (see Spec 002) |
| Any other failure, including timeout and empty answer | `Não foi possível obter uma resposta do GitHub Copilot. Verifique sua autenticação e tente novamente.` |

- Failures MUST be logged server-side (except client-disconnect aborts). Error details beyond the mapped messages MUST NOT be sent to the client.
- After any outcome the conversation's `busy` flag MUST be cleared and the event subscription released.

## 6. Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-001-01 | The API MUST listen on `API_HOST` (default `127.0.0.1`) and `API_PORT` (default `3001`). |
| NFR-001-02 | Prompts and answers MUST NOT be logged or persisted by the API beyond what the Copilot SDK keeps in `COPILOT_HOME` for a live session. |
| NFR-001-03 | No API key is accepted or required; authentication is the logged-in GitHub user of the environment. |

## 7. Acceptance criteria

1. **Streaming (FR-001-05, 07, 08)** — *Given* an authenticated environment, *when* a valid prompt is POSTed, *then* the response is 200 `text/event-stream`, one or more `delta` events arrive before the answer is complete, and exactly one `done` event closes the stream.
2. **Validation (FR-001-02..04)** — *Given* `conversationId: "short"`, or a 4,001-char prompt, or an extra field, *when* POSTed, *then* the API returns 400 and does not call Copilot.
3. **Empty after trim (FR-001-06)** — *Given* `prompt: "   "` (passes DTO length), *when* POSTed, *then* an `error` event with `Digite uma mensagem para continuar.` is the only event.
4. **Turn limit (FR-001-10)** — *Given* 20 completed turns, *when* a 21st prompt is sent, *then* the limit `error` is emitted and no Copilot call is made.
5. **Busy (FR-001-11)** — *Given* a turn in progress, *when* a second POST arrives for the same `conversationId`, *then* it receives the "Aguarde…" `error`, and the first stream is unaffected.
6. **Disconnect (FR-001-13)** — *Given* a streaming answer, *when* the client aborts the connection, *then* the Copilot request is aborted and the conversation becomes available again without an error log.
7. **Failure mapping (§5)** — *Given* no GitHub login, *then* the `sessão GitHub` message is emitted; *given* an unlisted `COPILOT_MODEL`, *then* the model-unavailable message is emitted.
8. **CORS (FR-001-15)** — *Given* an `Origin` other than the two allowed, *then* no `Access-Control-Allow-Origin` header is returned.

## 8. Open questions / known gaps

- The 120 s timeout surfaces as the generic Copilot message; there is no timeout-specific copy.
- A turn counts only when an answer completes successfully; aborted or failed turns do not consume the 20-turn budget. Confirm this is intended.
- Validation failures return Nest's default 400 JSON, not an SSE `error` event; the web client currently shows the generic API-unavailable message for any non-OK response (see Spec 006).
- `conversationId` is client-generated with no ownership check; acceptable only for the localhost prototype.
