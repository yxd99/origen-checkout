ARG NODE_VERSION=26

FROM node:${NODE_VERSION}-alpine AS base
RUN npm install --global pnpm@10.33.0 turbo@2
WORKDIR /app

FROM base AS prune
COPY . .
RUN turbo prune @repo/api --docker

FROM base AS build
COPY --from=prune /app/out/json/ .
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY --from=prune /app/out/full/ .
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
    pnpm turbo run build --filter=@repo/api
RUN pnpm --filter @repo/api deploy --legacy --prod /prod/api \
 && cd /prod/api/node_modules/.pnpm \
 && rm -rf prisma@* @prisma+studio-core@* @prisma+dev@* typescript@* effect@* \
    @electric-sql+pglite@* react@* react-dom@* \
 && find . -path "*@prisma/client/runtime/*" \( -name "*mysql*" -o -name "*sqlite*" \
    -o -name "*sqlserver*" -o -name "*cockroachdb*" \) -delete

FROM build AS migrate
WORKDIR /app/apps/api
CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]

FROM node:${NODE_VERSION}-alpine AS runtime
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /prod/api/dist ./dist
COPY --from=build --chown=node:node /prod/api/node_modules ./node_modules
COPY --from=build --chown=node:node /prod/api/package.json ./package.json
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/health" || exit 1
CMD ["node", "--enable-source-maps", "--import", "./dist/instrument.js", "dist/main.js"]
