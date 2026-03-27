# Deployment Phase 06 — Troubleshooting Guide

## Overview

Common issues encountered during development, staging, and production deployments with solutions.

---

## Docker & Docker Compose Issues

### Issue: "Port 3000 already in use"

**Symptoms:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**Solutions:**

```bash
# Option 1: Find what's using port 3000
lsof -i :3000
ps aux | grep 3000

# Kill the process
kill -9 <PID>

# Option 2: Use a different port
PORT=3001 npm run dev

# Option 3: Check if docker container is still running
docker ps | grep codegate
docker stop codegate-api
```

---

### Issue: Docker containers won't start

**Symptoms:**
```
docker-compose: error creating container
Error response from daemon: OCI runtime create failed
```

**Diagnostic steps:**

```bash
# Check Docker daemon status
sudo systemctl status docker

# View Docker logs
sudo journalctl -u docker -n 20

# Restart Docker
sudo systemctl restart docker
docker system prune -a  # Clean up

# Check available disk space
df -h

# Check memory
free -h
```

**Solutions:**

```bash
# Rebuild images from scratch
docker-compose -f docker-compose.dev.yml down -v
docker system prune -a
docker-compose -f docker-compose.dev.yml up -d

# If using WSL2 (Windows), increase resource limits
# In .wslconfig:
# [wsl2]
# memory=8GB
# processors=4
```

---

### Issue: Container exits immediately

**Symptoms:**
```
docker ps shows container with "Exited (1)" status
```

**Solutions:**

```bash
# Check container logs
docker logs <container-id>

# Check specific service logs
docker-compose -f docker-compose.dev.yml logs postgres
docker-compose -f docker-compose.dev.yml logs redis
docker-compose -f docker-compose.dev.yml logs api

# Follow logs in real-time
docker-compose -f docker-compose.dev.yml logs -f api

# If Node app crashes, check for:
# 1. Missing environment variables
# 2. Port conflicts
# 3. Database connection errors
# 4. TypeScript compilation errors
```

---

### Issue: "Connection refused" to Docker service

**Symptoms:**
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**Solutions:**

```bash
# Verify container is running
docker-compose -f docker-compose.dev.yml ps

# Check container health
docker ps --format "table {{.Names}}\t{{.Status}}"

# Wait for service to be healthy (takes 10-30s on first start)
sleep 30
docker-compose -f docker-compose.dev.yml ps

# Use container hostname instead of localhost (within docker network)
# Inside docker-compose: DATABASE_URL=postgresql://postgres:postgres@postgres:5432/codegate
# From host machine: DATABASE_URL=postgresql://postgres:postgres@localhost:5432/codegate

# Verify connectivity from container
docker exec codegate-api curl http://postgres:5432
```

---

## Database Issues

### Issue: "FATAL: role 'postgres' does not exist"

**Symptoms:**
```
FATAL: role "postgres" does not exist
```

**Solutions:**

```bash
# Reset database (⚠️ deletes all data)
docker-compose -f docker-compose.dev.yml down -v
docker-compose -f docker-compose.dev.yml up -d postgres

# Wait for postgres to start
sleep 10

# Re-run migrations
npx prisma migrate dev
```

---

### Issue: Prisma migrations fail

**Symptoms:**
```
Error: Migration failed: Database error: permission denied for schema public
```

**Solutions:**

```bash
# Check migration status
npx prisma migrate status

# Reset and retry (⚠️ deletes all data)
npx prisma migrate reset --force

# Or resolve specific failed migration
npx prisma migrate resolve --rolled-back <migration_name>

# If stuck, manually check database
psql -h localhost -U postgres -d codegate -c "\dt"

# Clear Prisma cache
rm -rf node_modules/.prisma
npm install
npx prisma generate
```

---

### Issue: Database connection timeout on RDS

**Symptoms:**
```
Error: connect ETIMEDOUT 10.0.1.50:5432
```

**Solutions:**

```bash
# Verify RDS is running
aws rds describe-db-instances --db-instance-identifier codegate-prod \
  --query 'DBInstances[0].DBInstanceStatus'

# Check security group allows inbound 5432
aws ec2 describe-security-groups --group-ids sg-xxxxx \
  --query 'SecurityGroups[0].IpPermissions'

# Test connectivity from ECS task
aws ecs execute-command \
  --cluster codegate-prod \
  --task <TASK_ID> \
  --container codegate-api \
  --interactive \
  --command "/bin/sh"

# Inside container
nc -zv codegate-prod.xxxxx.us-east-1.rds.amazonaws.com 5432
psql $DATABASE_URL -c "SELECT 1"
```

---

### Issue: Database migrations fail on production

**Symptoms:**
```
Error: The db push command failed to create migrations for the following reasons:
- A migration cannot be created without changes in the schema.
```

**Solutions:**

```bash
# Check current schema state
npx prisma db pull

# Verify migrations are applied
npx prisma migrate status

# If migrations are stuck:
npx prisma migrate resolve --rolled-back <migration_name>

# Deploy migrations without creating new ones
npx prisma migrate deploy

# As last resort, manually fix schema and create migration
npx prisma migrate dev --name <description>
```

---

## Redis Issues

### Issue: "Unable to connect to Redis"

**Symptoms:**
```
Error: connect ECONNREFUSED 127.0.0.1:6379
```

**Solutions:**

```bash
# Verify Redis container
docker-compose -f docker-compose.dev.yml ps redis

# Test Redis connectivity
docker exec codegate-redis redis-cli ping
# Expected: PONG

# Check Redis password (if enabled)
docker exec codegate-redis redis-cli -a $REDIS_PASSWORD ping

# Restart Redis
docker-compose -f docker-compose.dev.yml restart redis

# Check logs
docker-compose -f docker-compose.dev.yml logs redis
```

---

### Issue: Redis memory full

**Symptoms:**
```
OOM command not allowed when used memory > 'maxmemory'
```

**Solutions:**

```bash
# Check Redis memory
docker exec codegate-redis redis-cli INFO memory

# Clear all keys (⚠️ deletes all queued jobs)
docker exec codegate-redis redis-cli FLUSHALL

# In production, set eviction policy
# In docker-compose: redis-server --maxmemory 512mb --maxmemory-policy allkeys-lru

# Or increase Redis instance size (AWS ElastiCache)
aws elasticache modify-cache-cluster \
  --cache-cluster-id codegate-prod-redis \
  --cache-node-type cache.t3.medium \
  --apply-immediately
```

---

### Issue: BullMQ jobs not processing

**Symptoms:**
```
Jobs stay in WAITING state, never transition to COMPLETED
```

**Solutions:**

```bash
# Verify worker is running
docker ps | grep worker

# Check worker logs
docker-compose -f docker-compose.dev.yml logs worker

# Verify Redis has the jobs
docker exec codegate-redis redis-cli
KEYS "*:job:*"
HGETALL bull:codegate:notifications:1

# Check if connection to queue is established
# In code: queue.process() must be called
# Verify worker service is started in docker-compose.prod.yml

# Manually process jobs (for testing)
npm run dev:worker  # Start worker in foreground

# If jobs are stuck, remove them
docker exec codegate-redis redis-cli FLUSHDB
```

---

## Network & Port Issues

### Issue: "Cannot reach service from EC2/ECS"

**Symptoms:**
```
curl: (7) Failed to connect
Error connecting to database host
```

**Diagnostic steps:**

```bash
# Check security groups allow traffic
aws ec2 describe-security-groups --group-ids sg-xxxxx

# Verify NACLs (Network ACLs)
aws ec2 describe-network-acls

# Test from EC2 instance
ssh ec2-user@10.0.1.100
curl -v http://10.0.2.50:3000/health
nc -zv database-host.xxxxx.rds.amazonaws.com 5432

# From local machine, test via bastion
ssh -L 3000:10.0.1.100:3000 ec2-user@bastion-ip
curl http://localhost:3000/health
```

**Solutions:**

```bash
# Update security group rules
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 3000 \
  --source-security-group-id sg-yyyyy

# Update RDS security group
aws ec2 authorize-security-group-ingress \
  --group-id sg-rds-xxxxx \
  --protocol tcp \
  --port 5432 \
  --source-security-group-id sg-ecs-xxxxx
```

---

## AWS & Deployment Issues

### Issue: "ImagePullBackOff" in ECS

**Symptoms:**
```
Task stopped running: unable to pull secrets or registry auth: access denied
```

**Solutions:**

```bash
# Verify ECR repository exists
aws ecr describe-repositories --repository-names codegate

# Check image exists
aws ecr list-images --repository-name codegate \
  --query 'imageIds[0:5]'

# Verify IAM role has permission
aws iam get-role --role-name ecsTaskExecutionRole

# Re-authenticate ECR
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com

# Push image again
docker tag codegate:latest $ECR_URL/codegate:latest
docker push $ECR_URL/codegate:latest

# Force ECS to pull new image
aws ecs update-service \
  --cluster codegate-prod \
  --service api \
  --force-new-deployment
```

---

### Issue: "Unable to fetch secrets from Secrets Manager"

**Symptoms:**
```
ResourceNotFoundException: Secrets Manager can't find the specified secret
```

**Solutions:**

```bash
# Verify secret exists
aws secretsmanager list-secrets \
  --filters Key=name,Values=codegate/prod

# Check secret value
aws secretsmanager get-secret-value \
  --secret-id codegate/prod/database-url

# Verify ECS task execution role has permission
aws iam get-role-policy \
  --role-name ecsTaskExecutionRole \
  --policy-name secretsAccess

# Grant permission if missing
aws iam put-role-policy \
  --role-name ecsTaskExecutionRole \
  --policy-name SecretsManagerAccess \
  --policy-document '{
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Action": "secretsmanager:GetSecretValue",
      "Resource": "arn:aws:secretsmanager:*:*:secret:codegate/*"
    }]
  }'
```

---

### Issue: ECS task keeps restarting

**Symptoms:**
```
Task stopped. Task desired count: 1, running count: 0
```

**Solutions:**

```bash
# Check task definition
aws ecs describe-task-definition \
  --task-definition codegate-api:1 \
  --query 'taskDefinition.containerDefinitions[0].environment'

# View task logs
aws logs tail /ecs/codegate-api --follow

# Common causes:
# 1. Missing environment variables → add to .env or Secrets Manager
# 2. Port 3000 not exposed → check containerDefinitions.portMappings
# 3. Health check failing → check healthCheck.command
# 4. Database not accessible → verify security groups

# Stop and inspect
aws ecs stop-task --cluster codegate-prod --task <TASK_ARN>
aws ecs describe-tasks --cluster codegate-prod --tasks <TASK_ARN>
```

---

### Issue: RDS failover takes too long

**Symptoms:**
```
Database connection lost, recovery takes > 5 minutes
```

**Solutions:**

```bash
# Verify Multi-AZ is enabled
aws rds describe-db-instances \
  --db-instance-identifier codegate-prod \
  --query 'DBInstances[0].MultiAZ'

# Check read replica lag
aws rds describe-db-instances \
  --query 'DBInstances[*].[DBInstanceIdentifier,ReplicationLag]'

# Increase connection timeout in application
# DATABASE_URL: "postgresql://...?statement_timeout=30000&connect_timeout=10"

# Create read replicas for faster failover
aws rds create-db-instance-read-replica \
  --db-instance-identifier codegate-prod-replica \
  --source-db-instance-identifier codegate-prod
```

---

## ElastiCache Issues

### Issue: "Unable to connect to ElastiCache"

**Symptoms:**
```
Error: connect ECONNREFUSED redis-endpoint:6379
```

**Solutions:**

```bash
# Verify cluster is active
aws elasticache describe-replication-groups \
  --replication-group-id codegate-prod-redis \
  --query 'ReplicationGroups[0].Status'

# Check cluster nodes
aws elasticache describe-cache-clusters \
  --cache-cluster-id codegate-prod-redis-001 \
  --show-cache-node-info

# Test connectivity
redis-cli -h codegate-prod-redis.xxxxx.cache.amazonaws.com -p 6379 PING

# Verify security group
aws ec2 describe-security-groups --group-ids sg-redis-xxxxx
```

---

## Application Level Issues

### Issue: "Health check failing"

**Symptoms:**
```
Target failed health checks
/health returns 500
```

**Solutions:**

```bash
# Curl health endpoint
curl -v http://localhost:3000/health

# Check application logs
docker logs codegate-api

# Common causes:
# 1. Database not connected → verify DATABASE_URL
# 2. Port not listening → check if NODE_ENV=production
# 3. TypeScript compilation error → npm run build
# 4. Missing dependencies → npm install

# If health check is too strict, adjust in task definition:
# "healthCheck": {
#   "interval": 30,      # Increase to 60
#   "startPeriod": 60,   # Increase to 120
#   "timeout": 10,       # Increase to 20
#   "retries": 3         # Increase to 5
# }
```

---

### Issue: "Timeout executing code (Judge0)"

**Symptoms:**
```
Code execution request times out
Returns 504 Gateway Timeout
```

**Solutions:**

```bash
# Check Judge0 service status
curl http://localhost:2358/api/statuses

# Verify Judge0 workers are running
curl http://localhost:2358/api/workers

# Check if code submission is actually executing
# Logs in: docker logs codegate-judge0-server

# Common causes:
# 1. Infinite loop in user code → handled by execution timeout (10s)
# 2. Judge0 workers overloaded → restart workers
# 3. Judge0 database full → clear old submissions

docker-compose -f docker-compose.dev.yml restart judge0-server judge0-workers

# In production, use Judge0 Cloud instead of self-hosted:
# JUDGE0_URL=https://judge0-ce.p.rapidapi.com
```

---

### Issue: "Session not found" error

**Symptoms:**
```
404: Session with ID ... not found
```

**Diagnostic steps:**

```bash
# Verify session exists in database
psql $DATABASE_URL -c "SELECT * FROM sessions WHERE id = 'session-uuid';"

# Check if session was created
psql $DATABASE_URL -c "SELECT COUNT(*) FROM sessions;"

# Verify auth token includes correct session ID
# Decode JWT: jwt.io

# Check if session is in correct state
psql $DATABASE_URL -c "SELECT id, status FROM sessions WHERE application_id = 'app-uuid';"
```

**Solutions:**

```bash
# Create session manually if missing
psql $DATABASE_URL -c "
  INSERT INTO sessions (
    id, application_id, interviewer_id, status, scheduled_at
  ) VALUES (
    'session-uuid', 'app-uuid', 'int-uuid', 'SCHEDULED', NOW()
  );
"

# Or refresh from API
curl -X POST http://localhost:3000/v1/sessions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"application_id":"app-uuid"}'
```

---

## Monitoring & Logging

### Check Application Logs

```bash
# Local development
npm run dev  # Logs to stdout

# Docker container
docker logs -f codegate-api

# Docker compose (all services)
docker-compose -f docker-compose.dev.yml logs -f

# AWS CloudWatch
aws logs tail /ecs/codegate-api --follow

# ECS Logs Insights (advanced queries)
aws logs start-query \
  --log-group-name /ecs/codegate-api \
  --start-time $(date -d '1 hour ago' +%s) \
  --end-time $(date +%s) \
  --query-string "fields @timestamp, @message | filter @message like /ERROR/"
```

---

### Monitor Resource Usage

```bash
# Local (Docker)
docker stats codegate-api

# AWS CloudWatch
aws cloudwatch get-metric-statistics \
  --namespace AWS/ECS \
  --metric-name CPUUtilization \
  --statistics Average \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-01T01:00:00Z \
  --period 300
```

---

## Performance Diagnostics

### Slow API Responses

```bash
# Measure endpoint response time
time curl http://localhost:3000/v1/interviewers

# Profile with node
node --prof src/server.ts
node --prof-process isolate-*.log > profile.txt

# Check database query performance
# In Prisma logs:
// Set env: DEBUG=prisma:query

# Monitor active connections
psql $DATABASE_URL -c "SELECT * FROM pg_stat_activity;"
```

---

## Rollback Procedures

### Manual Rollback (ECS)

```bash
# Get previous task definition
aws ecs list-task-definitions \
  --family-prefix codegate-api \
  --sort DESCENDING \
  --query 'taskDefinitionArns[0:2]'

# Update service to previous version
aws ecs update-service \
  --cluster codegate-prod \
  --service api \
  --task-definition codegate-api:N \
  --force-new-deployment

# Monitor rollback
aws ecs describe-services \
  --cluster codegate-prod \
  --services api \
  --query 'services[0].deployments'
```

### Database Rollback

```bash
# List migrations
npx prisma migrate status

# Rollback specific migration
npx prisma migrate resolve --rolled-back <migration_name>

# Reset to specific point (⚠️ deletes data after that point)
npx prisma migrate reset --force
```

---

## Getting Help

If issue isn't listed above:

1. **Check logs:** `docker logs` or `aws logs tail`
2. **Search:** GitHub issues in codegate repo
3. **AWS Support:** For infrastructure issues
4. **Docker Docs:** https://docs.docker.com
5. **Prisma Docs:** https://www.prisma.io/docs
6. **Node.js Docs:** https://nodejs.org/docs

---

## Acceptance Criteria

- ✅ Can diagnose Docker issues within 2 min
- ✅ Can resolve database connection errors
- ✅ Can troubleshoot ECS deployment failures
- ✅ Can interpret CloudWatch logs
- ✅ Can perform manual rollbacks
- ✅ Can access production logs and metrics
- ✅ Have runbook for common incidents