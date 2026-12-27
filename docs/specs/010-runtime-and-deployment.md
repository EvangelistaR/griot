# Spec 010 — Runtime, Configuration and Deployment

- **Status:** Implemented
- **ADRs:** [0001](../adr/0001-stack.md)
- **Code:** root `package.json`, `docker-compose.yml`, `.env.example`, `apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/web/next.config.ts`, `apps/api/src/main.ts`, `README.md`; test and quality tooling in `apps/api/jest.config.js`, `apps/api/jest.e2e.config.js`, `apps/web/vitest.config.ts`, `eslint.config.mjs`, `.husky/` and `commitlint.config.mjs`

## 1. Overview

Griot is a TypeScript monorepo (npm workspaces `apps/api`, `apps/web`) that runs either locally with npm or in two Docker Compose services. Authentication to GitHub Copilot comes from the GitHub CLI login in the runtime environment; the project never handles an API key.

### Non-goals
- Public internet deployment, TLS termination, multi-user auth, databases, horizontal scaling.

## 2. Functional requirements

| ID | Requirement |
| --- | --- |
| FR-010-01 | The runtime MUST be Node.js ≥ 22.12 with npm workspaces (`@griot/api`, `@griot/web`). |
| FR-010-02 | `npm run dev` MUST start API (NestJS watch mode) and web (Next.js dev) together; `npm run build` builds both; `npm start` runs both in production mode. |
| FR-010-03 | Local mode: web on `http://localhost:3000`, API on `http://127.0.0.1:3001/api`. |
| FR-010-04 | Docker mode: `docker compose up --build -d` MUST start `api` and `web` as separate services; `web` MUST wait for `api` to be healthy (Spec 003). |
| FR-010-05 | Published ports MUST bind only to `127.0.0.1` (`3000` for web, `${API_PORT:-3001}` for API). |
| FR-010-06 | In Docker the API MUST listen on `0.0.0.0` inside the container (`API_HOST`), while the host port remains localhost-only. |
| FR-010-07 | The `web` image MUST be built as Next.js `standalone` output; `NEXT_PUBLIC_API_URL` is a **build-time** argument (default `http://localhost:3001/api`). |
| FR-010-08 | GitHub CLI credentials and Copilot data MUST persist only in named Docker volumes (`github_cli_config` at `/home/node/.config/gh`, `copilot_home` at `/home/node/.copilot`), never in the repository. `docker compose down -v` deletes them. |
| FR-010-09 | First-time authentication MUST be possible with `docker compose run --build --rm --no-deps -it api gh auth login`. |
| FR-010-10 | The API MUST load `.env` from the repository root (`../../.env` relative to the API workspace cwd) and enable graceful shutdown hooks. |
| FR-010-11 | Services MUST use `init: true` and `restart: unless-stopped`. |

## 3. Configuration

| Variable | Default | Scope | Purpose |
| --- | --- | --- | --- |
| `COPILOT_MODEL` | `auto` | API | Preferred model; must be available to the account (Spec 003). |
| `COPILOT_HOME` | `~/.copilot` (`/home/node/.copilot` in Docker) | API | Copilot SDK data directory. |
| `API_HOST` | `127.0.0.1` (`0.0.0.0` in Docker) | API | Bind address. |
| `API_PORT` | `3001` | API / compose | API port. |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001/api` | Web (build time) | Base URL the browser uses to reach the API. Changing `API_PORT` requires updating it (Docker: `.env`; local: `apps/web/.env.local`). |

`.env.example` MUST contain `COPILOT_MODEL`, `API_PORT` and `NEXT_PUBLIC_API_URL` with defaults and MUST NOT contain secrets.

## 4. Automated verification and repository quality

| ID | Requirement |
| --- | --- |
| FR-010-12 | Root `npm test` MUST run the API unit tests with Jest and the web tests with Vitest. It does not run API end-to-end tests. |
| FR-010-13 | Root `npm run test:e2e` MUST run the API end-to-end tests with Jest against the NestJS application over HTTP. |
| FR-010-14 | Root `npm run lint` MUST run ESLint across the repository; `npm run lint:fix` applies ESLint fixes. |
| FR-010-15 | `npm install` MUST activate Husky through the root `prepare` script. The `pre-commit` hook MUST run `lint-staged`/ESLint on staged `.ts`, `.tsx`, `.js` and `.mjs` files, and `commit-msg` MUST validate Conventional Commit messages with commitlint. |

The configured root checks are:

| Command | Coverage |
| --- | --- |
| `npm test` | API unit tests (Jest) and web tests (Vitest) |
| `npm run test:e2e` | API end-to-end tests (Jest and Supertest) |
| `npm run test:coverage` | Workspace test suites with coverage; does not include API end-to-end tests |
| `npm run build` | API and web production builds |
| `npm run lint` | ESLint across the repository |
| `npm run lint:fix` | ESLint with automatic fixes |

## 5. Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-010-01 | The repository MUST NOT contain or request a Copilot key; credentials MUST NOT be sent via the browser. |
| NFR-010-02 | `.env`, volumes and credentials MUST be git-ignored/not committed. |
| NFR-010-03 | The CORS allow-list (Spec 001, FR-001-15) restricts browser origins to `localhost:3000` / `127.0.0.1:3000`; running the web app on another origin therefore requires a code/config change. |
| NFR-010-04 | Usage limits (Spec 001/002): 4,000 characters per prompt, 20 questions per conversation, 25 active conversations. |
| NFR-010-05 | The prototype MUST NOT be exposed to the internet. |
| NFR-010-06 | Automated tests MUST mock the Copilot SDK and MUST NOT require GitHub authentication or `.env`, call the real Copilot service, or consume Copilot quota. |

## 6. Acceptance criteria

1. **Local (FR-010-02, 03)** — *Given* `gh auth login` done and `.env` copied, *when* `npm install && npm run dev`, *then* `http://localhost:3000` loads and `GET http://localhost:3001/api/health` returns `{"status":"ok"}`.
2. **Docker (FR-010-04..06)** — *When* `docker compose up --build -d`, *then* `docker compose ps` shows `api` healthy and `web` running; `curl http://localhost:3001/api/health` succeeds; the ports are bound to `127.0.0.1` only (not reachable from another host).
3. **Auth persistence (FR-010-08, 09)** — *Given* a completed `gh auth login`, *when* containers are recreated (`down` without `-v`), *then* `docker compose exec -T api gh auth status` still reports logged in.
4. **Model (Spec 003)** — *Given* `COPILOT_MODEL=auto`, *then* `/api/chat/status` returns `selectedModel: "auto"`.
5. **Port change (FR-010-07)** — *Given* `API_PORT=4001`, *when* `NEXT_PUBLIC_API_URL` is updated and the web image rebuilt, *then* the UI reaches the API on the new port.
6. **Graceful shutdown (Spec 002, FR-002-18)** — *When* `docker compose down`, *then* the API disposes sessions before exit (no errors in logs).
7. **Automated tests (FR-010-12, 13; NFR-010-06)** — *When* `npm test && npm run test:e2e` is run, *then* API unit, web, and API end-to-end suites execute without a real Copilot login, `.env`, or quota use.
8. **Lint and commit hooks (FR-010-14, 15)** — *When* `npm run lint` is run, *then* ESLint checks the repository; commits run the configured staged-file lint and Conventional Commit message validation.

## 7. Open questions / known gaps

- `NEXT_PUBLIC_API_URL` is baked at build time; changing it requires a rebuild. Consider a runtime configuration approach if multiple environments are needed.
- The CORS origins are hard-coded in `main.ts` and ignore the configured web port or API URL.
- The web container always publishes `3000`; only the API port is configurable.
- Production hosting (HTTPS, reverse proxy) is out of scope but becomes required once the PWA spec (009) ships, since installability needs HTTPS outside localhost.
- No CI workflow is configured under `.github/workflows`; the test, build and lint commands are available for local use but are not run automatically by a CI provider.
