# Spec 004 — Welcome Page, Top Bar and Suggestions

- **Status:** Implemented
- **ADRs:** [0004](../adr/0004-homepage-and-suggestions.md), [0003](../adr/0003-interface-design-system.md), [0001](../adr/0001-stack.md)
- **Code:** `apps/web/src/app/page.tsx`, `layout.tsx`, `globals.css`

> The texts quoted in this spec are the default `pt-BR` versions; English equivalents and the language selector are specified in [Spec 011](./011-bilingual-interface.md).

## 1. Overview

When the conversation has no messages, the app shows a centered welcome state that invites a first question and offers three one-click suggestions. The top bar and footer are present in every state.

### Goals
- Communicate immediately that this is an AI conversation, not a web-search results page.
- Let the user start with typing or with one click.

### Non-goals
- Personalization, history, or dynamic/remote suggestions.

## 2. User stories

- As a first-time user, I understand what to do and can start with a ready-made prompt.
- As a mobile user, I get a compact version without clutter.

## 3. Functional requirements

| ID | Requirement |
| --- | --- |
| FR-004-01 | The document language MUST be `pt-BR`; the title MUST be `Griot — uma conversa inteligente` and the meta description `Converse com uma IA com tecnologia GitHub Copilot.` |
| FR-004-02 | The top bar MUST show, always: the brand link (`Griot` + sparkle mark, `aria-label="Griot, início"`, `href="/"`), the **Sessão local** indicator (shield icon), and the **Nova conversa** button (plus icon). |
| FR-004-03 | The welcome state MUST show only while there are zero messages. It MUST contain, in order: the hero icon; eyebrow `UMA IDEIA PODE COMEÇAR AQUI`; heading `O que você quer descobrir?` (with `descobrir?` visually accented); description `Pergunte, explore e crie. Uma conversa inteligente, com tecnologia GitHub Copilot.`; the composer (Spec 005) with placeholder `Pergunte qualquer coisa...`; the **Para começar** suggestions. |
| FR-004-04 | Exactly three suggestion cards MUST be shown, in this order, with these exact titles and prompts: |
| | 1. **Explique um conceito** → `Explique de forma simples como funciona a inteligência artificial.` |
| | 2. **Ajude com código** → `Me dê dicas para escrever código mais limpo e fácil de manter.` |
| | 3. **Organize minhas ideias** → `Ajude-me a organizar uma rotina de estudos para esta semana.` |
| FR-004-05 | Activating a suggestion MUST immediately send its prompt through the normal send flow (Specs 005, 006): the user message appears, a conversation id is created, streaming starts. It MUST NOT merely fill the textarea. |
| FR-004-06 | While a response is being generated, activating a suggestion MUST be ignored (single in-flight rule). |
| FR-004-07 | The footer MUST always show a GitHub icon, `As respostas podem conter imprecisões.`, a `·` separator, and `Este chat não faz buscas na internet.` |
| FR-004-08 | At viewport width ≤ 640 px: **Sessão local** remains fully visible and behaves as a non-interactive status indicator; **Nova conversa**, **Idioma** and **Instalar** are grouped behind a kebab menu (`EllipsisVertical`) that opens a right sidebar containing their icons; the third suggestion is hidden. |
| FR-004-09 | The brand link MUST reload the app root (full navigation to `/`), which resets to the welcome state because nothing is persisted. |
| FR-004-10 | Once the first message is sent, the welcome content MUST be replaced by the conversation view (Spec 006) and the composer moves to the bottom dock. |

## 4. Accessibility

| ID | Requirement |
| --- | --- |
| NFR-004-01 | The heading `O que você quer descobrir?` MUST be the page's `h1`. |
| NFR-004-02 | All buttons MUST have accessible names; the icon-only mobile **Nova conversa** MUST be named "Nova conversa". |
| NFR-004-03 | Layout and sizes follow Spec 008 (welcome max width 780 px, composer 680 px). |

## 5. Acceptance criteria

1. **Initial render (FR-004-02..04, 07)** — *Given* a fresh load, *then* all texts above appear verbatim and three suggestions render in order.
2. **Suggestion sends (FR-004-05)** — *When* "Ajude com código" is clicked, *then* `Me dê dicas para escrever código mais limpo e fácil de manter.` appears as a user message and an assistant message starts streaming, and the welcome state disappears.
3. **Mobile (FR-004-08)** — *Given* a 390 px wide viewport, *then* **Sessão local** remains fully visible and non-interactive, only two suggestions are visible, and the kebab button opens a right sidebar containing the icon actions for **Nova conversa**, **Idioma** and **Instalar**.
4. **Disclaimers (FR-004-07)** — *Then* the footer is visible in both the welcome and conversation states.
5. **Mid-stream suggestion (FR-004-06)** — *Given* a response in progress, *then* suggestions are not on screen (welcome state is gone); the guard is also enforced in code via a ref.

## 6. Open questions / known gaps

- The mobile right sidebar and the desktop top-bar controls share the same new-conversation action; no floating duplicate button is shown.
- FR-004-06 is effectively unreachable via UI because suggestions only render with zero messages; keep it as a defensive requirement.
