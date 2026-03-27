# Multi-stage Dockerfile for Frontend
# Usage:
#   Dev:   docker build -f frontend/Dockerfile --target dev -t codegate-frontend:dev .
#   Prod:  docker build -f frontend/Dockerfile --target prod -t codegate-frontend:prod .

# ── Stage 1: Dependencies ──────────────────────────────────────
FROM node:20-alpine AS dependencies
WORKDIR /app

# Copy package files
COPY frontend/package*.json ./

# Install dependencies
RUN npm install --legacy-peer-deps

# ── Stage 2: Build (TypeScript → JavaScript + Bundle) ─────────
FROM dependencies AS builder
WORKDIR /app

# Copy source code
COPY frontend/src ./src
COPY frontend/tsconfig.json ./
COPY frontend/tsconfig.node.json ./
COPY frontend/vite.config.ts ./
COPY frontend/tailwind.config.js ./
COPY frontend/postcss.config.js ./
COPY frontend/index.html ./

# Build with Vite
RUN npm run build

# ── Stage 3: Production (Serve Static) ──────────────────────
FROM node:20-alpine AS prod
WORKDIR /app

# Install serve to serve static files
RUN npm install -g serve

# Copy built files
COPY --from=builder /app/dist ./dist

# Expose port
EXPOSE 5173

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:5173 || exit 1

# Serve static files
CMD ["serve", "-s", "dist", "-l", "5173"]

# ── Stage 4: Development (with hot-reload) ────────────────────
FROM dependencies AS dev
WORKDIR /app

# Copy source code
COPY frontend/src ./src
COPY frontend/tsconfig.json ./
COPY frontend/tsconfig.node.json ./
COPY frontend/vite.config.ts ./
COPY frontend/tailwind.config.js ./
COPY frontend/postcss.config.js ./
COPY frontend/index.html ./
COPY frontend/.env.example .env.local

# Expose ports
EXPOSE 5173

# Set NODE_ENV
ENV NODE_ENV=development
ENV VITE_API_URL=http://localhost:3000

# Start Vite dev server
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
