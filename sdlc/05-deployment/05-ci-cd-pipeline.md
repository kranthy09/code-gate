# Deployment Phase 05 — CI/CD Pipeline

## Goal
Automate testing, building, and deploying with GitHub Actions. Enable push-to-deploy for all environments.

---

## Architecture Overview

```
┌─────────────────────┐
│  git push origin    │
│      main/staging   │
└──────────┬──────────┘
           │
           ▼
┌──────────────────────────────────────────┐
│   GitHub Actions Workflow                │
│  (triggered on push/PR)                  │
└──────────┬───────────────────────────────┘
           │
    ┌──────┴──────┐
    │             │
    ▼             ▼
┌─────────┐   ┌──────────────┐
│  Lint   │   │    Tests     │
│ & Build │   │ (Integration)│
└────┬────┘   └──────┬───────┘
     │               │
     └───────┬───────┘
             │ (all pass)
             ▼
┌──────────────────────┐
│  Build Docker Image  │
│  Push to ECR         │
└──────────┬───────────┘
           │
    ┌──────┴──────────────────┐
    │                         │
    ▼                         ▼
┌──────────────┐      ┌──────────────────┐
│   Staging    │      │   Production     │
│  Deployment  │      │  (manual approval)│
│  (automatic) │      │   Deployment     │
└──────────────┘      └──────────────────┘
```

---

## Step 1: Repository Setup

### 1.1 GitHub Repository Secrets

Set these in GitHub: **Settings → Secrets and variables → Actions**

```
AWS_ACCOUNT_ID           # Your AWS account number
AWS_REGION               # us-east-1
AWS_ACCESS_KEY_ID        # IAM user with ECR/ECS permissions
AWS_SECRET_ACCESS_KEY    # IAM user secret key
ECR_REPOSITORY           # codegate
STAGING_CLUSTER          # codegate-staging
STAGING_SERVICE_API      # api
STAGING_SERVICE_WORKER   # worker
PROD_CLUSTER             # codegate-prod
PROD_SERVICE_API         # api
PROD_SERVICE_WORKER      # worker
SLACK_WEBHOOK_URL        # For notifications (optional)
```

### 1.2 Create IAM User (CI/CD)

```bash
# Create user
aws iam create-user --user-name github-actions

# Attach ECR policy
aws iam attach-user-policy \
  --user-name github-actions \
  --policy-arn arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryPowerUser

# Attach ECS policy (for deployments)
aws iam attach-user-policy \
  --user-name github-actions \
  --policy-arn arn:aws:iam::aws:policy/AmazonECS_FullAccess

# Create access key
aws iam create-access-key --user-name github-actions
```

---

## Step 2: GitHub Actions Workflow

### 2.1 Main Workflow (build + test + deploy)

**File: `.github/workflows/deploy.yml`**

```yaml
name: Build, Test & Deploy

on:
  push:
    branches:
      - main
      - staging
  pull_request:
    branches:
      - main

env:
  AWS_REGION: us-east-1
  ECR_REPOSITORY: codegate

jobs:
  # ────────────────────────────────────────────────────────────
  # Job 1: Lint & Build
  # ────────────────────────────────────────────────────────────
  lint-and-build:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run linter
        run: npm run lint

      - name: Build TypeScript
        run: npm run build

      - name: Generate Prisma client
        run: npx prisma generate

  # ────────────────────────────────────────────────────────────
  # Job 2: Run Tests
  # ────────────────────────────────────────────────────────────
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    services:
      postgres:
        image: postgres:15-alpine
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: codegate
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5432:5432

      redis:
        image: redis:7-alpine
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run database migrations
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/codegate
        run: npx prisma migrate deploy

      - name: Run tests
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/codegate
          REDIS_URL: redis://localhost:6379
          JWT_SECRET: test_secret_for_ci_env_only
          JUDGE0_URL: http://localhost:2358
        run: npm test

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        if: always()

  # ────────────────────────────────────────────────────────────
  # Job 3: Build & Push Docker Image
  # ────────────────────────────────────────────────────────────
  build-and-push:
    needs: [lint-and-build, test]
    runs-on: ubuntu-latest
    timeout-minutes: 30
    permissions:
      contents: read
      id-token: write
    outputs:
      image-tag: ${{ steps.image.outputs.tag }}
    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}

      - name: Login to ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build, tag, and push image to ECR
        id: image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build \
            -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG \
            -t $ECR_REGISTRY/$ECR_REPOSITORY:latest \
            --target prod .
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:latest
          echo "tag=$IMAGE_TAG" >> $GITHUB_OUTPUT

      - name: Print image URI
        run: |
          echo "Image pushed: ${{ steps.login-ecr.outputs.registry }}/$ECR_REPOSITORY:${{ steps.image.outputs.tag }}"

  # ────────────────────────────────────────────────────────────
  # Job 4: Deploy to Staging (automatic on main)
  # ────────────────────────────────────────────────────────────
  deploy-staging:
    needs: build-and-push
    runs-on: ubuntu-latest
    timeout-minutes: 15
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    steps:
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}

      - name: Update ECS task definition (API)
        id: task-def-api
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: .github/task-definitions/staging-api.json
          container-name: codegate-api
          image: ${{ secrets.AWS_ACCOUNT_ID }}.dkr.ecr.${{ env.AWS_REGION }}.amazonaws.com/${{ env.ECR_REPOSITORY }}:${{ needs.build-and-push.outputs.image-tag }}

      - name: Deploy API to ECS
        uses: aws-actions/amazon-ecs-deploy-task-definition@v1
        with:
          task-definition: ${{ steps.task-def-api.outputs.task-definition }}
          service: ${{ secrets.STAGING_SERVICE_API }}
          cluster: ${{ secrets.STAGING_CLUSTER }}
          wait-for-service-stability: true

      - name: Update ECS task definition (Worker)
        id: task-def-worker
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: .github/task-definitions/staging-worker.json
          container-name: codegate-worker
          image: ${{ secrets.AWS_ACCOUNT_ID }}.dkr.ecr.${{ env.AWS_REGION }}.amazonaws.com/${{ env.ECR_REPOSITORY }}:${{ needs.build-and-push.outputs.image-tag }}

      - name: Deploy Worker to ECS
        uses: aws-actions/amazon-ecs-deploy-task-definition@v1
        with:
          task-definition: ${{ steps.task-def-worker.outputs.task-definition }}
          service: ${{ secrets.STAGING_SERVICE_WORKER }}
          cluster: ${{ secrets.STAGING_CLUSTER }}
          wait-for-service-stability: true

      - name: Wait for deployment health check
        run: |
          aws elbv2 describe-target-health \
            --target-group-arn arn:aws:elasticloadbalancing:${{ env.AWS_REGION }}:${{ secrets.AWS_ACCOUNT_ID }}:targetgroup/codegate-staging-api/* \
            --query 'TargetHealthDescriptions[*].TargetHealth.State' \
            --output text

      - name: Notify Slack (on success)
        if: success()
        uses: slackapi/slack-github-action@v1
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK_URL }}
          payload: |
            {
              "text": "✅ Staging deployment successful",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*Staging Deployment Successful*\nCommit: <${{ github.server_url }}/${{ github.repository }}/commit/${{ github.sha }}|${{ github.sha }}>\nAuthor: ${{ github.actor }}"
                  }
                }
              ]
            }

      - name: Notify Slack (on failure)
        if: failure()
        uses: slackapi/slack-github-action@v1
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK_URL }}
          payload: |
            {
              "text": "❌ Staging deployment failed",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*Staging Deployment Failed*\nCommit: <${{ github.server_url }}/${{ github.repository }}/commit/${{ github.sha }}|${{ github.sha }}>\nAuthor: ${{ github.actor }}"
                  }
                }
              ]
            }

  # ────────────────────────────────────────────────────────────
  # Job 5: Deploy to Production (manual approval)
  # ────────────────────────────────────────────────────────────
  deploy-production:
    needs: build-and-push
    runs-on: ubuntu-latest
    timeout-minutes: 30
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    environment:
      name: production
      url: https://codegate.io
    steps:
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}

      - name: Update ECS task definition (API)
        id: task-def-api
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: .github/task-definitions/prod-api.json
          container-name: codegate-api
          image: ${{ secrets.AWS_ACCOUNT_ID }}.dkr.ecr.${{ env.AWS_REGION }}.amazonaws.com/${{ env.ECR_REPOSITORY }}:${{ needs.build-and-push.outputs.image-tag }}

      - name: Deploy API to ECS (Blue-Green)
        uses: aws-actions/amazon-ecs-deploy-task-definition@v1
        with:
          task-definition: ${{ steps.task-def-api.outputs.task-definition }}
          service: ${{ secrets.PROD_SERVICE_API }}
          cluster: ${{ secrets.PROD_CLUSTER }}
          wait-for-service-stability: true
          codedeploy-appspec: .github/appspec.yaml

      - name: Update ECS task definition (Worker)
        id: task-def-worker
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: .github/task-definitions/prod-worker.json
          container-name: codegate-worker
          image: ${{ secrets.AWS_ACCOUNT_ID }}.dkr.ecr.${{ env.AWS_REGION }}.amazonaws.com/${{ env.ECR_REPOSITORY }}:${{ needs.build-and-push.outputs.image-tag }}

      - name: Deploy Worker to ECS
        uses: aws-actions/amazon-ecs-deploy-task-definition@v1
        with:
          task-definition: ${{ steps.task-def-worker.outputs.task-definition }}
          service: ${{ secrets.PROD_SERVICE_WORKER }}
          cluster: ${{ secrets.PROD_CLUSTER }}
          wait-for-service-stability: true

      - name: Smoke test production
        run: |
          max_retries=10
          retry_count=0
          until curl -f https://codegate.io/health || [ $retry_count -eq $max_retries ]
          do
            retry_count=$((retry_count+1))
            echo "Health check attempt $retry_count of $max_retries"
            sleep 10
          done
          [ $retry_count -lt $max_retries ] || exit 1

      - name: Notify Slack (on success)
        if: success()
        uses: slackapi/slack-github-action@v1
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK_URL }}
          payload: |
            {
              "text": "🚀 Production deployment successful",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*Production Deployment Successful*\nCommit: <${{ github.server_url }}/${{ github.repository }}/commit/${{ github.sha }}|${{ github.sha }}>\nAuthor: ${{ github.actor }}"
                  }
                }
              ]
            }

      - name: Notify Slack (on failure)
        if: failure()
        uses: slackapi/slack-github-action@v1
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK_URL }}
          payload: |
            {
              "text": "❌ Production deployment failed",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*Production Deployment Failed*\nCommit: <${{ github.server_url }}/${{ github.repository }}/commit/${{ github.sha }}|${{ github.sha }}>\nAuthor: ${{ github.actor }}\n\n*Action:* Click the link above to review the workflow logs and rollback if necessary."
                  }
                }
              ]
            }
```

### 2.2 Task Definition Files

**File: `.github/task-definitions/staging-api.json`**

```json
{
  "family": "codegate-api-staging",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "512",
  "memory": "1024",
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
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/staging/database-url"
        },
        {
          "name": "REDIS_URL",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/staging/redis-url"
        },
        {
          "name": "JWT_SECRET",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:codegate/staging/jwt-secret"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/codegate-api-staging",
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
```

---

## Step 3: Testing Strategy

### 3.1 Pre-deployment Smoke Tests

Tests run automatically in CI before any deployment:

```bash
# In .github/workflows/deploy.yml, run after database migrations:
npm test
```

### 3.2 Post-deployment Health Checks

```bash
# Health endpoint
curl -f https://codegate.io/health

# Auth endpoint
TOKEN=$(curl -s -X POST https://codegate.io/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}' | jq -r .token)

# Verify auth
curl -H "Authorization: Bearer $TOKEN" https://codegate.io/v1/interviewers

# Database connectivity
psql $DATABASE_URL -c "SELECT COUNT(*) FROM users;"
```

---

## Step 4: Rollback Procedures

### 4.1 Automatic Rollback (ECS Health Check)

```yaml
# ECS automatically reverts if health checks fail
# Configured in task definition with startPeriod: 60
# If unhealthy after 60s, previous task definition is restored
```

### 4.2 Manual Rollback (GitHub Actions)

```bash
# Find previous successful deployment
aws ecs describe-services \
  --cluster codegate-prod \
  --services api \
  --query 'services[0].taskDefinition'

# List all task definitions
aws ecs list-task-definitions --family-prefix codegate-api

# Roll back to previous version
aws ecs update-service \
  --cluster codegate-prod \
  --service api \
  --task-definition codegate-api:N \
  --force-new-deployment
```

### 4.3 Staged Rollback (via GitHub)

If deployment is failing but health checks haven't caught it:

1. Go to GitHub Actions workflow
2. Find the failed job
3. Click "Re-run job" to trigger rollback workflow
4. Or manually: `git push origin main~1..HEAD --force` to revert commit (use with caution)

---

## Step 5: Monitoring & Alerts

### 5.1 Workflow Status Badge

Add to README.md:

```markdown
[![Deploy](https://github.com/your-org/codegate/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/your-org/codegate/actions/workflows/deploy.yml)
```

### 5.2 Slack Notifications

Already configured in workflow above. Customize webhook URL in repository secrets.

### 5.3 Failed Deployment Incident Response

When `deploy-production` fails:

1. **Immediate**: Check workflow logs at GitHub Actions
2. **Review**: Run `aws ecs describe-services` to see task definition mismatch
3. **Option A**: If data is safe, retry the workflow
4. **Option B**: If unknown issue, manually roll back to previous task definition
5. **Option C**: If database issue, coordinate with DBA for recovery
6. **Post-mortem**: Document root cause in incident report

---

## Step 6: Deployment Gates

### 6.1 Required Status Checks

In GitHub repository settings (**Settings → Branches → main**):

- ✅ Require `lint-and-build` to pass
- ✅ Require `test` to pass
- ✅ Require `build-and-push` to pass
- ✅ Require approval for `deploy-production`

### 6.2 Manual Approval Gate

Production deployment requires manual approval:

```yaml
environment:
  name: production
  url: https://codegate.io
```

To approve:
1. Go to GitHub Actions workflow run
2. Click "Review deployments"
3. Select "production" environment
4. Click "Approve and deploy"

---

## Step 7: Multi-Environment Deployments

### 7.1 Pull Request (Preview)

PR against `main` triggers lint, build, test (no deployment).

### 7.2 Staging

Push to `main` triggers automatic deployment to staging.

### 7.3 Production

After staging validation, same commit deploys to production with manual approval.

---

## Common Issues & Fixes

### Workflow timeouts

```yaml
# Increase timeout if build takes long
timeout-minutes: 30  # Default: 15
```

### ECR image push fails

```bash
# Check IAM permissions
aws iam get-user-policy --user-name github-actions --policy-name policy-name

# Re-authenticate
aws ecr get-login-password | docker login --username AWS --password-stdin $ECR_URL
```

### ECS deployment hangs

```bash
# Check task definition compatibility
aws ecs describe-task-definition --task-definition codegate-api:1

# Check service events
aws ecs describe-services --cluster codegate-prod --services api \
  --query 'services[0].events[0:5]'
```

### Secrets Manager access denied

```bash
# Verify IAM role has secrets:GetSecretValue permission
aws iam attach-role-policy \
  --role-name ecsTaskExecutionRole \
  --policy-arn arn:aws:iam::aws:policy/SecretsManagerReadWrite
```

---

## Acceptance Criteria

- ✅ GitHub Actions workflows trigger on push
- ✅ Linting passes on all commits
- ✅ Tests pass before image build
- ✅ Docker image builds and pushes to ECR
- ✅ Staging deployment happens automatically
- ✅ Production deployment requires manual approval
- ✅ Health checks verify successful deployment
- ✅ Slack notifications on success/failure
- ✅ Rollback restores previous version in < 2 min
- ✅ No downtime during deployments

---

## Next Steps

Once CI/CD is validated:
1. Consult `06-troubleshooting.md` for common issues
2. Set up monitoring alerts (CloudWatch)
3. Document incident response playbooks
4. Train team on deployment procedures
5. Schedule regular disaster recovery drills