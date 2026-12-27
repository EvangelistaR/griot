# ADR 0004: Homepage and Suggestions

- **Status:** Accepted
- **Date:** 2026-12-27
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead

## Context

An empty session needs to guide the first interaction without looking like a list of search results. The current baseline uses a centered homepage with a question, a text field, and actionable examples.

## Decision

> The texts below are the default (`pt-BR`) versions. [ADR 0010](./0010-bilingual-interface.md) adds an English version and a language selector in the top bar.

When there are no messages:

- Show the Griot brand and the **Sessão local** indicator in the top bar, alongside the **Nova conversa** button.
- Display the main icon, the eyebrow text **UMA IDEIA PODE COMEÇAR AQUI**, the heading **O que você quer descobrir?**, and the description **Pergunte, explore e crie. Uma conversa inteligente, com tecnologia GitHub Copilot.**
- Show the composer with the placeholder **Pergunte qualquer coisa...**.
- Show the **Para começar** section with three suggestions, each immediately filling in and sending its prompt:
  - **Explique um conceito:** “Explique de forma simples como funciona a inteligência artificial.”
  - **Ajude com código:** “Me dê dicas para escrever código mais limpo e fácil de manter.”
  - **Organize minhas ideias:** “Ajude-me a organizar uma rotina de estudos para esta semana.”
- Show footer notices that responses may be inaccurate and that the chat does not search the internet.
- On screens up to `640px`, hide the third suggestion, as defined by the design system.

## Consequences

- The initial state clearly communicates that the product is an AI conversation, not a web results page.
- Text and prompts are functional baseline content and must not be replaced with generic content in a reproduction.
- Selecting a suggestion starts the normal Copilot conversation flow.

## Baseline reference

[page.tsx](../../apps/web/src/app/page.tsx) and [globals.css](../../apps/web/src/app/globals.css)
