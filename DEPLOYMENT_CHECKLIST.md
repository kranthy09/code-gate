# Deployment & Launch Checklist

Complete checklist for deploying the CodeGate platform with Piston-integrated code execution.

## 🔧 Pre-Deployment Setup

### Backend Preparation
- [ ] PostgreSQL database configured and accessible
- [ ] Redis instance running and healthy
- [ ] Piston container running (`docker ps` shows piston)
- [ ] Environment variables set in `.env`
- [ ] Database migrations applied: `npx prisma migrate deploy`
- [ ] Database seeded: `npm run db:seed`
- [ ] Swagger UI accessible: http://localhost:3000/docs

### Frontend Preparation
- [ ] Dependencies installed: `cd frontend && npm install`
- [ ] `.env.local` created with correct `VITE_API_URL`
- [ ] Built successfully: `npm run build` (no errors)
- [ ] Production build tested: `npm run preview`
- [ ] All components load without console errors

## 🧪 Testing Checklist

### Backend Tests
- [ ] Health check passes: `curl http://localhost:3000/health`
- [ ] Piston API accessible: `curl http://localhost:2000/api/v1/languages`
- [ ] Database connection works: `npx prisma db execute --stdin`
- [ ] Redis connection works: Check logs
- [ ] Test API script passes: `./test-api.sh`

### Frontend Tests
- [ ] All components render without errors
- [ ] Monaco editor loads and responds to input
- [ ] Language selector changes editor mode
- [ ] Code submission works (backend running)
- [ ] Test cases display correctly
- [ ] Results panel updates after submission
- [ ] Whiteboard drawing works
- [ ] Submission history shows past submissions
- [ ] No console errors (F12 → Console)

### Integration Tests
- [ ] Write Python code, execute, see results ✓
- [ ] Write JavaScript code, execute, see results ✓
- [ ] Submit code with test cases ✓
- [ ] View test case details (pass/fail) ✓
- [ ] Clear editor and start fresh ✓
- [ ] Draw on whiteboard and save ✓
- [ ] Browse submission history ✓

## 🚀 Deployment Steps

### Local Development (All Environments)

```bash
# 1. Terminal 1 - Docker Services
docker compose -f docker-compose.dev.yml up -d
docker compose -f docker-compose.dev.yml ps  # Verify all healthy

# 2. Terminal 2 - Backend
npm run dev
# Wait for: Server running on http://localhost:3000

# 3. Terminal 3 - Frontend
cd frontend
npm run dev
# Wait for: ✓ ready in XXX ms

# 4. Access Application
# Browser: http://localhost:5173
# API Docs: http://localhost:3000/docs
# Database GUI: http://localhost:8080
# Redis GUI: http://localhost:8081
```

### Production Deployment (Docker)

#### Step 1: Build Docker Images

```bash
# Backend image
docker build -f Dockerfile -t codegate:backend .

# Frontend image (if using separate container)
docker build -f frontend/Dockerfile -t codegate:frontend .
```

#### Step 2: Create Production Docker Compose

Create `docker-compose.prod.yml`:
```yaml
version: '3.9'
services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    networks:
      - codegate-net

  redis:
    image: redis:7-alpine
    networks:
      - codegate-net

  piston:
    image: ghcr.io/engineer-man/piston:latest
    networks:
      - codegate-net

  backend:
    image: codegate:backend
    environment:
      DATABASE_URL: postgresql://postgres:${DB_PASSWORD}@postgres:5432/codegate
      REDIS_URL: redis://redis:6379
      JUDGE0_URL: http://piston:2000
      JWT_SECRET: ${JWT_SECRET}
      NODE_ENV: production
    ports:
      - "3000:3000"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      piston:
        condition: service_healthy
    networks:
      - codegate-net

  frontend:
    image: codegate:frontend
    environment:
      VITE_API_URL: ${API_URL}
    ports:
      - "5173:5173"
    networks:
      - codegate-net

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
    depends_on:
      - backend
      - frontend
    networks:
      - codegate-net

volumes:
  pgdata:

networks:
  codegate-net:
    driver: bridge
```

#### Step 3: Set Environment Variables

Create `.env.prod`:
```env
# Database
DB_PASSWORD=<secure-password>
DATABASE_URL=postgresql://postgres:<password>@postgres:5432/codegate

# Authentication
JWT_SECRET=<256-bit-random-string>

# URLs
API_URL=https://api.yourdomain.com
FRONTEND_URL=https://yourdomain.com

# Piston
JUDGE0_URL=http://piston:2000

# Node
NODE_ENV=production
```

#### Step 4: Deploy

```bash
# Pull images
docker pull ghcr.io/engineer-man/piston:latest
docker pull postgres:15-alpine
docker pull redis:7-alpine

# Build and start
docker compose -f docker-compose.prod.yml up -d

# Verify deployment
docker compose -f docker-compose.prod.yml ps
curl https://api.yourdomain.com/health
```

### Cloud Deployment (AWS/GCP/Azure)

#### AWS ECS

```bash
# Create ECR repositories
aws ecr create-repository --repository-name codegate-backend
aws ecr create-repository --repository-name codegate-frontend

# Push images
docker tag codegate:backend <account>.dkr.ecr.<region>.amazonaws.com/codegate-backend:latest
docker push <account>.dkr.ecr.<region>.amazonaws.com/codegate-backend:latest

# Use CloudFormation or Terraform for orchestration
```

#### GCP Cloud Run

```bash
# Build and push to Container Registry
gcloud builds submit --tag gcr.io/<project>/codegate-backend
gcloud builds submit --tag gcr.io/<project>/codegate-frontend

# Deploy
gcloud run deploy codegate-backend --image gcr.io/<project>/codegate-backend
gcloud run deploy codegate-frontend --image gcr.io/<project>/codegate-frontend
```

## 🔐 Security Checklist

### Authentication & Authorization
- [ ] JWT secret is strong and unique
- [ ] JWT tokens have appropriate expiration
- [ ] API endpoints protected with auth middleware
- [ ] CORS configured for frontend domain only
- [ ] Password hashing with bcrypt (salt rounds: 10+)

### Data Protection
- [ ] Database connections use SSL/TLS
- [ ] Sensitive data not logged
- [ ] Env vars not committed to git
- [ ] Database backups scheduled
- [ ] Redis persistence enabled

### Code Execution Safety
- [ ] Piston timeout set to 5 seconds
- [ ] Memory limits enforced
- [ ] No shell access to containers
- [ ] Input validation on all endpoints
- [ ] Rate limiting enabled (future)

### Infrastructure
- [ ] HTTPS/TLS configured
- [ ] Firewall rules restrict access
- [ ] DDoS protection enabled
- [ ] Regular security updates
- [ ] Intrusion detection enabled (optional)

## 📊 Monitoring & Observability

### Logging
- [ ] Backend logs to stdout
- [ ] Frontend errors logged to browser console
- [ ] Errors sent to error tracking (Sentry, DataDog)
- [ ] Audit logs for submissions
- [ ] Database query logs enabled

### Metrics
- [ ] Code execution success rate
- [ ] Average execution time
- [ ] Number of active users
- [ ] API response times
- [ ] Error rates

### Health Checks
- [ ] `/health` endpoint responds 200
- [ ] Database health check
- [ ] Redis health check
- [ ] Piston API responding
- [ ] All services have health checks

## 📈 Performance Tuning

### Backend
- [ ] Database indexes on frequent queries
- [ ] Redis caching for test cases
- [ ] Connection pooling configured
- [ ] Timeouts set appropriately
- [ ] Rate limiting enabled

### Frontend
- [ ] Build minified: `npm run build`
- [ ] Code splitting enabled
- [ ] Image compression
- [ ] CSS purification (Tailwind)
- [ ] Polling interval optimized

### Infrastructure
- [ ] CDN for static assets
- [ ] Database replication
- [ ] Redis clustering (optional)
- [ ] Load balancing
- [ ] Auto-scaling configured

## 🔄 Backup & Disaster Recovery

- [ ] Database backups daily
- [ ] Backup retention: 30 days
- [ ] Restore testing: Weekly
- [ ] Disaster recovery plan documented
- [ ] RTO: 1 hour, RPO: 15 minutes

## 📋 Post-Deployment

### Verification
- [ ] All services running healthy
- [ ] Database accessible
- [ ] Code execution working
- [ ] API responding
- [ ] Frontend loading
- [ ] No console errors
- [ ] Test API script passes

### Monitoring Setup
- [ ] Error tracking enabled
- [ ] Metrics dashboard configured
- [ ] Alerts configured (email/Slack)
- [ ] Status page setup
- [ ] On-call rotation established

### Documentation
- [ ] Runbook created
- [ ] Troubleshooting guide updated
- [ ] Team trained on deployment
- [ ] Escalation procedures documented
- [ ] Incident response plan ready

## 🚨 Rollback Procedure

If deployment fails:

```bash
# 1. Stop current deployment
docker compose -f docker-compose.prod.yml down

# 2. Restore from backup
psql -U postgres -d codegate < backup-2024-03-27.sql

# 3. Deploy previous version
docker compose -f docker-compose.prod.yml up -d -f docker-compose.backup.yml

# 4. Verify health
docker compose ps
curl https://api.yourdomain.com/health
```

## 📞 Support & Escalation

| Issue | Action | Contact |
|-------|--------|---------|
| API down | Check logs, restart services | On-call engineer |
| DB down | Restore from backup | DBA |
| High latency | Check metrics, scale up | DevOps |
| Code execution timeout | Check Piston logs | Backend team |
| Frontend blank | Check browser console | Frontend team |

---

## ✅ Sign-Off

- [ ] Frontend Lead: ______ Date: ______
- [ ] Backend Lead: ______ Date: ______
- [ ] DevOps Lead: ______ Date: ______
- [ ] Product Manager: ______ Date: ______

---

**Deployment Status**: Ready for Production ✅
**Last Updated**: March 27, 2024
**Version**: 1.0.0
