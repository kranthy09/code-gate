# Complete Docker Setup Guide - CodeGate Platform

Everything orchestrated with Docker Compose for seamless development and deployment.

---

## 🚀 ONE-COMMAND START (Everything)

```bash
docker compose -f docker-compose.dev.yml up -d
```

This single command starts ALL services:
- ✅ PostgreSQL database
- ✅ Redis cache
- ✅ Piston code executor
- ✅ Backend API server (Fastify)
- ✅ Frontend app (React)
- ✅ Adminer (Database GUI)
- ✅ Redis Commander (Cache GUI)

---

## 📋 Complete Service Architecture

```
┌─────────────────────────────────────────────────────┐
│         Docker Compose Network (codegate-net)       │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌──────────────┐     ┌──────────────┐             │
│  │  Frontend    │     │   Backend    │             │
│  │  :5173       │────▶│   :3000      │             │
│  │  (React)     │     │  (Fastify)   │             │
│  └──────────────┘     └──────────────┘             │
│                            │                       │
│         ┌──────────────────┼──────────────────┐    │
│         │                  │                  │    │
│    ┌────▼─────┐      ┌────▼─────┐      ┌────▼─┐  │
│    │PostgreSQL│      │ Redis    │      │Piston│  │
│    │ :5432    │      │ :6379    │      │:2000 │  │
│    └──────────┘      └──────────┘      └──────┘  │
│         │                  │                      │
│    ┌────▼─────────┐   ┌────▼──────────┐          │
│    │   Adminer    │   │ Redis Commander│         │
│    │   :8080      │   │   :8081        │         │
│    └──────────────┘   └────────────────┘         │
│                                                   │
└─────────────────────────────────────────────────────┘
```

---

## 🎯 Quick Commands

### Start All Services
```bash
docker compose -f docker-compose.dev.yml up -d
```

### View All Containers
```bash
docker compose -f docker-compose.dev.yml ps
```

### View Logs
```bash
# All services
docker compose -f docker-compose.dev.yml logs -f

# Specific service
docker compose -f docker-compose.dev.yml logs -f backend
docker compose -f docker-compose.dev.yml logs -f frontend
docker compose -f docker-compose.dev.yml logs -f piston
```

### Stop All Services
```bash
docker compose -f docker-compose.dev.yml stop
```

### Stop and Remove Everything
```bash
docker compose -f docker-compose.dev.yml down
```

### Complete Cleanup (removes volumes too)
```bash
docker compose -f docker-compose.dev.yml down -v
```

### Restart All Services
```bash
docker compose -f docker-compose.dev.yml restart
```

### Restart Specific Service
```bash
docker compose -f docker-compose.dev.yml restart backend
docker compose -f docker-compose.dev.yml restart frontend
```

---

## 📊 Service Details

### **PostgreSQL (postgres:15)**
- **Container**: codegate-postgres
- **Port**: 5432
- **Default User**: postgres
- **Default Password**: postgres
- **Default Database**: codegate
- **Access**: `psql -h localhost -U postgres -d codegate`

### **Redis (redis:7)**
- **Container**: codegate-redis
- **Port**: 6379
- **Access**: `redis-cli -p 6379`
- **GUI**: http://localhost:8081

### **Piston (Code Executor)**
- **Container**: codegate-piston
- **Port**: 2000
- **API**: http://localhost:2000/api/v1
- **Test**: `curl http://localhost:2000/api/v1/languages`

### **Backend API (Fastify)**
- **Container**: codegate-backend
- **Port**: 3000
- **Environment**: Development (with hot reload)
- **API**: http://localhost:3000
- **Docs**: http://localhost:3000/docs
- **Health**: http://localhost:3000/health
- **Debugger**: :9229 (Node.js debugger)
- **Source**: Mounted from `./src` (hot reload enabled)

### **Frontend (React + Vite)**
- **Container**: codegate-frontend
- **Port**: 5173
- **Environment**: Development (with hot reload)
- **URL**: http://localhost:5173
- **Source**: Mounted from `./frontend/src` (hot reload enabled)
- **API**: Connected to http://localhost:3000

### **Adminer (Database GUI)**
- **Container**: adminer
- **Port**: 8080
- **URL**: http://localhost:8080
- **Login**: postgres / postgres / codegate

### **Redis Commander (Cache GUI)**
- **Container**: redis-commander
- **Port**: 8081
- **URL**: http://localhost:8081

---

## 🔄 Complete Workflow

### Step 1: Start All Services
```bash
docker compose -f docker-compose.dev.yml up -d
```

Wait for all to be healthy (30 seconds):
```bash
docker compose -f docker-compose.dev.yml ps
```

Output should show all services `Up`:
```
NAME                 STATUS
codegate-postgres    Up (healthy)
codegate-redis       Up (healthy)
codegate-piston      Up (healthy)
codegate-backend     Up (healthy)
codegate-frontend    Up (healthy)
adminer              Up
redis-commander      Up
```

### Step 2: Initialize Database
```bash
docker compose -f docker-compose.dev.yml exec backend npx prisma migrate dev
```

### Step 3: Seed Database
```bash
docker compose -f docker-compose.dev.yml exec backend npm run db:seed
```

### Step 4: Access Application

Open in browser:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000/docs
- **Database GUI**: http://localhost:8080
- **Redis GUI**: http://localhost:8081

### Step 5: Start Using

1. Open http://localhost:5173
2. Write code in editor
3. Click "Run Code"
4. See results

---

## 🧪 Testing Commands

### Test All Services
```bash
# Test Frontend
curl http://localhost:5173

# Test Backend
curl http://localhost:3000/health

# Test Piston
curl http://localhost:2000/api/v1/languages | head -c 100

# Test Database
docker compose -f docker-compose.dev.yml exec postgres psql -U postgres -d codegate -c "SELECT 1"

# Test Redis
docker compose -f docker-compose.dev.yml exec redis redis-cli ping
```

### Execute Code via API
```bash
curl -X POST http://localhost:3000/sessions/test-123/code-submissions \
  -H "Content-Type: application/json" \
  -d '{
    "questionId": "q-123",
    "language": "PYTHON",
    "code": "print(42)"
  }'
```

### Connect to Database Directly
```bash
docker compose -f docker-compose.dev.yml exec postgres psql -U postgres -d codegate
```

### View Redis Data
```bash
docker compose -f docker-compose.dev.yml exec redis redis-cli
```

Inside redis-cli:
```
KEYS *                    # See all keys
GET key_name              # Get value
FLUSHDB                   # Clear database
```

---

## 🔍 Debugging

### View Container Logs
```bash
# All logs
docker compose -f docker-compose.dev.yml logs -f

# Backend logs
docker compose -f docker-compose.dev.yml logs -f backend

# Frontend logs
docker compose -f docker-compose.dev.yml logs -f frontend

# Follow piston execution
docker compose -f docker-compose.dev.yml logs -f piston
```

### Execute Command in Container
```bash
# In backend container
docker compose -f docker-compose.dev.yml exec backend sh

# In frontend container
docker compose -f docker-compose.dev.yml exec frontend sh

# In database container
docker compose -f docker-compose.dev.yml exec postgres psql -U postgres -d codegate
```

### Inspect Service Config
```bash
docker compose -f docker-compose.dev.yml config backend
```

### Check Service Health
```bash
docker compose -f docker-compose.dev.yml ps --format "table {{.Names}}\t{{.Status}}"
```

---

## 📝 Environment Variables

### Backend Configuration
```env
NODE_ENV: development
DATABASE_URL: postgresql://postgres:postgres@postgres:5432/codegate
REDIS_URL: redis://redis:6379
JUDGE0_URL: http://piston:2000
JWT_SECRET: change-this-to-a-random-256bit-secret-before-production
JWT_EXPIRES_IN: 8h
PORT: 3000
```

### Frontend Configuration
```env
NODE_ENV: development
VITE_API_URL: http://localhost:3000
```

To override, create `.env.docker` and pass to compose:
```bash
docker compose --env-file .env.docker -f docker-compose.dev.yml up -d
```

---

## 🛑 Troubleshooting

### Service Won't Start
```bash
# Check logs
docker compose -f docker-compose.dev.yml logs service_name

# Restart service
docker compose -f docker-compose.dev.yml restart service_name

# Remove and restart
docker compose -f docker-compose.dev.yml down
docker compose -f docker-compose.dev.yml up -d
```

### Port Already in Use
```bash
# Find process using port
lsof -i :3000
lsof -i :5173
lsof -i :5432

# Kill process
kill -9 <PID>

# Or stop Docker and start fresh
docker compose -f docker-compose.dev.yml down
docker system prune -f
docker compose -f docker-compose.dev.yml up -d
```

### Frontend Can't Connect to Backend
```bash
# Check backend is healthy
docker compose -f docker-compose.dev.yml ps backend

# Check logs
docker compose -f docker-compose.dev.yml logs backend

# Verify backend is responding
curl http://localhost:3000/health

# Restart frontend
docker compose -f docker-compose.dev.yml restart frontend
```

### Database Not Initialized
```bash
# Run migrations
docker compose -f docker-compose.dev.yml exec backend npx prisma migrate dev

# Seed database
docker compose -f docker-compose.dev.yml exec backend npm run db:seed

# Check database
docker compose -f docker-compose.dev.yml exec postgres psql -U postgres -d codegate -c "\dt"
```

### Code Changes Not Reflecting
```bash
# Frontend (Vite watches automatically, but try refreshing)
# http://localhost:5173 + Ctrl+F5

# Backend (should hot-reload, but restart if needed)
docker compose -f docker-compose.dev.yml restart backend

# If volumes not working:
docker compose -f docker-compose.dev.yml down
docker compose -f docker-compose.dev.yml up -d
```

---

## 📈 Performance Optimization

### Increase Resource Limits (Optional)
Edit `docker-compose.dev.yml` to add resource limits:

```yaml
services:
  backend:
    # ... other config
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M
```

### Enable Docker BuildKit
```bash
export DOCKER_BUILDKIT=1
docker compose -f docker-compose.dev.yml up -d
```

### Prune Unused Resources
```bash
docker system prune -a
docker volume prune
```

---

## 🚀 Production Deployment

### Build Production Images
```bash
# Backend
docker build -t codegate-backend:prod --target prod .

# Frontend
docker build -f frontend/Dockerfile -t codegate-frontend:prod --target prod .
```

### Create Production Compose File
```bash
cp docker-compose.dev.yml docker-compose.prod.yml
# Edit docker-compose.prod.yml to use :prod targets instead of :dev
```

### Deploy to Production
```bash
docker compose -f docker-compose.prod.yml up -d
```

---

## 📊 Service Dependencies

```
frontend    → depends on → backend (healthy)
backend     → depends on → postgres (healthy), redis (healthy), piston (healthy)
adminer     → depends on → postgres
redis-commander → depends on → redis
```

This means:
1. First `postgres`, `redis`, `piston` start
2. Then `backend` starts (waits for all 3 to be healthy)
3. Then `frontend` starts (waits for backend to be healthy)
4. Finally `adminer` and `redis-commander` start

---

## ✅ Verification Checklist

After running `docker compose -f docker-compose.dev.yml up -d`:

- [ ] All containers show in `ps` output
- [ ] All containers show `(healthy)` status
- [ ] `curl http://localhost:3000/health` returns 200
- [ ] `curl http://localhost:5173` returns HTML
- [ ] Open http://localhost:5173 in browser
- [ ] Frontend loads without errors (F12 console)
- [ ] Can submit code and see results
- [ ] Database GUI works at http://localhost:8080
- [ ] Redis GUI works at http://localhost:8081

---

## 📝 Quick Reference

| Task | Command |
|------|---------|
| Start all | `docker compose -f docker-compose.dev.yml up -d` |
| Stop all | `docker compose -f docker-compose.dev.yml stop` |
| View logs | `docker compose -f docker-compose.dev.yml logs -f` |
| View containers | `docker compose -f docker-compose.dev.yml ps` |
| Backend shell | `docker compose -f docker-compose.dev.yml exec backend sh` |
| Database shell | `docker compose -f docker-compose.dev.yml exec postgres psql -U postgres -d codegate` |
| Clean up | `docker compose -f docker-compose.dev.yml down -v` |
| Initialize DB | `docker compose -f docker-compose.dev.yml exec backend npx prisma migrate dev` |
| Seed DB | `docker compose -f docker-compose.dev.yml exec backend npm run db:seed` |

---

**Everything is orchestrated with Docker! No npm commands needed.** 🎉

