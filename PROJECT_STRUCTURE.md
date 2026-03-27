# CodeGate Project Structure

Complete guide to understanding the project layout and what each section does.

---

## Root Level Files

```
codegate/
├── README.md                    ← START HERE (overview + quick start)
├── PROJECT_STRUCTURE.md         ← This file
│
├── .env.example                 ← Template environment variables
├── .env                         ← Your local env (gitignored)
├── .env.prod                    ← Production env (gitignored, from Secrets Manager)
│
├── Dockerfile                   ← Multi-stage: dev & prod images
├── docker-compose.dev.yml       ← Local development stack (all services)
├── docker-compose.prod.yml      ← Production-ready stack (ECS-compatible)
│
├── package.json
├── tsconfig.json
├── vitest.config.ts
```

---

## `sdlc/` — Implementation Specification

**The source of truth for building CodeGate.**

Feed files to Claude **one at a time**, in order. Each file is self-contained and executable.

### Phases

```
sdlc/
├── 00-overview.md               ← What is CodeGate? Domain model, stack, reading order
├── 01-requirements.md           ← Business + Functional + Non-Functional (all in one)
│
├── 02-design/
│   ├── 01-database.md           ← Complete Prisma schema (23 models, updated for MVP)
│   └── 02-api-contracts.md      ← All ~55 endpoints, shapes, error codes
│
├── 03-build/                    ← IMPLEMENTATION (11 phases)
│   ├── 01-scaffold.md           │ Phase 01: Project init, config, errors
│   ├── 02-auth.md               │ Phase 02: JWT + bcrypt login
│   ├── 03-skills-roles.md       │ Phase 03: Skill & Role CRUD
│   ├── 04-templates-stages-questions.md │ Phase 04: Templates, stages, Q-bank
│   ├── 05-interviewers.md       │ Phase 05: Interviewer CRUD + suggest
│   ├── 06-candidates-applications.md │ Phase 06: Application state machine
│   ├── 07-sessions-evaluations-decisions.md │ Phase 07: Session lifecycle
│   ├── 08-takehome-scorecard.md │ Phase 08: Take-home + weighted scoring
│   ├── 09-notifications-communications.md │ Phase 09: BullMQ worker + logs
│   ├── 10-code-editor.md        │ Phase 10: Judge0 + whiteboard
│   └── 11-wiring.md             │ Phase 11: Final assembly + smoke test
│
├── 04-tests.md                  ← 5 integration tests (cross-functional)
│
├── 05-deployment/               ← DEPLOYMENT (6 phases)
│   ├── 00-index.md              │ Reading order + quick reference
│   ├── 01-local-development.md  │ Phase 1: Docker Compose setup (5 min)
│   ├── 02-docker-setup.md       │ Phase 2: Multi-stage Dockerfile build
│   ├── 03-staging-deployment.md │ Phase 3: EC2 or ECS staging
│   ├── 04-production-deployment.md │ Phase 4: AWS production infrastructure
│   ├── 05-ci-cd-pipeline.md     │ Phase 5: GitHub Actions automation
│   └── 06-troubleshooting.md    │ Phase 6: Debugging & issue resolution
│
└── 06-known-gaps.md             ← MVP fixes applied + post-MVP backlog
```

---

## `src/` — Application Code

Structure mirrors the build phases.

```
src/
├── app.ts                       ← Fastify app factory (assembles all routes)
├── server.ts                    ← Entry point (starts server + worker)
├── config.ts                    ← Environment config
│
├── plugins/
│   ├── auth.ts                  ← JWT plugin + decorators
│   └── swagger.ts               ← Swagger UI setup
│
├── errors/
│   ├── app-error.ts             ← Custom error class
│   └── error-handler.ts         ← Global error handler
│
├── repositories/
│   └── prisma.ts                ← Singleton Prisma client
│
├── services/                    ← Business logic (11 services)
│   ├── skill.service.ts
│   ├── role.service.ts
│   ├── template.service.ts
│   ├── stage.service.ts
│   ├── question.service.ts
│   ├── interviewer.service.ts
│   ├── candidate.service.ts
│   ├── application.service.ts
│   ├── session.service.ts
│   ├── evaluation.service.ts
│   ├── decision.service.ts
│   ├── takehome.service.ts
│   ├── scorecard.service.ts
│   ├── notification.service.ts
│   └── code-editor.service.ts
│
├── routes/                      ← HTTP endpoints (13 route modules)
│   ├── health.ts
│   ├── auth.ts
│   ├── skills.ts
│   ├── roles.ts
│   ├── templates.ts
│   ├── interviewers.ts
│   ├── candidates.ts
│   ├── applications.ts
│   ├── sessions.ts
│   ├── takehome.ts
│   ├── scorecards.ts
│   ├── communications.ts
│   └── code-editor.ts
│
└── queues/                      ← BullMQ async jobs
    ├── notification.queue.ts    ← Queue setup
    └── workers/
        └── notification.worker.ts ← Worker process (8 job handlers)
```

---

## `prisma/` — Database

```
prisma/
├── schema.prisma               ← Complete schema (23 models)
└── migrations/                 ← Auto-generated migration files
    └── migration_lock.toml
```

**Key Models:**
- Company → *(removed for MVP, single-tenant)*
- Role, RoleSkill
- InterviewTemplate, Stage, StageSkill
- QuestionBank, TestCase
- Interviewer (with password field)
- Candidate
- Application, ApplicationSnapshotStage, ApplicationAuditLog
- InterviewSession, SessionPanel
- Evaluation, StageDecision
- TakeHomeAssignment
- CodeSubmission, TestCaseRun, WhiteboardSnapshot
- CommunicationLog

---

## `tests/` — Integration Tests

```
tests/
├── helpers/
│   └── app.ts                   ← Test utilities (seed, auth, cleanup)
│
└── integration.test.ts          ← 5 cross-functional tests:
                                  1. Auth (login, invalid credentials)
                                  2. App state machine (create → advance → offer)
                                  3. Duplicate app prevention
                                  4. Advance guards (SESSION_NOT_COMPLETE, etc.)
                                  5. Scorecard (GET vs POST)
```

---

## Docker Setup

### Local Development
```bash
docker compose -f docker-compose.dev.yml up -d
```
Starts:
- PostgreSQL 15
- Redis 7
- Judge0 (code execution)
- Adminer (DB GUI)
- Redis Commander (Queue GUI)

### Production
```bash
docker build -t codegate:prod --target prod .
docker compose -f docker-compose.prod.yml up -d
```
Starts:
- API server (Fargate-compatible)
- Worker process
- Optional: PostgreSQL, Redis (use RDS/ElastiCache in AWS)

---

## Development Workflow

### 1. Understand Requirements
- Read `sdlc/00-overview.md`
- Read `sdlc/01-requirements.md`
- Review `sdlc/02-design/` for DB schema & API contracts

### 2. Build Features (one phase at a time)
- Read a phase (e.g., `sdlc/03-build/01-scaffold.md`)
- Give it to Claude with "Read & implement"
- Claude writes code in `src/`
- Mark phase complete and move to next

### 3. Test
```bash
npm test                         # Run integration tests
npm run dev                      # Manual testing
curl http://localhost:3000/docs  # Test via Swagger UI
```

### 4. Deploy
```bash
# Local → Staging
docker compose -f docker-compose.prod.yml up -d

# Staging → Production
aws ecs update-service --cluster codegate-prod --service api \
  --force-new-deployment
```

---

## Key Design Decisions (MVP)

| Decision | Why | Trade-off |
|----------|-----|-----------|
| Single-company (no multi-tenancy) | Simpler auth + data scoping | Can't scale to SaaS easily |
| Snapshot stage order at app creation | Application unaffected by template changes | Must handle positional indexing carefully |
| Separate scorecard GET vs POST | GET read-only, POST persists | Extra endpoint to remember |
| Positional snapshot orderIndex | Survives stage deletion/reorder | Don't copy raw Stage.orderIndex |
| BullMQ worker separate from API | Better scaling + fault isolation | Need 2 process types |
| Judge0 polling (not async) | Simple, MVP-friendly | Blocks event loop; deferred for fix |
| Single Redis for app + Judge0 | Simpler local setup | SPOF in production; use 2 instances |

---

## Checklist for Completion

### MVP Build (11 Phases)
- [ ] Phase 01: Scaffold — `npm run dev` works, `/health` responds
- [ ] Phase 02: Auth — Login returns JWT, protected routes return 401
- [ ] Phase 03: Skills & Roles — CRUD works, in-use protection
- [ ] Phase 04: Templates — Clone works, reorder atomic
- [ ] Phase 05: Interviewers — Suggest top-5, availability checks all conflicts
- [ ] Phase 06: Candidates & Applications — State machine with 4 guards
- [ ] Phase 07: Sessions — All 4 verdict strategies work
- [ ] Phase 08: Take-Home — BullMQ expiry, scorecard GET/POST split
- [ ] Phase 09: Notifications — Worker processes 8 event types
- [ ] Phase 10: Code Editor — Judge0 integration, whiteboard guard
- [ ] Phase 11: Wiring — All routes in app.ts, smoke test passes

### Tests
- [ ] 5 integration tests pass
- [ ] Smoke test sequence works (from `sdlc/03-build/11-wiring.md`)

### Documentation
- [ ] README.md explains project
- [ ] QUICKSTART.md works in 5 minutes
- [ ] DEPLOYMENT.md covers local → staging → production
- [ ] PRODUCTION.md has AWS architecture

### Docker
- [ ] `docker compose dev` boots everything
- [ ] `npm run dev` starts server locally
- [ ] `docker build` produces working image

---

## Further Reading

- **Start here:** `README.md`
- **5-min setup:** `QUICKSTART.md`
- **Build guide:** `sdlc/00-overview.md` → `sdlc/03-build/01-scaffold.md`
- **Database:** `sdlc/02-design/01-database.md`
- **API:** `sdlc/02-design/02-api-contracts.md`
- **Deploy:** `DEPLOYMENT.md`
- **Production:** `PRODUCTION.md`
