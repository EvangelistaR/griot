FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci

COPY apps/api apps/api
RUN npm run build --workspace @griot/api

FROM node:22-bookworm-slim AS production-dependencies

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm pkg delete scripts.prepare \
    && npm ci --omit=dev --workspace @griot/api --include-workspace-root=false

FROM node:22-bookworm-slim AS runner

ENV NODE_ENV=production
ENV API_HOST=0.0.0.0
ENV API_PORT=3001
ENV COPILOT_HOME=/home/node/.copilot

RUN apt-get update \
    && apt-get install --yes --no-install-recommends ca-certificates curl \
    && install -d -m 755 /etc/apt/keyrings \
    && curl --fail --silent --show-error --location https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /etc/apt/keyrings/githubcli-archive-keyring.gpg \
    && chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg \
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list \
    && apt-get update \
    && apt-get install --yes --no-install-recommends gh \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /home/node/.copilot /home/node/.config/gh \
    && chown -R node:node /home/node/.copilot /home/node/.config

WORKDIR /app

COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=node:node /app/package.json ./package.json

WORKDIR /app/apps/api
USER node

EXPOSE 3001

CMD ["node", "dist/main.js"]
