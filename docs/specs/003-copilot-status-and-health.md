# Spec 003 — Health and Copilot Status Endpoints

- **Status:** Implemented
- **ADRs:** [0001](../adr/0001-stack.md)
- **Code:** `apps/api/src/health.controller.ts`, `apps/api/src/chat/chat.controller.ts` (`status`), `chat.service.ts` (`getCopilotStatus`, `createConversation`, `startClient`)

## 1. Overview

Two read-only diagnostic endpoints let operators and the Docker health check verify that the API is alive and that the Copilot integration is authenticated, and show which model will be used. Neither sends a prompt, so neither consumes Copilot quota.

### Non-goals
- A UI for status; the web app does not call these endpoints.

## 2. Functional requirements

| ID | Requirement |
| --- | --- |
| FR-003-01 | `GET /api/health` MUST return HTTP 200 with body `{ "status": "ok" }` and MUST NOT depend on Copilot availability. |
| FR-003-02 | `GET /api/chat/status` MUST return `{ authenticated: boolean, authType: string \| null, modelIds: string[], selectedModel: string \| null }`. |
| FR-003-03 | `authenticated` and `authType` MUST come from the Copilot client's auth status (`authType` is `null` when absent). |
| FR-003-04 | `modelIds` MUST list the ids of the models available to the account (may be empty, e.g. Copilot Free). |
| FR-003-05 | The preferred model is `COPILOT_MODEL` (trimmed) or `auto` when unset/blank. |
| FR-003-06 | `selectedModel` MUST be `auto` when the preference is `auto` **or** the account lists no models; the preferred id when it is among `modelIds`; otherwise `null` (misconfiguration). |
| FR-003-07 | Session creation MUST apply the same rule: `auto` → `auto`; a listed id → that id; unlisted id with a non-empty model list → fail with `O modelo configurado não está disponível. Modelos liberados: <ids>.` (surfaced to users as in Spec 001 §5); unlisted id with an empty model list → warn in logs and use `auto`. |
| FR-003-08 | The Copilot client MUST start lazily (first call), once, reuse concurrent starters, use the logged-in GitHub user, `mode: 'empty'`, base directory `COPILOT_HOME` (default `~/.copilot`), and log level `error`. A failed start MUST stop the client and propagate the error. |
| FR-003-09 | The Docker health check MUST use `GET /api/health`. |

## 3. Behavior

| Scenario | `authenticated` | `modelIds` | `COPILOT_MODEL` | `selectedModel` |
| --- | --- | --- | --- | --- |
| Free plan | true | `[]` | `auto` | `auto` |
| Paid plan | true | `["gpt-…", …]` | `auto` | `auto` |
| Paid plan | true | contains `X` | `X` | `X` |
| Paid plan | true | does not contain `X` | `X` | `null` |
| Free plan | true | `[]` | `X` | `auto` |
| No login | false | — | any | — (call may error; see Spec 001 §5) |

## 4. Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-003-01 | Endpoints MUST NOT expose tokens, credentials or account identifiers. |
| NFR-003-02 | `/api/chat/status` MUST NOT send a prompt or create a session. |

## 5. Acceptance criteria

1. **Health (FR-003-01)** — *Given* the API running without GitHub login, *when* `GET /api/health`, *then* 200 `{"status":"ok"}`.
2. **Status authenticated (FR-003-02..04)** — *Given* a logged-in account, *then* `authenticated` is `true` and `modelIds` is an array.
3. **Selection (FR-003-06)** — *Given* the table in §3, each row yields the stated `selectedModel`.
4. **Docker (FR-003-09)** — *Given* `docker compose up`, *then* the `api` service becomes `healthy` and `web` starts only afterwards.

## 6. Open questions / known gaps

- With no GitHub login, `/api/chat/status` may fail inside the SDK instead of returning `authenticated: false`; the HTTP behavior in that case is unspecified in the code.
- The endpoint is unauthenticated and CORS-limited only for browsers; it relies on localhost-only exposure (Spec 010).
