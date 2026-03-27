# Deployment Phase 03 — Staging Deployment

## Goal
Deploy to a staging environment that mimics production. Choose one: **Single EC2** (simple) or **AWS ECS** (scalable).

---

## Option A: Single EC2 Instance (Simpler)

Best for: MVP validation, <50 concurrent users, quick MVP launch.

### 1. Launch EC2 Instance

```bash
aws ec2 run-instances \
  --image-id ami-0c55b159cbfafe1f0 \
  --instance-type t3.small \
  --key-name codegate-key \
  --security-groups codegate-staging \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=codegate-staging}]'
```

- **AMI:** Ubuntu 22.04 LTS
- **Instance:** t3.small (~$25/month)
- **Storage:** 30GB gp3
- **Region:** us-east-1

### 2. Connect & Setup

```bash
# Get public IP
aws ec2 describe-instances --filters "Name=tag:Name,Values=codegate-staging" \
  --query 'Reservations[0].Instances[0].PublicIpAddress'

# SSH in
ssh -i ~/codegate-key.pem ubuntu@<STAGING_IP>
```

### 3. Install Docker

```bash
# On EC2 instance:
curl -sSL https://get.docker.com | sh
sudo usermod -aG docker ubuntu
newgrp docker

# Verify
docker ps
```

### 4. Clone Repository & Build

```bash
git clone https://github.com/your-org/codegate.git
cd codegate

# Copy production env from AWS Secrets Manager
aws secretsmanager get-secret-value --secret-id codegate/staging \
  --query SecretString --output text > .env.prod

# Build image
docker build -t codegate:staging --target prod .
```

### 5. Create External Dependencies (RDS + ElastiCache)

```bash
# RDS PostgreSQL
aws rds create-db-instance \
  --db-instance-identifier codegate-staging \
  --engine postgres \
  --engine-version 15.3 \
  --db-instance-class db.t3.micro \
  --allocated-storage 20 \
  --master-username postgres \
  --master-user-password $(openssl rand -base64 32) \
  --no-publicly-accessible

# ElastiCache Redis
aws elasticache create-cache-cluster \
  --cache-cluster-id codegate-staging-redis \
  --engine redis \
  --engine-version 7.0 \
  --cache-node-type cache.t3.micro \
  --num-cache-nodes 1
```

Update `.env.prod` with RDS and Redis endpoints.

### 6. Start Services

```bash
# Update env with RDS/ElastiCache endpoints
nano .env.prod

# Run (PostgreSQL/Redis from managed services, not Docker)
cat > docker-compose.staging.yml << 'EOF'
version: '3.9'
services:
  api:
    image: codegate:staging
    ports:
      - "3000:3000"
    env_file: .env.prod
    restart: unless-stopped

  worker:
    image: codegate:staging
    env_file: .env.prod
    command: node -e "require('./dist/queues/workers/notification.worker')"
    restart: unless-stopped
EOF

docker compose -f docker-compose.staging.yml up -d
```

### 7. Setup Reverse Proxy (Nginx)

```bash
# Install nginx
sudo apt-get update && sudo apt-get install -y nginx

# Configure
sudo tee /etc/nginx/sites-available/codegate > /dev/null << 'EOF'
server {
    listen 80;
    server_name staging.codegate.io;  # Update DNS!

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/codegate /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl restart nginx
```

### 8. SSL Certificate (Let's Encrypt)

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot certify-only --nginx -d staging.codegate.io
```

### 9. Test

```bash
curl https://staging.codegate.io/health
```

---

## Option B: AWS ECS (Scalable, Recommended)

Best for: Production-grade, auto-scaling, multiple AZs.

### 1. Create ECS Cluster

```bash
aws ecs create-cluster --cluster-name codegate-staging
```

### 2. Create Task Definition

```bash
cat > task-definition.json << 'EOF'
{
  "family": "codegate-api",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "512",
  "memory": "1024",
  "containerDefinitions": [
    {
      "name": "codegate-api",
      "image": "$ECR_URL/codegate:staging",
      "portMappings": [{"containerPort": 3000}],
      "environment": [
        {"name": "NODE_ENV", "value": "production"},
        {"name": "DATABASE_URL", "value": "postgresql://..."},
        {"name": "REDIS_URL", "value": "redis://..."},
        {"name": "JWT_SECRET", "value": "..."}
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/codegate-api",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      }
    }
  ]
}
EOF

aws ecs register-task-definition --cli-input-json file://task-definition.json
```

### 3. Create Service

```bash
aws ecs create-service \
  --cluster codegate-staging \
  --service-name api \
  --task-definition codegate-api:1 \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration awsvpcConfiguration={subnets=[subnet-xxxx],securityGroups=[sg-xxxx],assignPublicIp=ENABLED}
```

### 4. Create Load Balancer

```bash
# ALB
aws elbv2 create-load-balancer \
  --name codegate-staging-alb \
  --subnets subnet-xxxx subnet-yyyy \
  --security-groups sg-xxxx

# Target Group
aws elbv2 create-target-group \
  --name codegate-api \
  --protocol HTTP --port 3000 --vpc-id vpc-xxxx

# Listener
aws elbv2 create-listener \
  --load-balancer-arn arn:aws:... \
  --protocol HTTP --port 80 \
  --default-actions Type=forward,TargetGroupArn=arn:aws:...
```

### 5. Test

```bash
# Get ALB DNS name
aws elbv2 describe-load-balancers --names codegate-staging-alb \
  --query 'LoadBalancers[0].DNSName' --output text

curl http://<ALB_DNS>/health
```

---

## Post-Deployment Verification

### 1. Health Check
```bash
curl https://staging.codegate.io/health
# Expected: {"status":"ok","timestamp":"..."}
```

### 2. Login Test
```bash
curl -X POST https://staging.codegate.io/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}'
# Expected: JWT token in response
```

### 3. Database Connection
```bash
# Inside container
docker exec codegate-api npx prisma studio
# Verify tables exist
```

### 4. Run Smoke Tests
```bash
# From local machine
npm test -- sdlc/03-build/11-wiring.md
```

### 5. Monitor Logs
```bash
# EC2
docker logs -f codegate-api

# ECS
aws logs tail /ecs/codegate-api --follow
```

---

## Scaling (Auto-Scaling)

### EC2: Manual Upgrade
```bash
# Stop container
docker compose -f docker-compose.staging.yml down

# Edit docker-compose.staging.yml to change image tag or resource limits
# Restart
docker compose -f docker-compose.staging.yml up -d
```

### ECS: Auto-Scaling
```bash
# Register scalable target
aws application-autoscaling register-scalable-target \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/codegate-staging/api \
  --min-capacity 1 --max-capacity 5

# Create scaling policy
aws application-autoscaling put-scaling-policy \
  --policy-name api-target-tracking \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/codegate-staging/api \
  --policy-type TargetTrackingScaling \
  --target-tracking-scaling-policy-configuration \
    TargetValue=70,PredefinedMetricSpecification={PredefinedMetricType=ECSServiceAverageCPUUtilization}
```

---

## Monitoring

### CloudWatch Dashboard
```bash
aws cloudwatch put-metric-alarm \
  --alarm-name codegate-staging-cpu \
  --alarm-description "Alert if CPU > 80%" \
  --metric-name CPUUtilization \
  --namespace AWS/ECS \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold
```

### View Logs
```bash
# EC2
docker logs -f codegate-api

# ECS
aws logs tail /ecs/codegate-api --follow
```

---

## Rollback

### EC2
```bash
# Revert to previous image
docker pull codegate:previous-tag
docker compose down
docker compose -f docker-compose.staging.yml up -d
```

### ECS
```bash
# Roll back to previous task definition
aws ecs update-service \
  --cluster codegate-staging \
  --service api \
  --task-definition codegate-api:N  # Previous version
```

---

## Acceptance Criteria

- ✅ Staging URL responds to `/health`
- ✅ Login works with test credentials
- ✅ Swagger UI renders at `/docs`
- ✅ Database is migrated and has 23 tables
- ✅ Integration tests pass against staging
- ✅ Logs are accessible (Docker or CloudWatch)
- ✅ Health checks passing
- ✅ Response time < 500ms for simple requests

---

## Next Steps

Once staging is validated:
1. Run full smoke test suite
2. Load test with realistic traffic
3. Test failover & recovery
4. Move to `04-production-deployment.md` for production