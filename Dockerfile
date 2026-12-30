# =============================================================================
# 🐳 LinkForge — Production Dockerfile (multi-stage, slim)
# =============================================================================
FROM node:26-alpine AS deps
WORKDIR /app
# Skip husky prepare hook — there is no .git directory in the build context.
ENV HUSKY=0
# Keep in sync with "packageManager" in package.json.
RUN npm install -g pnpm@12.10.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM node:26-alpine AS builder
WORKDIR /app
# Keep in sync with "packageManager" in package.json.
RUN npm install -g pnpm@12.10.1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Standalone output for minimal runtime image
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV UPLOAD_DIR=/data/uploads

LABEL org.opencontainers.image.title="LinkForge" \
      org.opencontainers.image.description="Open-source link-in-bio, creator storefront and blog platform" \
      org.opencontainers.image.source="https://github.com/SudhirDevOps1/LinkForge" \
      org.opencontainers.image.url="https://github.com/SudhirDevOps1/LinkForge" \
      org.opencontainers.image.licenses="MIT"

RUN addgroup -S linkforge && adduser -S linkforge -G linkforge

COPY --from=builder --chown=linkforge:linkforge /app/public ./public
COPY --from=builder --chown=linkforge:linkforge /app/.next/standalone ./
COPY --from=builder --chown=linkforge:linkforge /app/.next/static ./.next/static
RUN mkdir -p /data/uploads && chown linkforge:linkforge /data

USER linkforge
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1 || exit 1

CMD ["node", "server.js"]
