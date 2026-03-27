# Multi-stage Dockerfile
# Usage:
#   Local dev: docker build -t codegate:dev --target dev .
#   Production: docker build -t codegate:prod --target prod .

# ── Stage 1: Dependencies ─────────────────────────────────────────
FROM node:20-alpine AS dependencies
WORKDIR /app

RUN apk add --no-cache openssl

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install all dependencies (including dev for building)
RUN npm install --legacy-peer-deps

# ── Stage 2: Build (TypeScript → JavaScript) ──────────────────────
FROM dependencies AS builder
WORKDIR /app

# Copy source code
COPY src ./src
COPY prisma ./prisma

# Build TypeScript
RUN npm run build

# Generate Prisma client
RUN npx prisma generate

# ── Stage 3: Production (minimal, optimized) ──────────────────────
FROM node:20-alpine AS prod
WORKDIR /app

RUN apk add --no-cache openssl

# Copy only production dependencies
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/package*.json ./

# Copy built application
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

# Copy Prisma client
RUN npx prisma generate

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => { if (r.statusCode !== 200) throw new Error('Not healthy'); })"

# Start server + notification worker
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]

# ── Stage 4: Development (with hot-reload & debugging) ────────────
FROM dependencies AS dev
WORKDIR /app

# Install additional dev tools
RUN npm install -g ts-node nodemon

# Copy source code
COPY src ./src
COPY prisma ./prisma
COPY tsconfig.json ./

# Generate Prisma client
RUN npx prisma generate

# Expose ports
EXPOSE 3000 9229

# Set NODE_ENV
ENV NODE_ENV=development

# Regenerate Prisma client at startup so the correct binary lands in the
# mounted node_modules volume, then start with hot-reload
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && nodemon --exec ts-node src/server.ts --watch src"]