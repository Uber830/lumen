# syntax=docker/dockerfile:1.7

# ---------------------------------------------------------------------------
# Stage 1: build the site. The client bundle is what the browser downloads
# and the server bundle is what renders the pages on the server.
# ---------------------------------------------------------------------------
FROM node:24-bookworm-slim AS build

WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# The site and the API share the origin: the server forwards /v1 to the
# backend, so the browser calls the same host it was served from.
# The canonical address of the site is the one the deployment gives.
ARG VITE_SITE_URL=https://lumen.co
# The address where the login lives. The site can be published apart from the
# app (the static site points to it), so the header links there and not to a
# relative path that only exists in the app.
ARG VITE_APP_URL=""
ENV VITE_API_URL="" \
    VITE_SITE_URL=$VITE_SITE_URL \
    VITE_APP_URL=$VITE_APP_URL
RUN npm run build

# ---------------------------------------------------------------------------
# Stage 2: the runtime. Only the bundles and the server that serves them.
# ---------------------------------------------------------------------------
FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app

# The server bundle leaves the dependencies of the server out (cookie-es and
# the rest of the runtime of TanStack Start), so they are installed here.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=build /build/dist ./dist
COPY server.mjs ./server.mjs

USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
