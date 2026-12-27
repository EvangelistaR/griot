# ADR 0009: Web App as a PWA

- **Status:** Accepted
- **Date:** 2026-12-27
- **Approved by:** [@EvangelistaR](https://github.com/EvangelistaR), tech lead

## Context

Griot is a Next.js web application that depends on the API and GitHub Copilot to respond. The frontend currently has no manifest, Service Worker, or custom installation flow. The chat does not persist conversations in the browser; [ADR 0007](./0007-conversation-lifecycle.md) defines this behavior.

The goal is to let users install the web version as an app on mobile devices without promising offline support or introducing local conversation storage.

## Decision

> Installation labels and instructions are shown in the interface language selected as per [ADR 0010](./0010-bilingual-interface.md); the texts below are the `pt-BR` default.

### Scope and network

- Prioritize installation on Android and iOS/iPadOS; the web version remains available on desktop, but desktop installation is not an acceptance criterion for this decision.
- Operate online-only. Do not provide offline chat, prompt queuing, or an offline application fallback.
- Do not add a Service Worker or app-managed cache. Do not store prompts, responses, or conversations for later use.
- Do not implement push notifications or background sync in this version.
- The browser's normal HTTP cache is not treated as a guaranteed offline feature.

### Identity and launch behavior

- Use `Griot` as the application name and short name.
- Derive the icons from the existing violet sparkle brand mark and the palette approved in [ADR 0002](./0002-color-palette.md).
- Set the manifest's `start_url` and `scope` to `/`, display mode to `standalone`, theme color to `#7165e8`, and background color to `#fbfcfe`.
- Launch the installed application without the browser's normal interface. The experience still requires a network connection to load the app and communicate with Copilot.

### Installation flow

- Show an **Instalar** call to action in the top bar, next to **Nova conversa**, as described in [ADR 0003](./0003-interface-design-system.md).
- Use the Lucide `Download` icon in the installation control to distinguish the install action from **Nova conversa**.
- Require the user to initiate the action; do not open installation prompts automatically on page load.
- In browsers that provide a programmatic prompt, trigger the native installation flow after the user clicks.
- On iOS/iPadOS, open an accessible dialog with instructions to use **Compartilhar → Adicionar à Tela de Início**.
- Hide the call to action when the app is already installed or when the browser does not offer an applicable installation flow.
- Keep an accessible label on the control, including when the mobile layout uses only an icon.

### Security and installation

- Serve the application over HTTPS in production; localhost may be used for development.
- Validate the manifest, icons, and standalone mode on target mobile browsers. Browser- and device-specific criteria must be detailed in the specs.

## Alternatives considered

1. **Online-only installable PWA with a contextual call to action — recommended.** Supports mobile installation without changing the approved session and privacy model.
2. **Cache the static shell and provide an offline fallback.** Not selected because the chosen scope does not promise offline launch.
3. **Persist conversations or queue prompts offline.** Not selected; this would require revisiting persistence, privacy, and Copilot dependency decisions.
4. **Use only the browser's native controls.** Not selected because the requested flow includes an in-app installation call to action.

## Consequences

- Without a Service Worker or app-managed cache, installation does not make the application usable without a network connection.
- Chat works only while the API and GitHub Copilot are reachable.
- The interface gains an installation control in the top bar and iOS/iPadOS-specific instructions.
- Installing the app does not cause any conversation data to be persisted on the device.
- A future decision about offline support, persistence, push notifications, or background sync requires revisiting this ADR and related ADRs.
