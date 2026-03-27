# CodeGate — Interview Management Platform

Complete interview lifecycle platform: role creation → templates → scheduling → evaluations → scorecards → offers.

**Status:** MVP/POC Phase

---

## Quick Start — Local Development

### Prerequisites

- Docker & Docker Compose
- Node 20+
- Git

### 1. Clone & Setup

```bash
git clone <repo>
cd codegate
cp .env.example .env    # See .env.example for all variables
```

### 2. Start Services (one command)

```bash
docker compose -f docker-compose.dev.yml up -d
```

This boots:

- **PostgreSQL 15** (`localhost:5432`)
- **Redis 7** (`localhost:6379`)
- **Judge0** (`localhost:2358`) — code execution engine
- Pre-populated databases

### 3. Install & Migrate

```bash
npm install
npx prisma migrate dev
npx ts-node src/seed.ts         # Create first admin user
```

### 4. Start Server

```bash
npm run dev
```

Server runs on `http://localhost:3000`

```
✓ API: http://localhost:3000/v1/...
✓ Swagger: http://localhost:3000/docs
✓ Health: http://localhost:3000/health
```

### 5. First Login (test admin)

```bash
curl -X POST http://localhost:3000/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}'
```

---

## Architecture — Local vs Production

| Layer             | Local (Dev)               | Production                          |
| ----------------- | ------------------------- | ----------------------------------- |
| **API Server**    | Docker container          | ECS / K8s                           |
| **DB**            | Docker Postgres           | RDS (managed)                       |
| **Cache/Queue**   | Docker Redis              | ElastiCache                         |
| **Code Executor** | Docker Judge0             | Judge0 Cloud / self-hosted cluster  |
| **Logs**          | Console                   | CloudWatch / ELK                    |
| **Network**       | docker-compose (isolated) | VPC, security groups, load balancer |

---

## Deployment Phases

### Phase 1: Local MVP (Now)

✓ Docker Compose for everything
✓ SQLite or local Postgres
✓ Single notification worker thread
**Goal:** Verify business logic end-to-end

### Phase 2: Staging Environment (Before first user)

✓ AWS ECS (API + Worker on separate tasks)
✓ RDS PostgreSQL (managed, automated backups)
✓ ElastiCache Redis (managed, HA)
✓ Secrets in AWS Secrets Manager
**Goal:** Production-like environment, test scaling

### Phase 3: Production (Post-launch)

✓ Load balancer (ALB)
✓ Auto-scaling API servers
✓ Separate worker fleet
✓ CloudWatch + Prometheus monitoring
✓ Disaster recovery & backups
**Goal:** Zero-downtime deployments, high availability

---

## Directory Overview

```
codegate/
├── sdlc/                 ← IMPLEMENTATION GUIDE (read first)
│   ├── 00-overview.md
│   ├── 01-requirements.md
│   ├── 02-design/
│   ├── 03-build/         ← 11 build phases, feed to Claude one at a time
│   ├── 04-tests.md
│   ├── 05-deployment.md
│   └── 06-known-gaps.md
├── docker/
│   ├── Dockerfile        ← Multi-stage for prod
│   ├── docker-compose.dev.yml
│   └── docker-compose.prod.yml
├── src/
├── tests/
├── prisma/
│   └── schema.prisma
├── .env.example
└── package.json
```

---

## Key Files

- **`sdlc/`** — Complete specification (database, requirements, build order, tests, deployment)
- **`docker/`** — Local + production Docker setup
- **`src/`** — Application code (will be built from `sdlc/03-build/` phases)

---

## Common Commands

```bash
# Development
npm run dev                    # Start server + worker
npm run test                   # Run tests
npm run db:studio             # Prisma visual DB editor

# Database
npm run db:migrate            # Apply migrations
npx prisma db seed            # Run seed

# Docker
docker compose -f docker-compose.dev.yml up -d      # Boot local stack
docker compose -f docker-compose.dev.yml logs api    # Watch logs
docker compose -f docker-compose.dev.yml down        # Stop & cleanup

# Production
docker build -t codegate:latest .
docker push <registry>/codegate:latest
docker compose -f docker-compose.prod.yml up -d
```

---

## Debugging

### Server won't start?

```bash
# Check if port 3000 is in use
lsof -i :3000

# Check Docker logs
docker logs codegate-api
```

### Database connection error?

```bash
# Wait for Postgres to be ready
docker exec codegate-postgres pg_isready -U postgres

# Migrations failing?
npx prisma migrate reset --force    # Wipe & re-migrate (dev only!)
```

### Judge0 not executing code?

```bash
curl http://localhost:2358/api/statuses
curl http://localhost:2358/api/languages
```

---

## Next Steps

1. **Read `sdlc/00-overview.md`** — understand domain model and build order
2. **Follow `sdlc/03-build/`** — feed files to Claude in sequence to build features
3. **Run smoke tests** in `sdlc/04-tests.md` once API is complete
4. **Deploy to staging** using `docker-compose.prod.yml` on AWS ECS

---

## Support

- **Architecture questions:** See `sdlc/02-design/`
- **Build issues:** See `sdlc/06-known-gaps.md`
- **Deployment:** See `docker/` folder & `sdlc/05-deployment.md`

## 📋 QUICK COMMAND REFERENCE

### Start everything

docker compose -f docker-compose.dev.yml up -d

### Check status

docker compose -f docker-compose.dev.yml ps

### Initialize database

docker compose -f docker-compose.dev.yml exec backend npx prisma migrate dev

### Seed database

docker compose -f docker-compose.dev.yml exec backend npm run db:seed

### View logs (all)

docker compose -f docker-compose.dev.yml logs -f

### View backend logs

docker compose -f docker-compose.dev.yml logs -f backend

### View frontend logs

docker compose -f docker-compose.dev.yml logs -f frontend

### Restart all

docker compose -f docker-compose.dev.yml restart

### Stop all (keep data)

docker compose -f docker-compose.dev.yml stop

### Remove all (remove data)

docker compose -f docker-compose.dev.yml down -v

### Access backend shell

docker compose -f docker-compose.dev.yml exec backend sh

### Access database

docker compose -f docker-compose.dev.yml exec postgres psql -U postgres -d codegate

### Test APIs

curl http://localhost:3000/health
curl http://localhost:5173
curl http://localhost:2000/api/v1/languages

---

The Problem
Both the frontend and backend Dockerfiles were using npm ci (clean install), which requires an existing package-lock.json file. Since these files didn't exist, the Docker build failed immediately.

The Solution
Changed both Dockerfiles to use npm install --legacy-peer-deps instead:

✅ Dockerfile (backend) - line 15
✅ frontend/Dockerfile (frontend) - line 14
The --legacy-peer-deps flag allows npm to proceed even if there are minor peer dependency conflicts, which is safer for development environments.
