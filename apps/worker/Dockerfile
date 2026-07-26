FROM node:24-bookworm-slim AS base
WORKDIR /workspace
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

FROM base AS dependencies
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
RUN npm ci --workspace=@rentease/worker --include-workspace-root

FROM base AS production-dependencies
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
RUN npm ci --workspace=@rentease/worker --include-workspace-root --omit=dev

FROM dependencies AS builder
ENV DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder
COPY apps/api/prisma apps/api/prisma
COPY apps/worker apps/worker
RUN npx prisma generate --schema apps/api/prisma/schema.prisma
RUN npm run build --workspace=@rentease/worker

FROM builder AS test
RUN npm run test --workspace=@rentease/worker

FROM node:24-bookworm-slim AS runner
ENV NODE_ENV=production
WORKDIR /workspace
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 rentease \
  && useradd --system --uid 1001 --gid rentease worker
COPY --from=production-dependencies --chown=worker:rentease /workspace/node_modules ./node_modules
COPY --from=builder --chown=worker:rentease /workspace/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=worker:rentease /workspace/apps/worker/dist ./apps/worker/dist
USER worker
CMD ["node", "apps/worker/dist/src/main.js"]
