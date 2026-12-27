---
name: adr
description: Creates or supersedes an Architecture Decision Record in docs/adr/ following the repository's ADR format, numbering, and spec traceability.
---

# ADR

Use this skill when the user asks to record, propose, or change an architectural or product decision.

## Source of truth

- Existing ADRs live in `docs/adr/` (`NNNN-slug.md`). Use `0007-conversation-lifecycle.md` and `0001-stack.md` as format references.
- Specs live in `docs/specs/`; the "ADR → spec traceability" table is in `docs/specs/README.md`.
- Product constraints are in `AGENTS.md` (Copilot only, no database, no browser persistence, localhost only, pt-BR default).

## Workflow

1. Read the ADRs and specs related to the topic, and list `docs/adr/` to find the next number (zero-padded to 4 digits, sequential, never reused).
2. Confirm the decision with the user. If the decision, alternatives, or consequences are unclear, ask; do not invent product or architecture decisions.
3. Check the decision against the product constraints. If it conflicts with an accepted ADR, do not edit that ADR: write a new one that supersedes it (see below).
4. Create `docs/adr/NNNN-short-kebab-slug.md` using the template below.
5. Add the ADR to the "ADR → spec traceability" table in `docs/specs/README.md`. If the decision changes observable behavior, update or create the spec first (requirement IDs `FR-<spec>-<nn>`), as the specs README requires.
6. Verify that every relative link resolves (`./0003-...md` for ADRs, `../../apps/...` for code, `../specs/...` for specs).
7. Report the file created, status, linked specs, and any open question.

## Status and approval

- New ADRs start as `Proposed` and omit the `Approved by` line.
- Only after the user explicitly confirms the tech lead's approval, set `Status: Accepted` and add the `Approved by` line exactly as in existing ADRs. Never mark an ADR accepted on your own.
- Accepted ADRs are not rewritten. To change a decision, create a new ADR, set the old one's status to `Superseded by [ADR NNNN](./NNNN-slug.md)`, and mention the old one in the new ADR's Context.

## Style

- Written in English, like the existing ADRs. Quote user-facing UI strings verbatim in pt-BR. (`docs/specs/README.md` says ADRs are in Portuguese, but the files are in English; follow the files and mention the divergence if relevant.)
- Date is the current date in `YYYY-MM-DD`.
- Decision items are short, testable bullets. Consequences state trade-offs honestly, including limitations.
- Do not describe the product as a web search engine or as providing verified, current, or sourced answers.

## Template

```markdown
# ADR NNNN: Title

- **Status:** Proposed
- **Date:** YYYY-MM-DD

## Context

Why the decision is needed; relevant constraints and links to related ADRs/specs.

## Decision

- Concrete decision item.
- Another decision item.

## Alternatives considered

1. **Chosen option — recommended.** Why it fits.
2. **Other option.** Why it was not chosen.

## Consequences

- Positive and negative effects, limitations, follow-up work, and which specs/ADRs must be revised.

## Baseline reference

[file.ts](../../apps/api/src/...) and [README.md](../../README.md)
```

Notes: "Alternatives considered" is optional for small decisions. End with `## Baseline reference` (code that implements or motivates the decision) or `## Confirmation` (scope statement), as in existing ADRs. After approval, the header becomes:

```markdown
- **Status:** Accepted
- **Date:** YYYY-MM-DD
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead
```
