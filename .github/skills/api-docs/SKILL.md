---
name: api-docs
description: Generates or updates HTTP API documentation in docs/api/ from the NestJS controllers, DTOs, specs, and ADRs, without changing API code.
---

# API Docs

Use this skill when the user asks to document, update, or review the documentation of the Griot API (`apps/api/`).

## Sources

- Routes: `apps/api/src/**/*.controller.ts` (controller prefixes, `@Get`/`@Post`/`@Delete`, `@HttpCode`, params).
- Validation: `apps/api/src/**/*.dto.ts` (class-validator rules) and `apps/api/src/main.ts` (global prefix `api`, `ValidationPipe` options, CORS).
- Behavior and messages: `apps/api/src/chat/chat.service.ts` (SSE events, limits, timeouts, error mapping) and `apps/api/src/app.config.ts`.
- Requirements: `docs/specs/001-chat-streaming-api.md`, `002-conversation-session-lifecycle.md`, `003-copilot-status-and-health.md`, and ADRs 0005, 0006, 0007.

## Output

Write to `docs/api/` (create it if missing):

- `README.md`: overview, base URL (`http://localhost:<API port>/api`, port from `.env.example`/`docker-compose.yml`), no authentication (localhost prototype), CORS origins, SSE conventions, common errors, and an index of endpoints.
- One page per resource (`chat.md`, `health.md`, ...).

Each endpoint section contains:

1. Method and path, one-line purpose.
2. Request: params, headers, JSON body table (field, type, rules) taken from the DTO.
3. Response: status codes, headers, body or SSE event shapes (`delta`, `done`, `error`) with a sample stream.
4. Errors: HTTP status and event messages quoted verbatim in pt-BR from the code/specs.
5. A `curl` example (use `curl -N` for SSE) with a placeholder conversation ID and a harmless prompt.
6. Requirements covered (IDs such as `FR-001-05`) with links to the specs.

## Workflow

1. Read the sources above; list every route actually present in the controllers.
2. Create or update the pages. Keep untouched sections stable when updating; do not rewrite unrelated text.
3. Verify against the code: routes and methods match the controllers, and limits (prompt 1-4,000 characters, conversation ID pattern, 20 questions, 25 active conversations, 120,000 ms timeout) match the code and specs.
4. If code and spec disagree, or a behavior is undocumented, add it under a "Known gaps" heading and report it. Do not decide the correct behavior.
5. Report pages written, endpoints covered, requirement IDs referenced, and known gaps.

## Rules

- Document only what the code and specs show. Do not change API code, add Swagger/OpenAPI or any dependency.
- Never include credentials, tokens, `.env` values, real prompts, or answers in examples.
- Do not imply the API is public, authenticated, or that answers are verified, current, or sourced; state that it is for localhost use and answers come from GitHub Copilot.
- Preserve existing Portuguese user-facing messages exactly; write the documentation prose in English like the specs.
- Link to the specs rather than duplicating their full requirement text.
