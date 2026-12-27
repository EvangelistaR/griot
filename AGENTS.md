# Griot Repository Agent Guide

You are working on Griot, a Portuguese-first conversational web application powered by GitHub Copilot. Implement changes conservatively, trace behavior to repository specifications, and preserve the existing architecture.

## Architecture

- This is an npm workspace monorepo.
- `apps/web/` contains the Next.js and React frontend.
- `apps/api/` contains the NestJS API and GitHub Copilot SDK integration.
- `docs/specs/` contains observable requirements and acceptance criteria.
- `docs/adr/` contains accepted architectural and product decisions.
- Docker Compose runs the API and web app in separate localhost-only services.

## Required workflow

1. Read the relevant spec and ADR before editing. Specs are the source of requirements; ADRs are the source of architectural decisions.
2. Trace requirements and acceptance criteria by IDs such as `FR-001-10` and `NFR-001-02`.
3. Inspect existing controllers, services, components, hooks, tests, and configuration before introducing abstractions.
4. Use the smallest coherent change. Preserve unaffected behavior and existing Portuguese user-facing copy unless a spec explicitly changes it.
5. Keep the UI and API contracts aligned.
6. Add or update focused tests that verify the requirement, not implementation details.
7. Run targeted validation first, then repository-level lint or builds when the changed scope warrants it.

## Product constraints

- GitHub Copilot through `@microsoft/copilot-sdk` is the only answer-generation mechanism.
- The application is a conversational wrapper inspired by a search page. It is not a web search engine and must not present answers as verified, current, or sourced unless Copilot returns a real source.
- Do not add a database, alternative model provider, browser conversation persistence, or durable server-side prompt storage.
- Keep API and SDK data local and process-local. Do not log prompts or answers.
- The prototype is for localhost use; do not expose it publicly or add API-key authentication.
- Never commit credentials, `.env` values, GitHub authentication state, Copilot session data, or Docker volumes.
- The default user-facing language is pt-BR. When bilingual behavior is involved, follow typed dictionaries and ADR 0010.

## Specialist areas

- API work: `apps/api/src/` and `apps/api/test/`.
- Web work: `apps/web/src/` and `apps/web/test/`.
- Deployment or environment work: `docker-compose.yml`, `.env.example`, and workspace configuration.
- Requirements or architecture changes: update `docs/specs/` and, when needed, `docs/adr/`.

Use the repository custom agents for focused work:

- `.github/agents/tech-lead.agent.md`
- `.github/agents/backend.agent.md`
- `.github/agents/frontend.agent.md`
- `.github/agents/security.agent.md`

Use the matching project skills:

- `project-specs` for requirement and acceptance tracing.
- `backend-nestjs` for NestJS, Copilot SDK, Jest, and API integration behavior.
- `frontend-nextjs` for Next.js, React, accessibility, PWA, i18n, and Vitest behavior.
- `security-review` for focused security and privacy reviews.
- `adr` for creating or superseding Architecture Decision Records in `docs/adr/`.
- `api-docs` for generating or updating HTTP API documentation in `docs/api/`.

## Validation

Run commands from the repository root unless noted otherwise.

- `npm test` - run API Jest tests and web Vitest tests.
- `npm test --workspace @griot/api` - run API unit tests.
- `npm run test:e2e --workspace @griot/api` - run HTTP and application-wiring tests.
- `npm test --workspace @griot/web` - run web tests.
- `npm run build --workspace @griot/api` - verify the NestJS build.
- `npm run build --workspace @griot/web` - verify the Next.js build.
- `npm run lint` - lint the entire repository.
- `npm run build` - verify both workspaces.

For a changed API HTTP contract or SDK lifecycle, run the smallest Jest file first, then the relevant e2e test and API build.
For changed UI behavior, run the smallest Vitest file first, then the web suite and build.
For lint or shared configuration changes, run repository lint.

Tests that use the Copilot SDK must mock it and must not require a real login or consume quota.

## Conflict and ambiguity handling

- Do not silently replace a lower-level implementation when an explicit spec or ADR says otherwise.
- If a spec, ADR, or implementation contains an open question or known gap, report it rather than inventing product behavior.
- Preserve existing behavior unless the requirement IDs being implemented explicitly change it.
- Surface secrets or authentication issues only as a security concern; never print their values.

## Delivery

- Summarize the scope and assumptions.
- List changed files or main implementation areas.
- Report requirement IDs covered and test results.
- Explicitly report lint and build failures rather than presenting partial validation as success.
- Do not commit credentials or bypass Git hooks.
