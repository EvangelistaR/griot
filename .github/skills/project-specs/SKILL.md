---
name: project-specs
description: Traces repository requirements through specs, ADRs, implementation, tests, and acceptance criteria.
---

# Project Specs

Use this skill for work governed by product requirements.

## Source of truth

- Requirements live in `docs/specs/`.
- Architectural decisions live in `docs/adr/`.
- [README.md](../../../README.md) documents repository operations and test commands.

## Workflow

1. Identify the exact spec and ADR numbers relevant to the request.
2. Extract requirements and acceptance criteria into IDs such as `FR-011-20`.
3. Locate implementation and tests corresponding to each requirement.
4. Preserve unaffected behavior and existing Portuguese text unless explicitly changed.
5. Update or add tests that would fail if the requirement regresses.
6. Report the requirement IDs covered by the change or review.

## Conflict handling

- A lower-level implementation detail must not override an explicit spec or ADR.
- An open question or known gap does not authorize silently choosing product behavior.
- Surface the ambiguity and use the nearest existing repository pattern only as a default, when that pattern is safe and reversible.
