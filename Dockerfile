# syntax=docker.io/docker/dockerfile:1

# Keep in step with "packageManager" in package.json.
FROM oven/bun:1.3.6-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat curl
WORKDIR /app

COPY bun.lock package.json ./
RUN bun install --frozen-lockfile

# Lint, typecheck and unit tests. CI builds this stage first (test-target:
# test) and only builds and pushes the image when it passes. The
# Convex function tests use Vitest, which runs on Node; Bun is copied in to
# run the package scripts and the `bun test` suites.
FROM node:22-alpine AS test
WORKDIR /app
COPY --from=deps /usr/local/bin/bun /usr/local/bin/bun
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run lint && bun run typecheck && bun run test

# Rebuild the source code only when needed. Bun installs the dependencies,
# but Next.js builds under Node (the same major as the runner): running
# `next build` on Bun 1.3.6 crashes while collecting page data.
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Public values inlined into the client bundle at build time. They are
# visible in the image and the browser, so nothing secret belongs here;
# server-only settings (SITE_URL, BEDROCKNEXUS_API_URL, ...) are runtime
# environment variables set in Coolify.
ARG NEXT_PUBLIC_CONVEX_URL
ARG NEXT_PUBLIC_CONVEX_SITE_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_API_URL
# Optional: without it the Sentry SDK sends nothing.
ARG NEXT_PUBLIC_SENTRY_DSN
# Set to 1 once a launcher release that opens bedrocknexus:// links is out.
ARG NEXT_PUBLIC_APP_LINKS
# The commit being built; Sentry groups errors by this release.
ARG SENTRY_RELEASE

ENV NEXT_TELEMETRY_DISABLED=1

ENV NEXT_PUBLIC_CONVEX_URL=${NEXT_PUBLIC_CONVEX_URL}
ENV NEXT_PUBLIC_CONVEX_SITE_URL=${NEXT_PUBLIC_CONVEX_SITE_URL}
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_SENTRY_DSN=${NEXT_PUBLIC_SENTRY_DSN}
ENV NEXT_PUBLIC_APP_LINKS=${NEXT_PUBLIC_APP_LINKS}
ENV SENTRY_RELEASE=${SENTRY_RELEASE}

# Secrets are supplied by the deployment environment, never copied into images.
# The optional SENTRY_AUTH_TOKEN build secret uploads source maps to Sentry;
# without it the build skips the upload.
RUN --mount=type=secret,id=SENTRY_AUTH_TOKEN,env=SENTRY_AUTH_TOKEN     BROWSERSLIST_IGNORE_OLD_DATA=true node node_modules/next/dist/bin/next build

# Production image, copy all the files and run next
FROM node:22-alpine AS runner
WORKDIR /app

RUN apk add --no-cache curl

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 coolify
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:coolify /app/.next/standalone ./
COPY --from=builder --chown=nextjs:coolify /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
HEALTHCHECK --interval=30s --timeout=30s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]
