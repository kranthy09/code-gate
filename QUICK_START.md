# CodeGate Quick Start Guide

## 🚀 Start in 3 Steps

### Step 1: Start Infrastructure (PostgreSQL, Redis, Judge0)
```bash
docker compose -f docker-compose.dev.yml up -d
```

**Wait ~30 seconds for services to be healthy:**
```bash
docker compose -f docker-compose.dev.yml ps
```

All should show "healthy" ✓

### Step 2: Initialize Database
```bash
# Run migrations and seed data
npx prisma migrate dev
npm run db:seed
```

### Step 3: Start CodeGate Server
```bash
# Option A: Development mode (hot-reload)
npm run dev

# Option B: Production mode
npm run build && npm run start

# Option C: Docker container
docker build -t codegate:dev --target dev .
docker run -it --rm --network codegate_codegate-net --env-file .env -p 3000:3000 codegate:dev
```

---

## ✅ Verify Everything Works

### Check Server Health
```bash
curl http://localhost:3000/health | jq .
```

Expected output:
```json
{
  "status": "ok",
  "timestamp": "2024-03-27T04:00:00Z"
}
```

### Run Full E2E Test
```bash
# Automated test that creates complete interview workflow
chmod +x test-api.sh
./test-api.sh
```

Or manually test with curl:
```bash
# 1. Login
TOKEN=$(curl -s -X POST http://localhost:3000/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}' | jq -r .token)

# 2. Create a skill
curl -s -X POST http://localhost:3000/v1/skills \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Go","domain":"ALGORITHMS"}' | jq .

# 3. View all endpoints
curl http://localhost:3000/docs
```

---

## 🌐 Access Points

| Service | URL | Notes |
|---------|-----|-------|
| **CodeGate API** | http://localhost:3000 | Main API |
| **Swagger Docs** | http://localhost:3000/docs | Try API endpoints here |
| **PostgreSQL GUI** | http://localhost:8080 | User: postgres, Pass: postgres |
| **Redis GUI** | http://localhost:8081 | Monitor queues |
| **Judge0 API** | http://localhost:2358 | Code execution service |

---

## 📊 Database & Debugging

### View Database in GUI
```bash
# Adminer (web-based)
# http://localhost:8080
# User: postgres | Password: postgres | Database: codegate

# Or use Prisma Studio
npx prisma studio
# Opens http://localhost:5555
```

### View Logs
```bash
# All services
docker compose -f docker-compose.dev.yml logs -f

# Specific service
docker compose -f docker-compose.dev.yml logs -f postgres
docker compose -f docker-compose.dev.yml logs -f redis
docker compose -f docker-compose.dev.yml logs -f judge0-server
```

### Direct Database Access
```bash
# PostgreSQL CLI
docker exec -it codegate-postgres psql -U postgres -d codegate

# Then run SQL:
\dt                    -- List tables
SELECT * FROM "User";  -- View users
SELECT * FROM "CommunicationLog" LIMIT 5; -- View notifications
\q                     -- Exit

# Redis CLI
docker exec -it codegate-redis redis-cli
KEYS *                 -- See all keys
LRANGE bull:codegate:notifications:* 0 -1  -- View job queue
```

---

## 🧪 Common Test Commands

### Create Full Interview Workflow

```bash
# Get token
TOKEN=$(curl -s -X POST http://localhost:3000/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}' | jq -r .token)

# Create template
TPL_ID=$(curl -s -X POST http://localhost:3000/v1/templates \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Backend v1"}' | jq -r .id)

# Create role
ROLE_ID=$(curl -s -X POST http://localhost:3000/v1/roles \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"title\":\"Backend Engineer\",\"department\":\"Eng\",\"level\":\"MID\",\"templateId\":\"$TPL_ID\"}" | jq -r .id)

# Create candidate
CAND_ID=$(curl -s -X POST http://localhost:3000/v1/candidates \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"fullName":"John Doe","email":"john@example.com"}' | jq -r .id)

# Create application
APP_ID=$(curl -s -X POST http://localhost:3000/v1/applications \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"candidateId\":\"$CAND_ID\",\"roleId\":\"$ROLE_ID\"}" | jq -r .id)

# Check application
curl -s http://localhost:3000/v1/applications/$APP_ID \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### Test Code Submission (Judge0)

```bash
# Submit Python code
curl -s -X POST http://localhost:3000/v1/sessions/<SESSION_ID>/code-submissions \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "questionId": "<QUESTION_ID>",
    "language": "PYTHON",
    "code": "print(sum([1,2,3]))"
  }' | jq .
```

### Save Whiteboard

```bash
curl -s -X PUT http://localhost:3000/v1/sessions/<SESSION_ID>/whiteboard \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "canvas_data": {
      "elements": [{"type":"rectangle","x":0,"y":0}]
    }
  }' | jq .
```

---

## 🛑 Stop & Cleanup

```bash
# Stop all services (keep data)
docker compose -f docker-compose.dev.yml down

# Stop and delete all data
docker compose -f docker-compose.dev.yml down -v

# Stop server only
Ctrl+C  # In terminal where 'npm run dev' is running

# Remove Docker images
docker rmi codegate:dev codegate:prod
```

---

## 🔧 Troubleshooting

### "Connection refused" on startup

**Problem:** Services not ready yet
```bash
# Solution: Wait longer, check health
docker compose -f docker-compose.dev.yml ps
# Wait until all are "healthy"
```

### "Port 3000 already in use"

```bash
# Find what's using it
lsof -i :3000

# Kill the process
kill -9 <PID>

# Or use a different port
PORT=3001 npm run dev
```

### "Database connection error"

```bash
# Check PostgreSQL is running
docker compose -f docker-compose.dev.yml logs postgres

# Recreate database
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up -d postgres

# Wait ~10 seconds, then init
npx prisma migrate dev
```

### "Authentication failed"

```bash
# Verify you're using correct credentials
# Default admin: admin@codegate.io / Admin@1234

# Or reseed database
npm run db:seed

# Or create a new user via database
docker exec -it codegate-postgres psql -U postgres -d codegate
INSERT INTO "User" (email, password, role) VALUES ('test@codegate.io', 'hashed_pass', 'HIRING_MANAGER');
```

### "Judge0 not available"

```bash
# Check if Judge0 is healthy
docker compose -f docker-compose.dev.yml ps judge0-server

# Test Judge0 API
curl http://localhost:2358/api/statuses

# Check logs
docker compose -f docker-compose.dev.yml logs judge0-server
```

### "Redis connection refused"

```bash
# Check Redis is running
docker compose -f docker-compose.dev.yml ps redis

# Test Redis
docker exec -it codegate-redis redis-cli ping
# Should return: PONG

# Restart Redis
docker compose -f docker-compose.dev.yml restart redis
```

---

## 📚 Useful Resources

- **API Docs:** http://localhost:3000/docs
- **Database GUI:** http://localhost:8080
- **Redis GUI:** http://localhost:8081
- **Full Guide:** See `DOCKER_LOCAL_SETUP.md`

---

## 🎯 Next Steps

1. ✅ Start infrastructure: `docker compose -f docker-compose.dev.yml up -d`
2. ✅ Initialize database: `npx prisma migrate dev && npm run db:seed`
3. ✅ Start server: `npm run dev`
4. ✅ Test API: `./test-api.sh`
5. 📖 Read docs: http://localhost:3000/docs
6. 🗄️ Explore database: http://localhost:8080
7. 🚀 Build features!

---

**Questions or issues?** Check the detailed guide in `DOCKER_LOCAL_SETUP.md`
