# ADR 0005: Prompt Composition and Submission

- **Status:** Accepted
- **Date:** 2026-12-27
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead

## Context

The composer is the primary entry point to a conversation and must support free text, keyboard submission, and length feedback without interrupting page reading.

## Decision

- Use a textarea to grow with its content up to `180px`; allow internal scrolling beyond that.
- Limit prompts to `4,000` characters and show the remaining character count when text is present. Change the count to a warning state when fewer than `300` characters remain.
- Submit with `Enter`; `Shift + Enter` inserts a line break.
- Trim leading and trailing whitespace before submission; do not submit empty content.
- Disable the textarea and send button while a response is in progress.
- Return focus to the text field when submission finishes.
- Do not allow a second submission while the current request is active.

## Consequences

- The limit must be validated on both the frontend and backend; the API DTO accepts prompts from 1 to 4,000 characters.
- Submission must immediately create the user's message and then start the response flow.
- The composer appears on the homepage and remains anchored at the bottom of the conversation area after the first message.

## Baseline reference

[page.tsx](../../apps/web/src/app/page.tsx), [chat.dto.ts](../../apps/api/src/chat/chat.dto.ts), and [globals.css](../../apps/web/src/app/globals.css)
