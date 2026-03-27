# CodeGate — Deployment

## Local Development Stack

```bash
# Start PostgreSQL + Redis + Judge0
docker compose -f docker-compose.dev.yml up -d

# Run migrations + seed
npx prisma migrate dev
npx ts-node src/seed.ts

# Start server (includes notification worker)
npm run dev
```

---

## `docker-compose.dev.yml`

```yaml
version: '3.9'
services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: codegate
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  judge0-server:
    image: judge0/judge0:1.13.1
    ports: ["2358:2358"]
    environment:
      REDIS_URL: redis://redis:6379
      DATABASE_URL: postgres://judge0:judge0@judge0-db:5432/judge0
    depends_on: [redis, judge0-db]

  judge0-workers:
    image: judge0/judge0:1.13.1
    command: ["./scripts/workers"]
    environment:
      REDIS_URL: redis://redis:6379
      DATABASE_URL: postgres://judge0:judge0@judge0-db:5432/judge0
    depends_on: [redis, judge0-db]

  judge0-db:
    image: postgres:13-alpine
    environment:
      POSTGRES_DB: judge0
      POSTGRES_USER: judge0
      POSTGRES_PASSWORD: judge0

volumes:
  pgdata:
```

---

## Environment Variables Reference

| Variable | Required | Default | Notes |
|----------|----------|---------|-------|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `JWT_SECRET` | Yes | — | Min 32 chars; use `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | No | `8h` | e.g. `1h`, `8h`, `24h` |
| `REDIS_URL` | Yes | — | BullMQ connection |
| `JUDGE0_URL` | No | `http://localhost:2358` | Judge0 API base URL |
| `PORT` | No | `3000` | Server port |
| `NODE_ENV` | No | `development` | `production` disables query logging |

### Generate a secure JWT_SECRET
```bash
openssl rand -hex 32
# → copy output to .env as JWT_SECRET=<output>
```

---

## Production Checklist

- [ ] `JWT_SECRET` is a random 256-bit value (never the default)
- [ ] `NODE_ENV=production` is set
- [ ] PostgreSQL has connection pooling (PgBouncer recommended)
- [ ] Redis is configured with `maxmemory-policy noeviction` for BullMQ
- [ ] Run notification worker as a **separate process** (not bundled with API server)
- [ ] Set up database backups
- [ ] Judge0 is network-isolated (not publicly accessible)
- [ ] Health check endpoint `/health` wired into load balancer / container orchestration
- [ ] Log aggregation in place (Fastify logger → JSON → ELK / Datadog / CloudWatch)

---

## Separate Worker Process (Production)

```bash
# API server
node dist/server.js

# Notification worker (separate dyno/container)
node -e "require('./dist/queues/workers/notification.worker')"
```

Or a dedicated `worker.ts` entry point:
```ts
// src/worker.ts
import './queues/workers/notification.worker'
import { connection } from './queues/notification.queue'

process.on('SIGTERM', async () => {
  await connection.quit()
  process.exit(0)
})
```

---

## Database Migrations in CI/CD

```bash
# Run before deploying new release
npx prisma migrate deploy   # applies pending migrations without prompting
npx prisma generate         # regenerate client
```
