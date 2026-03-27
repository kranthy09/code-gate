# Deployment Phase 04 — Production Deployment

## Goal
Deploy to production with auto-scaling, multi-AZ redundancy, monitoring, and zero-downtime deployments.

---

## Prerequisites

Before deploying to production, ensure:
- ✅ Staging deployment validated (Phase 03)
- ✅ Load tests passed
- ✅ Failover tested
- ✅ Monitoring dashboards created
- ✅ Runbooks documented
- ✅ Team trained on incident response

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    Route 53 (DNS)                        │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│              CloudFront (CDN, optional)                  │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│       Application Load Balancer (ALB)                    │
│         - 2 AZs for high availability                    │
│         - Health checks every 30s                        │
└────────────────────────┬────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
┌───────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐
│  API Task 1  │  │  API Task 2  │  │  API Task 3 │
│  (ECS Fargate)   │  (ECS Fargate)   │  (ECS Fargate)  │
└───────┬──────┘  └──────┬──────┘  └──────┬──────┘
        │                │                │
        └────────────────┼────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
┌───────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐
│  Worker 1    │  │  Worker 2    │  │  Worker 3   │
│  (ECS Fargate)   │  (ECS Fargate)   │  (ECS Fargate)  │
└───────┬──────┘  └──────┬──────┘  └──────┬──────┘
        │                │                │
        └────────────────┼────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
┌───────▼───────────┐   │    ┌────────────▼──────────┐
│  RDS PostgreSQL   │   │    │  ElastiCache Redis    │
│  Multi-AZ         │   │    │  Automatic Failover   │
│  Read Replicas    │   │    │  Replication Groups   │
└───────────────────┘   │    └───────────────────────┘
                        │
                ┌───────▼────────┐
                │   Judge0 API   │
                │  (Self-hosted  │
                │   or Cloud)    │
                └────────────────┘
```

---

## Step 1: Create Infrastructure (AWS)

### 1.1 RDS PostgreSQL (Multi-AZ)

```bash
# Create RDS database
aws rds create-db-instance \
  --db-instance-identifier codegate-prod \
  --db-instance-class db.t3.medium \
  --engine postgres \
  --engine-version 15.3 \
  --allocated-storage 100 \
  --storage-type gp3 \
  --master-username postgres \
  --master-user-password $(openssl rand -base64 32) \
  --db-name codegate \
  --multi-az \
  --backup-retention-period 30 \
  --preferred-backup-window "03:00-04:00" \
  --preferred-maintenance-window "sun:04:00-sun:05:00" \
  --enable-cloudwatch-logs-exports postgresql \
  --enable-iam-database-authentication \
  --storage-encrypted \
  --kms-key-id arn:aws:kms:us-east-1:ACCOUNT_ID:key/KEY_ID
```

### 1.2 ElastiCache Redis (HA Cluster)

```bash
# Create Redis replication group (HA)
aws elasticache create-replication-group \
  --replication-group-description codegate-prod-redis \
  --engine redis \
  --engine-version 7.0 \
  --cache-node-type cache.t3.small \
  --num-cache-clusters 3 \
  --automatic-failover-enabled \
  --multi-az-enabled \
  --at-rest-encryption-enabled \
  --auth-token $(openssl rand -base64 32) \
  --transit-encryption-enabled
```

### 1.3 ECS Cluster

```bash
# Create ECS cluster with capacity providers
aws ecs create-cluster \
  --cluster-name codegate-prod \
  --capacity-providers FARGATE FARGATE_SPOT \
  --default-capacity-provider-strategy capacityProvider=FARGATE,weight=100
```

### 1.4 CloudWatch Log Groups

```bash
# Create log groups for API and Worker
aws logs create-log-group --log-group-name /ecs/codegate-api
aws logs create-log-group --log-group-name /ecs/codegate-worker

# Set retention to 30 days
aws logs put-retention-policy \
  --log-group-name /ecs/codegate-api \
  --retention-in-days 30
```

---

## Step 2: Create ECS Task Definitions

### 2.1 API Task Definition

```bash
cat > task-definition-api.json << 'EOF'
{
  "family": "codegate-api",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "1024",
  "memory": "2048",
  "containerDefinitions": [
    {
      "name": "codegate-api",
      "image": "ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/codegate:latest",
      "essential": true,
      "portMappings": [
        {
          "containerPort": 3000,
          "hostPort": 3000,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        }
      ],
      "secrets": [
        {
          "name": "DATABASE_URL",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/prod/database-url"
        },
        {
          "name": "REDIS_URL",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/prod/redis-url"
        },
        {
          "name": "JWT_SECRET",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/prod/jwt-secret"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/codegate-api",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      },
      "healthCheck": {
        "command": [
          "CMD-SHELL",
          "curl -f http://localhost:3000/health || exit 1"
        ],
        "interval": 30,
        "timeout": 10,
        "retries": 3,
        "startPeriod": 60
      }
    }
  ],
  "executionRoleArn": "arn:aws:iam::ACCOUNT_ID:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::ACCOUNT_ID:role/ecsTaskRole"
}
EOF

aws ecs register-task-definition --cli-input-json file://task-definition-api.json
```

### 2.2 Worker Task Definition

```bash
cat > task-definition-worker.json << 'EOF'
{
  "family": "codegate-worker",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "512",
  "memory": "1024",
  "containerDefinitions": [
    {
      "name": "codegate-worker",
      "image": "ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/codegate:latest",
      "essential": true,
      "command": [
        "node",
        "-e",
        "require('./dist/queues/workers/notification.worker')"
      ],
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        }
      ],
      "secrets": [
        {
          "name": "DATABASE_URL",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/prod/database-url"
        },
        {
          "name": "REDIS_URL",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/prod/redis-url"
        },
        {
          "name": "JWT_SECRET",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/prod/jwt-secret"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/codegate-worker",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      }
    }
  ],
  "executionRoleArn": "arn:aws:iam::ACCOUNT_ID:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::ACCOUNT_ID:role/ecsTaskRole"
}
EOF

aws ecs register-task-definition --cli-input-json file://task-definition-worker.json
```

---

## Step 3: Create Load Balancer & Services

### 3.1 Application Load Balancer

```bash
# Create ALB
ALB_ARN=$(aws elbv2 create-load-balancer \
  --name codegate-prod-alb \
  --subnets subnet-xxxxx subnet-yyyyy \
  --security-groups sg-xxxxx \
  --scheme internet-facing \
  --type application \
  --query 'LoadBalancers[0].LoadBalancerArn' \
  --output text)

# Create target group
TG_ARN=$(aws elbv2 create-target-group \
  --name codegate-api \
  --protocol HTTP \
  --port 3000 \
  --vpc-id vpc-xxxxx \
  --target-type ip \
  --health-check-enabled \
  --health-check-protocol HTTP \
  --health-check-path /health \
  --health-check-interval-seconds 30 \
  --health-check-timeout-seconds 10 \
  --healthy-threshold-count 2 \
  --unhealthy-threshold-count 3 \
  --query 'TargetGroups[0].TargetGroupArn' \
  --output text)

# Create listener
aws elbv2 create-listener \
  --load-balancer-arn $ALB_ARN \
  --protocol HTTP \
  --port 80 \
  --default-actions Type=forward,TargetGroupArn=$TG_ARN

# Get ALB DNS name
aws elbv2 describe-load-balancers \
  --load-balancer-arns $ALB_ARN \
  --query 'LoadBalancers[0].DNSName' \
  --output text
```

### 3.2 ECS Services

```bash
# Create API service with auto-scaling
aws ecs create-service \
  --cluster codegate-prod \
  --service-name api \
  --task-definition codegate-api \
  --desired-count 3 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-xxxxx,subnet-yyyyy],securityGroups=[sg-xxxxx],assignPublicIp=DISABLED}" \
  --load-balancers targetGroupArn=$TG_ARN,containerName=codegate-api,containerPort=3000 \
  --deployment-configuration "maximumPercent=200,minimumHealthyPercent=100" \
  --enable-ecs-managed-tags

# Create Worker service
aws ecs create-service \
  --cluster codegate-prod \
  --service-name worker \
  --task-definition codegate-worker \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-xxxxx,subnet-yyyyy],securityGroups=[sg-xxxxx],assignPublicIp=DISABLED}"
```

---

## Step 4: Auto-Scaling

### 4.1 Configure Auto-Scaling for API Service

```bash
# Register scalable target
aws application-autoscaling register-scalable-target \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/codegate-prod/api \
  --min-capacity 3 \
  --max-capacity 10

# Create CPU-based scaling policy
aws application-autoscaling put-scaling-policy \
  --policy-name api-cpu-scaling \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/codegate-prod/api \
  --policy-type TargetTrackingScaling \
  --target-tracking-scaling-policy-configuration \
    TargetValue=70,PredefinedMetricSpecification={PredefinedMetricType=ECSServiceAverageCPUUtilization}

# Create memory-based scaling policy (optional)
aws application-autoscaling put-scaling-policy \
  --policy-name api-memory-scaling \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/codegate-prod/api \
  --policy-type TargetTrackingScaling \
  --target-tracking-scaling-policy-configuration \
    TargetValue=80,PredefinedMetricSpecification={PredefinedMetricType=ECSServiceAverageMemoryUtilization}
```

### 4.2 Configure Auto-Scaling for Worker Service

```bash
aws application-autoscaling register-scalable-target \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/codegate-prod/worker \
  --min-capacity 2 \
  --max-capacity 5

aws application-autoscaling put-scaling-policy \
  --policy-name worker-cpu-scaling \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/codegate-prod/worker \
  --policy-type TargetTrackingScaling \
  --target-tracking-scaling-policy-configuration \
    TargetValue=75,PredefinedMetricSpecification={PredefinedMetricType=ECSServiceAverageCPUUtilization}
```

---

## Step 5: SSL/TLS & DNS

### 5.1 Request Certificate (ACM)

```bash
aws acm request-certificate \
  --domain-name codegate.io \
  --subject-alternative-names www.codegate.io \
  --validation-method DNS
```

### 5.2 Update ALB Listener (HTTPS)

```bash
# Retrieve certificate ARN
CERT_ARN=$(aws acm list-certificates \
  --query "CertificateSummaryList[?DomainName=='codegate.io'].CertificateArn" \
  --output text)

# Create HTTPS listener
aws elbv2 create-listener \
  --load-balancer-arn $ALB_ARN \
  --protocol HTTPS \
  --port 443 \
  --certificates CertificateArn=$CERT_ARN \
  --default-actions Type=forward,TargetGroupArn=$TG_ARN

# Redirect HTTP to HTTPS
aws elbv2 modify-listener \
  --listener-arn HTTP_LISTENER_ARN \
  --default-actions Type=redirect,RedirectConfig='{Protocol=HTTPS,Port=443,StatusCode=HTTP_301}'
```

### 5.3 Update Route 53 DNS

```bash
aws route53 change-resource-record-sets \
  --hosted-zone-id Z1234567890ABC \
  --change-batch '{
    "Changes": [
      {
        "Action": "CREATE",
        "ResourceRecordSet": {
          "Name": "codegate.io",
          "Type": "A",
          "AliasTarget": {
            "HostedZoneId": "Z35SXDOTRQ7X7K",
            "DNSName": "'"$(aws elbv2 describe-load-balancers --load-balancer-arns $ALB_ARN --query 'LoadBalancers[0].DNSName' --output text)"'",
            "EvaluateTargetHealth": true
          }
        }
      }
    ]
  }'
```

---

## Step 6: Monitoring & Alerts

### 6.1 CloudWatch Dashboards

```bash
# Create dashboard
aws cloudwatch put-dashboard \
  --dashboard-name codegate-prod \
  --dashboard-body file://dashboard.json
```

**dashboard.json:**
```json
{
  "widgets": [
    {
      "type": "metric",
      "properties": {
        "metrics": [
          ["AWS/ECS", "CPUUtilization", {"stat": "Average"}],
          [".", "MemoryUtilization", {"stat": "Average"}],
          ["AWS/ApplicationELB", "TargetResponseTime", {"stat": "Average"}],
          [".", "RequestCount", {"stat": "Sum"}],
          [".", "HealthyHostCount", {"stat": "Average"}],
          [".", "UnHealthyHostCount", {"stat": "Average"}],
          ["AWS/RDS", "DatabaseConnections", {"stat": "Average"}],
          [".", "CPUUtilization", {"stat": "Average"}],
          ["AWS/ElastiCache", "CPUUtilization", {"stat": "Average"}],
          [".", "DatabaseMemoryUsagePercentage", {"stat": "Average"}]
        ],
        "period": 60,
        "stat": "Average",
        "region": "us-east-1",
        "title": "CodeGate Production Dashboard"
      }
    }
  ]
}
```

### 6.2 CloudWatch Alarms

```bash
# API CPU high
aws cloudwatch put-metric-alarm \
  --alarm-name codegate-api-cpu-high \
  --alarm-description "Alert if API CPU > 80% for 5 minutes" \
  --metric-name CPUUtilization \
  --namespace AWS/ECS \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:us-east-1:ACCOUNT_ID:codegate-alerts

# RDS connections high
aws cloudwatch put-metric-alarm \
  --alarm-name codegate-rds-connections-high \
  --alarm-description "Alert if DB connections > 80" \
  --metric-name DatabaseConnections \
  --namespace AWS/RDS \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:us-east-1:ACCOUNT_ID:codegate-alerts

# ALB unhealthy targets
aws cloudwatch put-metric-alarm \
  --alarm-name codegate-alb-unhealthy-targets \
  --alarm-description "Alert if unhealthy targets > 0" \
  --metric-name UnHealthyHostCount \
  --namespace AWS/ApplicationELB \
  --statistic Average \
  --period 60 \
  --threshold 0 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:us-east-1:ACCOUNT_ID:codegate-alerts
```

---

## Step 7: Database Migrations (Production)

```bash
# Connect to RDS database
export DATABASE_URL="postgresql://postgres:PASSWORD@codegate-prod.XXXXX.us-east-1.rds.amazonaws.com:5432/codegate"

# Run migrations
npx prisma migrate deploy

# Verify
npx prisma studio
```

---

## Step 8: Zero-Downtime Deployment

### 8.1 Blue-Green Deployment

```bash
# 1. Register new task definition (v2)
aws ecs register-task-definition --cli-input-json file://task-definition-api-v2.json

# 2. Create new service (green)
aws ecs create-service \
  --cluster codegate-prod \
  --service-name api-green \
  --task-definition codegate-api:2 \
  --desired-count 3 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-xxxxx,subnet-yyyyy],securityGroups=[sg-xxxxx]}" \
  --load-balancers targetGroupArn=$TG_ARN,containerName=codegate-api,containerPort=3000

# 3. Monitor health (wait 2 min)
aws elbv2 describe-target-health --target-group-arn $TG_ARN

# 4. Delete old service (blue)
aws ecs delete-service \
  --cluster codegate-prod \
  --service api \
  --force

# 5. Rename green → api
aws ecs update-service \
  --cluster codegate-prod \
  --service api-green \
  --service-name api
```

### 8.2 Canary Deployment (Traffic Split)

```bash
# Using weighted target groups:
# Send 10% traffic to new version, 90% to old
aws elbv2 modify-listener \
  --listener-arn LISTENER_ARN \
  --default-actions Type=forward,ForwardConfig='{
    "TargetGroups": [
      {
        "TargetGroupArn": "'$TG_ARN_OLD'",
        "Weight": 90
      },
      {
        "TargetGroupArn": "'$TG_ARN_NEW'",
        "Weight": 10
      }
    ]
  }'

# Monitor error rates, latency for 10 min
# If healthy, shift to 50/50
# If still healthy, shift to 100% new
# If issues detected, roll back to 100% old
```

---

## Step 9: Post-Deployment Verification

```bash
# 1. Health check
curl https://codegate.io/health
# Expected: {"status":"ok","timestamp":"..."}

# 2. Login test
curl -X POST https://codegate.io/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}'

# 3. API response time
curl -w "Response time: %{time_total}s\n" https://codegate.io/health

# 4. Check ECS task status
aws ecs list-tasks --cluster codegate-prod
aws ecs describe-tasks --cluster codegate-prod --tasks <task-arn>

# 5. Review logs
aws logs tail /ecs/codegate-api --follow

# 6. Database connection test
psql $DATABASE_URL -c "SELECT version();"

# 7. Redis connection test
redis-cli -u $REDIS_URL PING

# 8. Monitor CloudWatch
aws cloudwatch get-metric-statistics \
  --namespace AWS/ECS \
  --metric-name CPUUtilization \
  --statistics Average \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-01T01:00:00Z \
  --period 300
```

---

## Scaling Reference

| Metric | Target | Min | Max |
|--------|--------|-----|-----|
| API CPU | 70% | 3 | 10 |
| API Memory | N/A | 3 | 10 |
| Worker CPU | 75% | 2 | 5 |
| RDS CPU | 80% (alarm) | — | — |
| ElastiCache Memory | 90% (alarm) | — | — |

---

## Cost Breakdown

| Component | Size | Monthly Cost |
|-----------|------|--------------|
| EC2 (Fargate API) | 1 vCPU × 3 tasks | $120 |
| EC2 (Fargate Worker) | 0.5 vCPU × 2 tasks | $30 |
| RDS PostgreSQL | db.t3.medium Multi-AZ | $150 |
| ElastiCache Redis | cache.t3.small ×3 | $90 |
| ALB | Hourly + requests | $20 |
| NAT Gateway | — | $35 |
| Data transfer | Estimated | $25 |
| **Total** | | **~$470/month** |

---

## Rollback Strategy

### Immediate Rollback (Health Check Failure)

```bash
# ECS automatically rolls back if health checks fail
# Service update reverses within 60-90 seconds
aws ecs describe-services --cluster codegate-prod --services api
```

### Manual Rollback (After Deployment)

```bash
# Revert to previous task definition
aws ecs update-service \
  --cluster codegate-prod \
  --service api \
  --task-definition codegate-api:1 \
  --force-new-deployment

# Monitor rollback
aws ecs describe-services --cluster codegate-prod --services api --query 'services[0].deployments'
```

### Database Rollback

```bash
# If migrations fail:
npx prisma migrate resolve --rolled-back <migration_name>

# Or reset to specific point (use with caution)
# Requires maintaining backup snapshots
```

---

## Acceptance Criteria

- ✅ ALB responds to HTTPS requests
- ✅ API service has 3+ healthy tasks
- ✅ Worker service has 2+ healthy tasks
- ✅ Auto-scaling policies active
- ✅ CloudWatch alarms created and monitoring
- ✅ RDS Multi-AZ enabled
- ✅ ElastiCache HA enabled
- ✅ All smoke tests pass against production URL
- ✅ Load test: 100 concurrent users × 5 min, P95 < 500ms
- ✅ Failover test: Kill 1 task, service recovers < 2 min
- ✅ Deployment: Zero-downtime blue-green working

---

## Next Steps

Once production is validated:
1. Set up CI/CD pipeline (Phase 05)
2. Document incident response runbooks
3. Schedule disaster recovery drill
4. Monitor costs and optimize resource allocation
5. Plan for future auto-scaling adjustments based on traffic patterns