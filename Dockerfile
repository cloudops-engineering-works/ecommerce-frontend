# ---- build stage ----
FROM node:24-slim AS build
WORKDIR /app

# .npmrc comes with the manifests so its supply-chain settings
# (min-release-age, ignore-scripts) also apply inside the image build
COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY . .

# NEXT_PUBLIC_* values are inlined into the bundle at build time, so they are
# build arguments. The pipeline passes them from the GitHub Environment.
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SITE_NAME
# Where the backend serves product images, if not on the storefront's own
# domain. Read by next.config.ts, which is also fixed at build time.
ARG VENDURE_ASSET_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_SITE_NAME=$NEXT_PUBLIC_SITE_NAME \
    VENDURE_ASSET_URL=$VENDURE_ASSET_URL

RUN sh ci/build.sh

# ---- runtime stage ----
FROM node:24-slim AS runtime
ENV NODE_ENV=production \
    PORT=3001 \
    HOSTNAME=0.0.0.0
WORKDIR /app

# Standalone output contains the server and the minimal node_modules it needs,
# but not the static assets or public folder, so those are copied separately
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

# Entrypoint that starts server.js and refreshes the caches built from the
# stub API, once per container (see docker/start.mjs)
COPY --chown=node:node docker/start.mjs ./start.mjs

USER node
EXPOSE 3001
CMD ["node", "start.mjs"]