# ADR 0002: Color Palette

- **Status:** Accepted
- **Date:** 2026-12-27
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead

## Context

Colors must be treated as design values rather than chosen independently for each screen or component. The interface uses a light theme, violet accents, and neutral surfaces.

## Decision

Preserve the palette below. Semantic tokens are the primary reference; the component-specific values listed below must also be retained when visual fidelity is required.

### Semantic tokens

| Token | Value | Usage |
| --- | --- | --- |
| `--ink` | `#1b2330` | Primary text |
| `--muted` | `#7a8492` | Secondary text |
| `--line` | `#e9edf2` | Neutral borders |
| `--accent` | `#7165e8` | Primary action and accent |
| `--accent-dark` | `#5d51d4` | Accent hover |
| `--surface` | `#ffffff` | Component surfaces |
| `--canvas` | `#fbfcfe` | Page background |

### Component colors

- **Brand:** gradient `#978bff` → `#6e61e4` (58%) → `#4e48bb`; white text.
- **Interaction states:** `#cfcaf7` and `#d4cff5` for hover; `#c8c2f3` for focus; `#e9e8f4` and `#a19bbd` for a disabled send action.
- **Text and content:** `#687384`, `#515b69`, `#8b80de`, `#232a38`, `#7468db`, `#7c8593`, `#a0a7b2`, `#a2a9b4`, `#9aa1ad`, `#697382`, `#8377e3`, `#b0b6c0`, `#a0a7b1`, `#c8cbd1`, `#333247`, `#46505e`, `#a1a8b2`, `#394352`, `#293241`, `#6559d0`, `#737d8b`, `#6255bb`, `#384253`, `#8a93a0`, `#929aa6`, `#858d99`, and `#838b98`.
- **Additional backgrounds and borders:** `#e5e8ef`, `#faf9ff`, `#e6e9ef`, `#252d3b0a`, `#252d3b08`, `#e9ebf1`, `#f0d6c8`, `#fffaf7`, `#252d3b0b`, `#e8e6f5`, `#f1effb`, `#eaecf1`, `#f6f7fa`, `#eceef2`, `#f7f8fa`, and `#e7eaf0`.
- **Specific states:** green `#6b9c83` for the local-session indicator; amber `#ba7555` when the character count is low; warning text `#986247` on `#fffaf7`.
- **Shadows and transparency:** `#7165e833`, `#7568e533`, `#7165e81a`, `#252d3b0a`, `#252d3b08`, `#252d3b0b`, and `#fbfcfe00`.
- **Thinking animation:** `#9388e8`.

Do not introduce a dark theme or additional brand colors without a new decision.

## Consequences

- An implementation generated from specs must preserve the exact values, including transparency and gradients.
- Color changes must update this ADR and the corresponding implementation.
- The palette describes the current light theme; it does not define spacing or components by itself.

## Baseline reference

[globals.css](../../apps/web/src/app/globals.css)
