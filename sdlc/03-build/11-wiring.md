# Build Phase 11 — Final Wiring

## Goal
Assemble all routes into `src/app.ts`, run smoke tests, and verify Swagger shows all endpoints.

---

## Final `src/app.ts`

```ts
import Fastify from 'fastify'
import { errorHandler }        from './errors/error-handler'
import authPlugin              from './plugins/auth'
import swaggerPlugin           from './plugins/swagger'
import { healthRoutes }        from './routes/health'
import { authRoutes }          from './routes/auth'
import { skillRoutes }         from './routes/skills'
import { roleRoutes }          from './routes/roles'
import { templateRoutes }      from './routes/templates'
import { interviewerRoutes }   from './routes/interviewers'
import { candidateRoutes }     from './routes/candidates'
import { applicationRoutes }   from './routes/applications'
import { sessionRoutes }       from './routes/sessions'
import { takeHomeRoutes }      from './routes/takehome'
import { scorecardRoutes }     from './routes/scorecards'
import { communicationRoutes } from './routes/communications'
import { codeEditorRoutes }    from './routes/code-editor'

export async function buildApp() {
  const app = Fastify({ logger: true })

  app.setErrorHandler(errorHandler)

  await app.register(authPlugin)
  await app.register(swaggerPlugin)

  await app.register(healthRoutes)

  await app.register(authRoutes,          { prefix: '/v1' })
  await app.register(skillRoutes,         { prefix: '/v1' })
  await app.register(roleRoutes,          { prefix: '/v1' })
  await app.register(templateRoutes,      { prefix: '/v1' })
  await app.register(interviewerRoutes,   { prefix: '/v1' })
  await app.register(candidateRoutes,     { prefix: '/v1' })
  await app.register(applicationRoutes,   { prefix: '/v1' })
  await app.register(sessionRoutes,       { prefix: '/v1' })
  await app.register(takeHomeRoutes,      { prefix: '/v1' })
  await app.register(scorecardRoutes,     { prefix: '/v1' })
  await app.register(communicationRoutes, { prefix: '/v1' })
  await app.register(codeEditorRoutes,    { prefix: '/v1' })

  return app
}
```

---

## Final `src/server.ts`

```ts
import { buildApp } from './app'
import { config }   from './config'
import './queues/workers/notification.worker'  // start BullMQ worker

async function start() {
  const app = await buildApp()
  await app.listen({ port: config.port, host: '0.0.0.0' })
  console.log(`CodeGate running on :${config.port}`)
}

start().catch((err) => { console.error(err); process.exit(1) })
```

---

## End-to-End Smoke Test (manual curl sequence)

```bash
BASE=http://localhost:3000/v1

# 1. Login
TOKEN=$(curl -s -X POST $BASE/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@codegate.io","password":"Admin@1234"}' | jq -r .token)

AUTH="-H 'Authorization: Bearer $TOKEN'"

# 2. Create skill
SKILL=$(curl -s -X POST $BASE/skills $AUTH \
  -H 'Content-Type: application/json' \
  -d '{"name":"Go","domain":"ALGORITHMS"}')
SKILL_ID=$(echo $SKILL | jq -r .id)

# 3. Create template + stage
TPL=$(curl -s -X POST $BASE/templates $AUTH \
  -H 'Content-Type: application/json' \
  -d '{"name":"Backend Engineer v1"}')
TPL_ID=$(echo $TPL | jq -r .id)

STAGE=$(curl -s -X POST $BASE/templates/$TPL_ID/stages $AUTH \
  -H 'Content-Type: application/json' \
  -d '{"name":"DSA Round","type":"DSA","durationMins":60,"stageTool":"CODE_EDITOR"}')
STAGE_ID=$(echo $STAGE | jq -r .id)

# 4. Create role
ROLE=$(curl -s -X POST $BASE/roles $AUTH \
  -H 'Content-Type: application/json' \
  -d "{\"title\":\"Backend Engineer\",\"department\":\"Engineering\",\"level\":\"MID\",\"templateId\":\"$TPL_ID\"}")
ROLE_ID=$(echo $ROLE | jq -r .id)

# 5. Create candidate
CAND=$(curl -s -X POST $BASE/candidates $AUTH \
  -H 'Content-Type: application/json' \
  -d '{"fullName":"Jane Doe","email":"jane@example.com"}')
CAND_ID=$(echo $CAND | jq -r .id)

# 6. Create application
APP=$(curl -s -X POST $BASE/applications $AUTH \
  -H 'Content-Type: application/json' \
  -d "{\"candidateId\":\"$CAND_ID\",\"roleId\":\"$ROLE_ID\"}")
APP_ID=$(echo $APP | jq -r .id)

# 7. Create session
SESSION=$(curl -s -X POST $BASE/applications/$APP_ID/sessions $AUTH \
  -H 'Content-Type: application/json' \
  -d "{\"scheduledAt\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ --date='+1 hour')\",\
      \"panel\":[{\"interviewerId\":\"$( ... )\",\"role\":\"LEAD\"}]}")
SESSION_ID=$(echo $SESSION | jq -r .id)

# 8. Start + complete session
curl -s -X POST $BASE/sessions/$SESSION_ID/start $AUTH
curl -s -X POST $BASE/sessions/$SESSION_ID/complete $AUTH -H 'Content-Type: application/json' -d '{}'

# 9. Advance application
curl -s -X POST $BASE/applications/$APP_ID/advance $AUTH

# 10. Check scorecard
curl -s $BASE/applications/$APP_ID/scorecard $AUTH | jq .recommendation
```

---

## Endpoint Count Verification
Open `GET /docs` after startup and verify approximately 55+ endpoints are documented.

| Module | Approx endpoints |
|--------|-----------------|
| Auth | 1 |
| Skills | 4 |
| Roles | 7 |
| Templates + Stages + Questions | 12 |
| Interviewers | 6 |
| Candidates | 5 |
| Applications | 9 |
| Sessions + Evaluations + Decisions | 14 |
| Take-Home | 4 |
| Scorecard | 2 |
| Communications | 2 |
| Code Editor + Whiteboard | 8 |
| Health | 1 |

---

## Acceptance Criteria
- `npm run dev` starts without errors; worker boots alongside server
- `GET /docs` shows all routes with auth badge
- Full smoke test sequence completes without 4xx/5xx errors
- `GET /v1/applications/:id/audit` shows status transition log
- Notification worker processes `session.scheduled` and writes `CommunicationLog` rows
