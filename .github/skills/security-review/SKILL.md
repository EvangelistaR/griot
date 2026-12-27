---
name: security-review
description: Performs a focused repository security review and proposes minimal fixes with regression tests.
---

# Security Review

Apply this skill to implementation reviews, threat modeling, and security fixes.

## Evidence standard

- Report confirmed findings only after tracing the relevant code path.
- State the trust boundary, untrusted input, sink, impact, and fix.
- Do not claim a vulnerability solely from a dependency name or pattern.
- Do not disclose credentials or `.env` values.

## Priority areas

- API input validation and mass or abuse limits.
- Copilot SDK session and conversation lifecycle.
- Browser storage and PWA data handling.
- Secrets in source, logs, containers, build output, and browser bundles.
- Unsafe HTML or markdown rendering.
- SSRF, path traversal, command injection, and authentication assumptions.
- Privacy promises in specs and README behavior.

## Delivery format

1. Findings ordered by severity.
2. File and line location.
3. Impact and reproducer or code trace.
4. Precise minimal fix.
5. Focused test and validation command.
