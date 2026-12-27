# ADR 0007: Conversation Lifecycle

- **Status:** Accepted
- **Date:** 2026-12-27
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead

## Context

The baseline keeps an active conversation in the browser and a corresponding API/Copilot session. The interface must allow users to start over and remove the associated local session.

## Decision

- Create a random conversation ID with the first message and reuse it for subsequent submissions.
- Keep messages and the ID in page state; do not provide persistent history or cross-device synchronization.
- **Nova conversa** interrupts an active generation, clears the messages and text field, and starts a conversation with a new ID on the next message.
- Ask the API to remove the previous session. If removal fails, notify the user without preventing the new conversation from starting.
- Keep active sessions in server memory, remove them when a conversation ends, and evict idle sessions when needed to stay within capacity.
- Dispose of local Copilot sessions during a normal server shutdown.

## Consequences

- Reloading the page does not restore messages; unexpected shutdowns may leave local SDK data, as described in the README.
- The **Sessão local** indicator must not be interpreted as a persistence guarantee or as a promise that data will be removed after an abrupt failure.
- Conversations must remain limited to 20 questions, and the server to 25 active conversations.

## Baseline reference

[page.tsx](../../apps/web/src/app/page.tsx), [chat.controller.ts](../../apps/api/src/chat/chat.controller.ts), [chat.service.ts](../../apps/api/src/chat/chat.service.ts), and [README.md](../../README.md)
