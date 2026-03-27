# Deployment Phase 01 — Local Development

## Goal
Get a fully functional local environment running in 5 minutes with all required services.

---

## Prerequisites
- Docker & Docker Compose installed
- Node 20+
- Git
- ~2GB free disk space

---

## Step 1: Clone & Configure (1 min)

```bash
git clone https://github.com/your-org/codegate.git
cd codegate
cp .env.example .env
```

### What `.env` contains:
```env
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/codegate
JWT_SECRET=a_long_random_secret_change_this_in_production
JWT_EXPIRES_IN=8h
REDIS_URL=redis://redis:6379
JUDGE0_URL=http://judge0-server:2358
```

---

## Step 2: Start Docker Services (1 min)

```bash
docker compose -f docker-compose.dev.yml up -d
```

This boots:
- **PostgreSQL 15** on `localhost:5432`
- **Redis 7** on `localhost:6379`
- **Judge0 API** on `localhost:2358`
- **Adminer** (DB GUI) on `localhost:8080`
- **Redis Commander** (Queue GUI) on `localhost:8081`

### Verify services are healthy:
```bash
docker ps

# All should show "healthy" in STATUS column
# If not, wait 10 seconds and check again
docker compose -f docker-compose.dev.yml logs postgres
```

### Health checks (optional):
```bash
# Postgres
docker exec codegate-postgres pg_isready -U postgres

# Redis
docker exec codegate-redis redis-cli ping

# Judge0
curl http://localhost:2358/api/statuses
```

---

## Step 3: Install & Migrate (2 min)

```bash
npm install
npx prisma migrate dev
npx ts-node src/seed.ts
```

This:
1. Installs all Node dependencies
2. Runs database migrations (creates 23 tables)
3. Seeds first admin user: `admin@codegate.io` / `Admin@1234`

---

## Step 4: Start Server (1 min)

```bash
npm run dev
```

Expected output:
```
CodeGate running on :3000
```

The server will auto-reload when you change `src/` files (hot-reload enabled).

---

## Step 5: Verify Everything Works (30 sec)

### Health Check
```bash
curl http://localhost:3000/health
# Response: {"status":"ok","timestamp":"2024-..."}
```

### Login & Get Token
```bash
TOKEN=$(curl -s -X POST http://localhost:3000/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}' | jq -r .token)

echo $TOKEN  # JWT token
```

### Protected Route Test
```bash
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/v1/interviewers
# Response: []  (empty, no interviewers yet)
```

### Swagger UI
Open in browser: `http://localhost:3000/docs`

---

## Access Points

| Service | URL | Purpose |
|---------|-----|---------|
| API | `http://localhost:3000/v1` | RESTful endpoints |
| Swagger | `http://localhost:3000/docs` | Interactive API explorer |
| Health | `http://localhost:3000/health` | Service status |
| Adminer | `http://localhost:8080` | Database GUI (user: postgres, pass: postgres) |
| Redis Commander | `http://localhost:8081` | Redis/queue browser |
| Judge0 | `http://localhost:2358/api` | Code execution API |

---

## Database GUI (Adminer)

Open `http://localhost:8080`:
1. **Server:** `postgres`
2. **Username:** `postgres`
3. **Password:** `postgres`
4. **Database:** `codegate`

You can now browse all 23 tables, run SQL queries, etc.

---

## Redis GUI (Redis Commander)

Open `http://localhost:8081` to monitor:
- Job queues (notifications, take-home expiry, etc.)
- In-flight jobs
- Redis memory usage

---

## Common Issues & Fixes

### Port 3000 already in use
```bash
# Find what's using it
lsof -i :3000

# Use a different port
PORT=3001 npm run dev
```

### Docker containers won't start
```bash
# Check logs
docker compose -f docker-compose.dev.yml logs

# Restart
docker compose -f docker-compose.dev.yml restart
docker ps  # Verify
```

### Database migrations fail
```bash
# Reset database (⚠️ deletes all data)
npx prisma migrate reset --force

# Then re-seed
npx ts-node src/seed.ts
```

### Judge0 not executing code
```bash
# Check health
curl http://localhost:2358/api/statuses

# Check workers
curl http://localhost:2358/api/workers

# If stuck, restart
docker compose -f docker-compose.dev.yml restart judge0-server judge0-workers
```

### Postgres won't connect
```bash
# Wait longer (first startup can take 10s)
sleep 10
npx prisma migrate dev

# Or manually test
psql -h localhost -U postgres -d postgres -c "SELECT 1"
```

---

## Development Workflow

### Edit & Test
```bash
# Terminal 1: Server runs with hot-reload
npm run dev

# Terminal 2: Run tests
npm test

# Terminal 3: Use curl or Swagger UI to test
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/v1/skills
```

### View Real-Time Logs
```bash
# API logs
docker compose -f docker-compose.dev.yml logs api -f

# Database logs
docker compose -f docker-compose.dev.yml logs postgres -f

# Worker logs
docker compose -f docker-compose.dev.yml logs worker -f
```

### Database Changes
```bash
# After modifying prisma/schema.prisma:
npx prisma migrate dev --name describe_your_changes

# Regenerate Prisma client
npx prisma generate
```

---

## Stop Services (preserve data)
```bash
docker compose -f docker-compose.dev.yml stop
```

## Stop & Clean Up (delete all data)
```bash
docker compose -f docker-compose.dev.yml down -v
```

---

## Next Steps

1. Run the 5 integration tests: `npm test`
2. Follow `sdlc/03-build/` phases to implement features
3. Once MVP is complete, move to `02-docker-setup.md` for production builds
4. Deploy to staging using `docker-compose.prod.yml`

---

## Acceptance Criteria

- ✅ All 6 Docker containers healthy
- ✅ `npm run dev` starts without errors
- ✅ `GET /health` returns 200 OK
- ✅ Login with `admin@codegate.io` / `Admin@1234` succeeds
- ✅ Swagger UI renders at `/docs`
- ✅ Protected routes return 401 without token
- ✅ Database has 23 tables
- ✅ `npm test` passes all 5 tests