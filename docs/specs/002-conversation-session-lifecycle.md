# Spec 002 — Conversation and Session Lifecycle

- **Status:** Implemented
- **ADRs:** [0007](../adr/0007-conversation-lifecycle.md), [0006](../adr/0006-copilot-responses.md)
- **Code:** `apps/api/src/chat/chat.service.ts` (`getConversation`, `createConversation`, `evictOldestConversation`, `removeConversation`, `disposeSession`, `onModuleDestroy`), `chat.controller.ts` (`DELETE`), `apps/web/src/app/page.tsx` (`sendMessage`, `startNewConversation`)

## 1. Overview

A conversation is one Copilot session on the API, identified by a client-generated id, plus the message list held in page state. There is no persistent history. The user can start over with **Nova conversa**, which also asks the API to dispose of the previous session.

### Goals
- Keep multi-turn context within a conversation (one Copilot session per conversation).
- Bound resource use (20 turns per conversation, 25 active conversations).
- Remove local Copilot session data when a conversation ends or the server shuts down gracefully.

### Non-goals
- Persisting or restoring conversations across reloads/devices; conversation lists; renaming; export.
- Guaranteeing deletion after an abrupt crash (the SDK may leave local data in `COPILOT_HOME`).

## 2. User stories

- As a user, I click **Nova conversa** to start fresh, and the previous context is gone.
- As an operator, I expect old sessions to be released so the server never exceeds its capacity.

## 3. Functional requirements — client

| ID | Requirement |
| --- | --- |
| FR-002-01 | The client MUST generate a random id (`crypto.randomUUID()`) on the first message of a conversation and reuse it for all following prompts until a new conversation starts. |
| FR-002-02 | Messages and the conversation id MUST live only in page state; reloading the page MUST lose them. Nothing is written to `localStorage`, `sessionStorage`, IndexedDB or cookies. |
| FR-002-03 | **Nova conversa** MUST: abort any in-flight request, clear messages and the composer text, clear the conversation id, reset the sending state, and focus the composer. |
| FR-002-04 | If a conversation id existed, **Nova conversa** MUST send `DELETE /api/chat/{id}` for it. |
| FR-002-05 | If the DELETE returns a non-2xx status, the client MUST show the notice `Não foi possível remover a sessão local anterior.`; if the request fails to connect, `Não foi possível conectar à API para remover a sessão anterior.` Neither MUST block starting the new conversation. |
| FR-002-06 | After **Nova conversa** with no prior id (empty state) no network request MUST be made. |
| FR-002-07 | The next message after **Nova conversa** MUST use a new id. |

## 4. Functional requirements — server

| ID | Requirement |
| --- | --- |
| FR-002-10 | The API MUST create a Copilot session lazily on the first prompt for an unknown `conversationId` and keep it in an in-memory map keyed by id. |
| FR-002-11 | Concurrent first requests for the same id MUST share one session creation (no duplicate sessions). |
| FR-002-12 | The API MUST allow at most **25** active conversations. Before creating a session beyond that, it MUST dispose of the first non-busy conversation (oldest in map insertion order). |
| FR-002-13 | If the cap is reached and every conversation is busy, the request MUST fail with `O servidor está ocupado. Tente novamente em alguns instantes.` |
| FR-002-14 | `DELETE /api/chat/:conversationId` MUST return **204** whether or not the conversation exists (idempotent). |
| FR-002-15 | Deleting an idle conversation MUST remove it from the map, disconnect the session and delete its local Copilot history. |
| FR-002-16 | Deleting a busy conversation MUST abort the in-flight answer and mark it to be discarded; the session MUST be disposed as soon as the in-flight request finishes. |
| FR-002-17 | If the request's connection is already gone when a newly created session becomes available, the session MUST be disposed and not retained. |
| FR-002-18 | On graceful shutdown the API MUST dispose every session and stop the Copilot client, logging (not throwing) individual failures. |
| FR-002-19 | Failures while disconnecting/deleting a session MUST be logged and MUST NOT fail the HTTP request that triggered them. |

## 5. Behavior

```
[no conversation] --first prompt--> [active: id assigned, session created lazily]
[active] --prompt--> [busy] --done/error/abort--> [active]
[active|busy] --Nova conversa--> abort + DELETE --> [no conversation]
[active] --turn 21--> error (stay active; user must start a new conversation)
```

## 6. Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-002-01 | The top bar indicator **Sessão local** MUST NOT be presented as a persistence or deletion guarantee. |
| NFR-002-02 | Session disposal is best-effort and MUST NOT leak exceptions to clients. |

## 7. Acceptance criteria

1. **Reuse id (FR-002-01)** — *Given* a conversation with 2 exchanges, *then* both POSTs carry the same `conversationId`.
2. **Reload (FR-002-02)** — *Given* a conversation, *when* the page is reloaded, *then* the welcome page shows and no storage keys exist.
3. **New conversation (FR-002-03, 04, 07)** — *Given* a conversation mid-stream, *when* **Nova conversa** is clicked, *then* the stream aborts, the UI returns to the welcome state, `DELETE /api/chat/{oldId}` is sent, and the next prompt uses a different id.
4. **Delete failure (FR-002-05)** — *Given* the API is stopped, *when* **Nova conversa** is clicked, *then* the connection notice appears and the UI is still usable.
5. **Idempotent delete (FR-002-14)** — *When* `DELETE` is called twice for the same id or for an unknown id, *then* both return 204.
6. **Eviction (FR-002-12)** — *Given* 25 idle conversations, *when* a 26th starts, *then* one existing session is disposed and the new one is created.
7. **Capacity (FR-002-13)** — *Given* 25 busy conversations, *when* a 26th starts, *then* the "servidor está ocupado" error is returned.
8. **Busy delete (FR-002-16)** — *Given* a streaming answer, *when* its conversation is deleted, *then* the answer aborts and the session is gone once the request ends.
9. **Shutdown (FR-002-18)** — *When* the API receives SIGTERM, *then* all sessions are disposed before exit.

## 8. Open questions / known gaps

- Eviction picks the first idle entry in insertion order (oldest *created*), not least-recently-used, although the ADR says "idle sessions". Decide whether LRU is desired.
- If the DELETE for a busy conversation is called, the conversation's turn is left uncounted and the client sees `Resposta interrompida.` (Spec 006).
- `DELETE` accepts any string as `:conversationId` (no pattern validation, unlike the POST DTO).
- `evictOldestConversation` runs after the model lookup, so a capacity error is only raised once a model listing succeeds.
