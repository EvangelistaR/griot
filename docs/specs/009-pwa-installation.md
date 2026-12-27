# Spec 009 — PWA Installation

- **Status:** Implemented
- **ADRs:** [0009](../adr/0009-web-pwa.md), [0002](../adr/0002-color-palette.md), [0003](../adr/0003-interface-design-system.md), [0007](../adr/0007-conversation-lifecycle.md)
- **Code:** `apps/web/src/app/manifest.ts`, `install-button.tsx`, `layout.tsx`, `page.tsx`, `globals.css`; `apps/web/public/griot-pwa-icon.svg` and generated PNG icons

## 1. Overview

Allow the web app to be installed on Android and iOS/iPadOS as a standalone app, via an **Instalar** call-to-action. The app remains **online-only**: installing it MUST NOT add offline capability, caching or local conversation storage.

### Goals
- Installable on Android (Chrome-family) and iOS/iPadOS (Safari “Add to Home Screen”).
- User-initiated install flow in the UI.

### Non-goals
- Offline use, service worker, app-managed cache, prompt queueing, push notifications, background sync, persistent conversations, desktop install acceptance.

## 2. User stories

- As a mobile user, I tap **Instalar** to add Griot to my home screen and open it without browser chrome.
- As an iOS user, I'm told exactly how to install (Share → Add to Home Screen).
- As an installed-app user, I do not see the install button.

## 3. Functional requirements — manifest and identity

| ID | Requirement |
| --- | --- |
| FR-009-01 | The app MUST serve a Web App Manifest linked from every page. |
| FR-009-02 | `name` and `short_name` MUST be `Griot`. |
| FR-009-03 | `start_url` and `scope` MUST be `/`. |
| FR-009-04 | `display` MUST be `standalone`. |
| FR-009-05 | `theme_color` MUST be `#7165e8` and `background_color` MUST be `#fbfcfe`. |
| FR-009-06 | The manifest MUST declare icons derived from the violet sparkle brand mark and approved palette, including at least 192×192 and 512×512 PNG (`any`) and a 512×512 `maskable` icon; an Apple touch icon (180×180) MUST be provided for iOS. |
| FR-009-07 | The page metadata MUST set `theme-color` consistently and enable iOS standalone launch (`apple-mobile-web-app-capable` / `appleWebApp`) with title `Griot`. |
| FR-009-08 | The document language MUST default to `pt-BR` and follow the interface language selected as per [Spec 011](./011-bilingual-interface.md) (FR-011-40). |

## 4. Functional requirements — install flow

| ID | Requirement |
| --- | --- |
| FR-009-10 | The top bar MUST include an **Instalar** control next to **Nova conversa**, consistent with Spec 008 (violet accent, same height), using the Lucide `Download` icon to communicate installation. On ≤ 640 px it MUST remain visible as an icon-labelled item inside the mobile kebab/sidebar menu, MUST use no button/card border or fill, and MUST keep the accessible name `Instalar`. |
| FR-009-11 | The install flow MUST start only from a user click; the app MUST NOT call `prompt()` or open dialogs automatically on load. |
| FR-009-12 | On browsers that fire `beforeinstallprompt`, the app MUST capture the event (calling `preventDefault`), show **Instalar**, and on click call `prompt()` on the saved event and wait for the user's choice. The saved event MUST be discarded after use. |
| FR-009-13 | On iOS/iPadOS Safari (not already standalone), **Instalar** MUST open an accessible dialog (`role="dialog"`, labelled, focus trapped, `Esc` and a close button to dismiss, focus restored) with instructions to use **Compartilhar → Adicionar à Tela de Início**. |
| FR-009-14 | The control MUST be hidden when the app is already running standalone (`display-mode: standalone` media query or `navigator.standalone`), after the `appinstalled` event, and when the browser offers no applicable install flow. |
| FR-009-15 | Installing the app MUST NOT change chat behavior; the conversation model of Spec 002 is unchanged. |

## 5. Functional requirements — constraints

| ID | Requirement |
| --- | --- |
| FR-009-20 | The app MUST NOT register a service worker or implement app-managed caching. |
| FR-009-21 | The app MUST NOT store prompts, answers or conversations on the device (no new storage use). |
| FR-009-22 | No push notification or background sync code MUST be added. |
| FR-009-23 | If the network or API is unavailable, the installed app behaves like the web app (Spec 006 failure states); no offline page is shown. |
| NFR-009-01 | Production deployments MUST be served over HTTPS; `localhost` is allowed for development. |
| NFR-009-02 | The dialog and button MUST meet the accessibility rules of Spec 008 (focus visible, names, reduced motion). |

## 6. Behavior

```
page load → [is standalone?] yes → hide Instalar
          → no → [iOS Safari?] yes → show Instalar (opens instructions dialog)
                → [beforeinstallprompt fired?] yes → show Instalar (native prompt on click)
                → no → hide Instalar
appinstalled → hide Instalar
```

## 7. Acceptance criteria

1. **Manifest (FR-009-01..06)** — *Then* `/manifest.webmanifest` returns valid JSON with the specified values and icons that load (200, correct sizes); Lighthouse/DevTools "Installability" reports no errors on HTTPS or localhost.
2. **Android (FR-009-12)** — *Given* Chrome on Android, *when* **Instalar** is tapped, *then* the native install prompt appears; after accepting, the app opens standalone with theme `#7165e8` and without the address bar; **Instalar** is no longer shown.
3. **iOS (FR-009-13)** — *Given* Safari on iOS/iPadOS, *when* **Instalar** is tapped, *then* a dialog explains **Compartilhar → Adicionar à Tela de Início**, is keyboard/VoiceOver accessible and dismissible; after adding, the app launches standalone with the Griot name and Apple touch icon.
4. **No auto prompt (FR-009-11)** — *When* the page loads on a supported browser, *then* no install prompt appears until the user clicks.
5. **Hidden when not applicable (FR-009-14)** — *Given* Firefox desktop (no install flow) or an installed standalone session, *then* the button is absent.
6. **No offline (FR-009-20, 21, 23)** — *Then* `navigator.serviceWorker.getRegistrations()` is empty, no caches/IndexedDB/localStorage entries hold conversation data, and turning the network off yields the normal error states.
7. **Conversation unchanged (FR-009-15)** — *Then* Specs 002 and 006 acceptance criteria still pass in the installed app.
8. **Validation matrix** — Manually verified on: Chrome on Android (current), Samsung Internet (current), Safari on iOS (current), Safari on iPadOS (current).

## 8. Open questions / known gaps

- Android installability: modern Chrome historically required a service worker for the native prompt; current Chrome no longer requires one but this MUST be verified on the target versions, because the ADR forbids adding a service worker. If a target browser still requires it, an ADR amendment is needed.
- Icon source files: the brand mark is a Lucide `Sparkles` glyph on a gradient tile; confirm the exact artwork and who generates PNGs (build step or committed assets).
- Whether **Instalar** should be shown on desktop browsers that support `beforeinstallprompt` (the ADR says desktop is not an acceptance criterion but does not forbid it).
- The implemented iOS dialog copy is `Instale o Griot` with three Safari sharing steps ending in **Compartilhar → Adicionar à Tela de Início**.
- ADR 0009 lists "Validar manifesto, ícones e modo standalone nos navegadores móveis-alvo" and defers per-browser criteria to specs; the matrix above is the proposed answer.
- The device/browser validation matrix in acceptance criterion 8 still requires manual verification on current Android, iOS, and iPadOS browsers.
