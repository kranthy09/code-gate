# Deployment Phase 02 — Docker Setup

## Goal
Understand the Dockerfile multi-stage build and how to create production-ready images.

---

## Dockerfile Overview

The `Dockerfile` uses **multi-stage build** to create different images for different environments:

### 4 Stages

1. **`dependencies`** — Install npm packages
2. **`builder`** — Compile TypeScript to JavaScript
3. **`prod`** — Minimal production image (~200MB)
4. **`dev`** — Development image with hot-reload (~800MB)

### Usage
```bash
# Development (with hot-reload, debugging)
docker build -t codegate:dev --target dev .
docker run -it -p 3000:3000 -v $(pwd)/src:/app/src codegate:dev

# Production (optimized, minimal)
docker build -t codegate:prod --target prod .
docker run -p 3000:3000 codegate:prod
```

---

## Building Images Locally

### 1. Build Production Image
```bash
# From project root
docker build -t codegate:latest --target prod .

# Verify
docker images codegate
```

### 2. Test Production Image
```bash
# Run with environment variables
docker run \
  -p 3000:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e REDIS_URL="redis://redis:6379" \
  -e JWT_SECRET="test_secret" \
  codegate:latest

# Check health
curl http://localhost:3000/health
```

### 3. Build Development Image (local testing)
```bash
docker build -t codegate:dev --target dev .

# Run with source code mount (hot-reload)
docker run -it \
  -p 3000:3000 \
  -p 9229:9229 \
  -v $(pwd)/src:/app/src \
  -e DATABASE_URL="postgresql://postgres:postgres@postgres:5432/codegate" \
  codegate:dev
```

---

## Image Sizes

| Image | Target | Size | Notes |
|-------|--------|------|-------|
| `codegate:prod` | prod | ~180MB | No dev deps, minified |
| `codegate:dev` | dev | ~850MB | ts-node, nodemon, debugging |

**Production recommendation:** Use `prod` target for all deployments.

---

## Docker Registry (ECR / Docker Hub)

### Push to AWS ECR

```bash
# 1. Create repository (one-time)
aws ecr create-repository --repository-name codegate

# 2. Get login token
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com

# 3. Tag image
docker tag codegate:latest $ECR_URL/codegate:latest
docker tag codegate:latest $ECR_URL/codegate:$(git rev-parse --short HEAD)

# 4. Push
docker push $ECR_URL/codegate:latest
docker push $ECR_URL/codegate:$(git rev-parse --short HEAD)

# 5. Verify
aws ecr describe-images --repository-name codegate
```

### Push to Docker Hub

```bash
# 1. Login
docker login

# 2. Tag image
docker tag codegate:latest your-username/codegate:latest

# 3. Push
docker push your-username/codegate:latest
```

---

## Dockerfile Breakdown

### Stage 1: Dependencies
```dockerfile
FROM node:20-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
COPY tsconfig.json ./
RUN npm ci
```
- Uses `npm ci` (clean install) for reproducibility
- **Size:** ~350MB (node image + deps)

### Stage 2: Builder
```dockerfile
FROM dependencies AS builder
COPY src ./src
COPY prisma ./prisma
RUN npm run build
RUN npx prisma generate
```
- Compiles TypeScript → JavaScript in `dist/`
- Generates Prisma client

### Stage 3: Production
```dockerfile
FROM node:20-alpine AS prod
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
RUN npx prisma generate
EXPOSE 3000
CMD ["node", "dist/server.js"]
```
- **Only copies:** compiled code + production deps + Prisma files
- **Excludes:** TypeScript, dev tools, source maps
- **Result:** ~180MB final image

### Stage 4: Development
```dockerfile
FROM dependencies AS dev
RUN npm install -g ts-node nodemon
COPY src ./src
COPY prisma ./prisma
ENV NODE_ENV=development
CMD ["nodemon", "--exec", "ts-node", "src/server.ts"]
```
- Keeps all dev dependencies
- Runs TypeScript directly (no compilation step)
- Auto-reloads on file changes

---

## Health Check

Both images include a health check:

```dockerfile
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => { if (r.statusCode !== 200) throw new Error('Not healthy'); })"
```

### Verify health check works:
```bash
docker run --name test-codegate codegate:prod
docker ps  # Check STATUS column for "healthy"
docker inspect test-codegate | jq '.State.Health'
```

---

## Environment Variables in Docker

### Passing at Runtime
```bash
docker run \
  -e DATABASE_URL="postgresql://..." \
  -e JWT_SECRET="..." \
  -e REDIS_URL="..." \
  codegate:latest
```

### Using .env File
```bash
docker run --env-file .env.prod codegate:latest
```

### Verifying in Container
```bash
docker run -e JWT_SECRET="test" codegate:latest env | grep JWT
```

---

## Multi-Container with docker-compose

### Local (includes all services)
```bash
docker compose -f docker-compose.dev.yml up -d
```

### Production (API + worker only)
```bash
docker compose -f docker-compose.prod.yml \
  --env-file .env.prod \
  up -d
```

---

## Optimization Tips

### 1. Reduce Final Image Size
- ✅ Multi-stage build (we're doing this)
- ✅ Use Alpine base image (we're doing this)
- ✅ Don't include source code in prod (we're doing this)
- ✅ Prune npm cache: `npm ci --prefer-offline`

### 2. Faster Builds
```bash
# Build with cache (default)
docker build -t codegate:latest .

# Force no-cache (slow, rebuilds everything)
docker build --no-cache -t codegate:latest .
```

### 3. Security
- ✅ Run as non-root user (Alpine node image does this)
- ✅ Minimal attack surface (prod image has no dev tools)
- ✅ Don't include secrets in image (use environment variables)

---

## Container Logs

### View Logs (live)
```bash
docker logs -f codegate-api
```

### Save Logs to File
```bash
docker logs codegate-api > logs.txt 2>&1
```

### JSON Logging (parse structured logs)
```bash
docker logs --format json codegate-api | jq '.log'
```

---

## Troubleshooting

### Image won't build
```bash
# Check for TypeScript errors
npm run build

# Check Prisma schema
npx prisma validate

# Clear Docker cache and rebuild
docker build --no-cache -t codegate:latest .
```

### Image too large
```bash
# Check layers
docker history codegate:latest

# Identify fat layers and optimize
```

### Container exits immediately
```bash
docker run codegate:latest
docker logs <container-id>
```

---

## Acceptance Criteria

- ✅ `docker build` completes without errors
- ✅ Production image is ~180MB
- ✅ Container starts and health check passes
- ✅ `/health` endpoint returns 200 inside container
- ✅ Image pushes to registry successfully
- ✅ Image can be pulled and run on different machine
- ✅ Logs are readable via `docker logs`

---

## Next Steps

Once image is validated:
1. Push to registry (ECR or Docker Hub)
2. Move to `03-staging-deployment.md` to deploy