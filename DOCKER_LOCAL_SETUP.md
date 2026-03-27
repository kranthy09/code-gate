# CodeGate Local Development Setup with Docker

## Quick Start

### 1. Start All Services (PostgreSQL, Redis, Judge0, Adminer, Redis Commander)

```bash
# Start all infrastructure services
docker compose -f docker-compose.dev.yml up -d

# Verify all services are healthy
docker compose -f docker-compose.dev.yml ps
```

**Expected output:**
```
NAME                STATUS
codegate-postgres   Up (healthy)
codegate-redis      Up (healthy)
judge0-db           Up (healthy)
judge0-server       Up (healthy)
judge0-workers      Up (healthy)
adminer             Up
redis-commander     Up
```

### 2. Build CodeGate Docker Image (Optional - for containerized app)

```bash
# Build development image
docker build -t codegate:dev --target dev .

# Build production image
docker build -t codegate:prod --target prod .
```

### 3. Option A: Run CodeGate in Docker Container

```bash
# Run development container with hot-reload
docker run -it --rm \
  --network codegate_codegate-net \
  --env-file .env \
  -p 3000:3000 \
  -v "$(pwd)/src:/app/src" \
  codegate:dev

# Or run production container
docker run -it --rm \
  --network codegate_codegate-net \
  --env-file .env \
  -p 3000:3000 \
  codegate:prod
```

### 3. Option B: Run CodeGate Locally (Node.js on Host)

```bash
# Install dependencies
npm install

# Run database migrations (creates schema)
npx prisma migrate dev

# Seed database with initial data
npm run db:seed

# Start development server with nodemon
npm run dev

# Or build and run production
npm run build
npm run start
```

---

## Service Endpoints

Once running, you can access:

| Service | URL | Purpose |
|---------|-----|---------|
| **CodeGate API** | http://localhost:3000 | Main API server |
| **Swagger/OpenAPI** | http://localhost:3000/docs | API documentation & testing |
| **Health Check** | http://localhost:3000/health | Server health status |
| **Adminer** | http://localhost:8080 | PostgreSQL GUI (user: postgres, pass: postgres) |
| **Redis Commander** | http://localhost:8081 | Redis GUI |
| **Judge0 API** | http://localhost:2358 | Code execution service |
| **PostgreSQL** | localhost:5432 | Database (user: postgres, pass: postgres) |
| **Redis** | localhost:6379 | Message queue & cache |

---

## Database Setup

### Initialize Database Schema

```bash
# Run migrations (creates all tables)
npx prisma migrate dev

# Or directly apply schema
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# View database in Prisma Studio
npx prisma studio
```

### Seed Initial Data

```bash
# Seeds admin user and sample data
npm run db:seed
```

**Default Admin Credentials:**
- Email: `admin@codegate.io`
- Password: `Admin@1234`

---

## Testing the API

### 1. Get Authentication Token

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "admin@codegate.io",
    "password": "Admin@1234"
  }' | jq -r .token)

echo "Token: $TOKEN"
```

### 2. Test Health Endpoint

```bash
curl -s http://localhost:3000/health | jq .
```

### 3. Create a Skill

```bash
curl -s -X POST http://localhost:3000/v1/skills \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Go Programming",
    "domain": "ALGORITHMS"
  }' | jq .
```

### 4. Create Interview Template

```bash
TEMPLATE=$(curl -s -X POST http://localhost:3000/v1/templates \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Backend Engineer Interview v1",
    "description": "Complete backend engineer interview process"
  }')

TEMPLATE_ID=$(echo $TEMPLATE | jq -r .id)
echo "Template ID: $TEMPLATE_ID"
```

### 5. Add Stage to Template

```bash
STAGE=$(curl -s -X POST http://localhost:3000/v1/templates/$TEMPLATE_ID/stages \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "DSA Round",
    "type": "DSA",
    "durationMins": 60,
    "minEvaluators": 2,
    "passScoreThreshold": 3.0,
    "stageTool": "CODE_EDITOR"
  }')

STAGE_ID=$(echo $STAGE | jq -r .id)
echo "Stage ID: $STAGE_ID"
```

### 6. Create a Role

```bash
ROLE=$(curl -s -X POST http://localhost:3000/v1/roles \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{
    \"title\": \"Senior Backend Engineer\",
    \"department\": \"Engineering\",
    \"level\": \"SENIOR\",
    \"templateId\": \"$TEMPLATE_ID\"
  }")

ROLE_ID=$(echo $ROLE | jq -r .id)
echo "Role ID: $ROLE_ID"
```

### 7. Register a Candidate

```bash
CANDIDATE=$(curl -s -X POST http://localhost:3000/v1/candidates \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "fullName": "Jane Doe",
    "email": "jane.doe@example.com",
    "resumeUrl": "https://example.com/resume.pdf"
  }')

CANDIDATE_ID=$(echo $CANDIDATE | jq -r .id)
echo "Candidate ID: $CANDIDATE_ID"
```

### 8. Create Application

```bash
APPLICATION=$(curl -s -X POST http://localhost:3000/v1/applications \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{
    \"candidateId\": \"$CANDIDATE_ID\",
    \"roleId\": \"$ROLE_ID\"
  }")

APP_ID=$(echo $APPLICATION | jq -r .id)
echo "Application ID: $APP_ID"
```

### 9. View Application Status

```bash
curl -s http://localhost:3000/v1/applications/$APP_ID \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### 10. Check Scorecard (before sessions)

```bash
curl -s http://localhost:3000/v1/applications/$APP_ID/scorecard \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### 11. Get Communication History

```bash
curl -s "http://localhost:3000/v1/communications?applicationId=$APP_ID" \
  -H "Authorization: Bearer $TOKEN" | jq .
```

---

## Advanced Testing

### Full E2E Flow with Session

```bash
#!/bin/bash
set -e

# Get token
TOKEN=$(curl -s -X POST http://localhost:3000/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}' | jq -r .token)

# Create interviewer
INTERVIEWER=$(curl -s -X POST http://localhost:3000/v1/interviewers \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "John Smith",
    "email": "john@codegate.io",
    "role": "HIRING_MANAGER"
  }')
INTERVIEWER_ID=$(echo $INTERVIEWER | jq -r .id)

# Create session
SESSION=$(curl -s -X POST http://localhost:3000/v1/applications/$APP_ID/sessions \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{
    \"scheduledAt\": \"$(date -u -d '+1 hour' +%Y-%m-%dT%H:%M:%SZ)\",
    \"meetingUrl\": \"https://meet.google.com/abc-def-ghi\",
    \"panel\": [
      {
        \"interviewerId\": \"$INTERVIEWER_ID\",
        \"role\": \"LEAD\"
      }
    ]
  }")
SESSION_ID=$(echo $SESSION | jq -r .id)

echo "Session created: $SESSION_ID"

# Start session
curl -s -X POST http://localhost:3000/v1/sessions/$SESSION_ID/start \
  -H "Authorization: Bearer $TOKEN"

# Submit code to Judge0
SUBMISSION=$(curl -s -X POST http://localhost:3000/v1/sessions/$SESSION_ID/code-submissions \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "questionId": "some-question-id",
    "language": "PYTHON",
    "code": "print(\"Hello, World!\")"
  }')

echo "Code submission: $SUBMISSION"

# Complete session
curl -s -X POST http://localhost:3000/v1/sessions/$SESSION_ID/complete \
  -H "Authorization: Bearer $TOKEN"

# Compute scorecard
curl -s http://localhost:3000/v1/applications/$APP_ID/scorecard \
  -H "Authorization: Bearer $TOKEN" | jq .

echo "E2E flow complete!"
```

---

## Debugging & Monitoring

### View Logs

```bash
# CodeGate logs
docker compose -f docker-compose.dev.yml logs -f codegate

# PostgreSQL logs
docker compose -f docker-compose.dev.yml logs -f postgres

# Redis logs
docker compose -f docker-compose.dev.yml logs -f redis

# Judge0 logs
docker compose -f docker-compose.dev.yml logs -f judge0-server
```

### Access Databases

```bash
# Connect to PostgreSQL
docker exec -it codegate-postgres psql -U postgres -d codegate

# Common SQL queries:
# \dt                 -- List all tables
# SELECT * FROM "User"; -- View users
# SELECT * FROM "CommunicationLog"; -- View sent notifications

# Connect to Redis
docker exec -it codegate-redis redis-cli

# Common Redis commands:
# KEYS *              -- List all keys
# GET key_name        -- Get value
# LRANGE queue 0 -1   -- View queue jobs
```

### Prisma Studio (Visual Database Editor)

```bash
npx prisma studio
# Opens http://localhost:5555 for visual database editing
```

---

## Stop & Clean Up

```bash
# Stop all services (keep data)
docker compose -f docker-compose.dev.yml down

# Stop and remove all volumes (delete all data)
docker compose -f docker-compose.dev.yml down -v

# Remove only the app container
docker rm codegate -f

# Remove Docker image
docker rmi codegate:dev codegate:prod
```

---

## Environment Variables

Edit `.env` file to customize:

```env
PORT=3000                                           # API server port
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/codegate
JWT_SECRET=change-this-to-a-random-256bit-secret   # Change before production!
JWT_EXPIRES_IN=8h
REDIS_URL=redis://localhost:6379
JUDGE0_URL=http://localhost:2358
NODE_ENV=development
```

---

## Troubleshooting

### Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill process
kill -9 <PID>

# Or change port in .env
PORT=3001
```

### Database Connection Error

```bash
# Verify PostgreSQL is running
docker compose -f docker-compose.dev.yml ps postgres

# Check logs
docker compose -f docker-compose.dev.yml logs postgres

# Recreate database
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up -d postgres
```

### Redis Connection Error

```bash
# Verify Redis is running
docker compose -f docker-compose.dev.yml ps redis

# Test Redis connection
docker exec -it codegate-redis redis-cli ping
# Should return: PONG
```

### Judge0 Not Available

```bash
# Verify Judge0 services are healthy
docker compose -f docker-compose.dev.yml ps judge0-server judge0-workers

# Test Judge0 API
curl http://localhost:2358/api/statuses
```

### Notification Worker Not Processing Jobs

```bash
# Check BullMQ queue status in Redis
docker exec -it codegate-redis redis-cli LLEN 'bull:codegate:notifications:*'

# View worker logs
npm run dev
# Look for: "notificationWorker" startup messages
```

---

## Performance Tips

1. **Database Optimization:**
   ```bash
   # Create indexes for frequently queried fields
   npx prisma db execute --stdin < src/seed.sql
   ```

2. **Redis Memory:**
   ```bash
   # Monitor Redis memory usage
   docker exec codegate-redis redis-cli info memory
   ```

3. **Judge0 Caching:**
   - Results are cached in Redis, check `REDIS_URL` in env

4. **Concurrent Limits:**
   - Judge0 workers: 5 (configurable in environment)
   - BullMQ concurrency: 5 (configurable in notification.queue.ts)

---

## Next Steps

- 📖 Read API docs: http://localhost:3000/docs
- 🗄️ View database: http://localhost:8080 (Adminer)
- 🔍 Monitor Redis: http://localhost:8081 (Redis Commander)
- 📝 Check logs: `docker compose -f docker-compose.dev.yml logs -f`
- ✅ Run tests: `npm test`
