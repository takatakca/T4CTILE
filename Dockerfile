# Coolify / any Docker host. Build: docker build -t app . · Run: docker run -p 3000:3000 --env-file .env app
ARG NODE_IMAGE=node:22-alpine
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Match the repository’s legacy-peer-deps setting without importing host credentials.
RUN npm ci --legacy-peer-deps --no-audit --no-fund

FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN --network=none npm test && npm run build

FROM ${NODE_IMAGE} AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/docs ./docs
# Non-secret revision supplied by the builder. Keep the image's declaration
# separate so readiness detects a conflicting runtime SOURCE_COMMIT.
ARG SOURCE_COMMIT
ENV SOURCE_COMMIT=${SOURCE_COMMIT} T4CTILE_BUILD_COMMIT=${SOURCE_COMMIT}
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
