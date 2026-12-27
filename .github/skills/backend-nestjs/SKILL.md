---
name: backend-nestjs
description: Implements and verifies NestJS API, Copilot SDK, validation, streaming, and Jest behavior in this repository.
---

# Backend NestJS

Apply this skill when changing `apps/api/`.

## Repository conventions

- Use NestJS modules, controllers, services, DTOs, and dependency injection already present in `apps/api/src/`.
- Inspect the Copilot SDK mock patterns before writing tests.
- Keep SDK and session lifecycle operations out of controllers.
- Validate HTTP input before it reaches services or the SDK.
- Preserve conversation limits, local session cleanup, and privacy behavior documented in the README.

## Implementation workflow

1. Trace the spec and existing route or service behavior.
2. Add focused unit coverage for service behavior.
3. Add e2e coverage for changed HTTP status codes, payloads, or headers.
4. Verify that tests do not call the real Copilot SDK or require `.env`.
5. Build the API workspace before completion.

## Commands

- `npm test --workspace @griot/api`
- `npm run test:e2e --workspace @griot/api`
- `npm run build --workspace @griot/api`
