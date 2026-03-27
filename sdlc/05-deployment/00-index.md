# Deployment Phase — Index

Complete guide for deploying CodeGate from local MVP → staging → production.

---

## Reading Order

Feed files to Claude **one at a time**. Each is self-contained and builds on the previous.

| Step | File | Duration | Covers |
|------|------|----------|--------|
| 1 | `01-local-development.md` | 30 min | Docker Compose setup, 5-min quickstart, local verification |
| 2 | `02-docker-setup.md` | 20 min | Dockerfile multi-stage, image building, registry push |
| 3 | `03-staging-deployment.md` | 30 min | Single server EC2 OR AWS ECS (pick one) |
| 4 | `04-production-deployment.md` | 45 min | RDS, ElastiCache, ALB, auto-scaling, monitoring |
| 5 | `05-ci-cd-pipeline.md` | 20 min | GitHub Actions, automated testing, rollback strategy |
| 6 | `06-troubleshooting.md` | Reference | Common issues, debugging, logs |

---

## Quick Reference

### Local (5 min)
```bash
docker compose -f docker-compose.dev.yml up -d
npm install && npx prisma migrate dev && npm run dev
curl http://localhost:3000/health
```

### Staging (EC2)
```bash
git clone <repo>
docker build -t codegate:staging --target prod .
docker compose -f docker-compose.prod.yml up -d
```

### Production (AWS ECS)
```bash
# Prerequisites: ECR, RDS, ElastiCache already created
aws ecr get-login-password | docker login --username AWS --password-stdin $ECR_URL
docker build -t codegate:prod --target prod .
docker push $ECR_URL/codegate:prod
aws ecs update-service --cluster codegate-prod --service api --force-new-deployment
```

---

## Key Files Reference

| File | Purpose |
|------|---------|
| `Dockerfile` | Multi-stage build (dev & prod targets) |
| `docker-compose.dev.yml` | Local services: Postgres, Redis, Judge0 |
| `docker-compose.prod.yml` | Production services (ECS-compatible) |
| `.env.example` | Environment template |
| `.env` | Local development (gitignored) |
| `.env.prod` | Production env from Secrets Manager |

---

## Deployment Phases

### Phase 1: Local MVP ✅
- Docker Compose all services
- Single `npm run dev` process
- Database migrations
- Unit + integration tests

### Phase 2: Staging ⏭️
- Single EC2 instance or ECS
- Production-like configuration
- RDS or managed Postgres
- ElastiCache or managed Redis
- End-to-end smoke tests

### Phase 3: Production 🚀
- Load balancer (ALB)
- Auto-scaling groups (2–10 API, 2–5 worker)
- RDS Multi-AZ + automated backups
- ElastiCache HA cluster
- CloudWatch monitoring + alerts
- Zero-downtime deployments

---

## Checklist — Before Proceeding

### Prerequisites
- [ ] Docker & Docker Compose installed
- [ ] Node 20+ installed
- [ ] AWS account (for staging/production)
- [ ] Git repository set up

### After Phase 1 (Local)
- [ ] All containers healthy
- [ ] Database migrations pass
- [ ] API responds on :3000
- [ ] Swagger UI renders
- [ ] Test admin login works

### After Phase 2 (Staging)
- [ ] Application running on staging URL
- [ ] Health checks passing
- [ ] Integration tests pass
- [ ] Load test baseline recorded

### After Phase 3 (Production)
- [ ] Auto-scaling tested
- [ ] Failover tested
- [ ] Monitoring dashboards active
- [ ] Rollback procedure validated
- [ ] Disaster recovery plan documented

---

## Architecture Overview

```
Local Dev (1 container):
  docker-compose.dev.yml
  └─ Postgres, Redis, Judge0

Staging (2–3 containers):
  docker-compose.prod.yml on EC2
  or ECS with RDS + ElastiCache

Production (10–15 containers):
  ALB
  ├─ API × 3–10 (auto-scaling)
  ├─ Worker × 2–5 (auto-scaling)
  └─ Dependencies (RDS, ElastiCache, Judge0)
```

---

## Cost Reference

| Environment | Compute | Database | Cache | Monthly |
|-------------|---------|----------|-------|---------|
| Local | Free | Free | Free | $0 |
| Staging | $25–50 (EC2 t3.small) | $25 (RDS t3.micro) | $20 (Redis) | $70–95 |
| Production | $100–150 | $100 (RDS t3.medium) | $90 (ElastiCache) | $290–340 |

---

## Support & Troubleshooting

See `06-troubleshooting.md` for:
- Docker compose won't start
- Database connection errors
- Judge0 code execution issues
- Port conflicts
- AWS credential problems