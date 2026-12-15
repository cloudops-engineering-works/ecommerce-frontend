# syntax=docker/dockerfile:1

# ---- Build stage ----
FROM node:24-slim AS build

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json .npmrc ./

RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

COPY . .

ARG NEXT_PUBLIC_SITE_URL=http://localhost:3001
ARG NEXT_PUBLIC_SITE_NAME="Ecommerce Store"

ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_SITE_NAME=$NEXT_PUBLIC_SITE_NAME

RUN sh ci/build.sh

RUN test -f .next/standalone/server.js

# ---- Runtime stage ----
FROM node:24-slim AS runtime

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3001 \
    HOSTNAME=0.0.0.0

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        tini \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build --chown=node:node \
    /app/.next/standalone ./

COPY --from=build --chown=node:node \
    /app/.next/static ./.next/static

COPY --from=build --chown=node:node \
    /app/public ./public

RUN mkdir -p .next/cache \
    && chown -R node:node .next

COPY --chown=node:node docker/start.mjs ./start.mjs

USER node

EXPOSE 3001

STOPSIGNAL SIGTERM

ENTRYPOINT ["/usr/bin/tini", "--"]

CMD ["node", "start.mjs"]
