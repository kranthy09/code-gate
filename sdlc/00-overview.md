# CodeGate — Project Overview

## What is CodeGate?
An interview management platform for a single organisation. It orchestrates the full
hiring pipeline: role creation → interview template design → candidate applications →
session scheduling → evaluations → decisions → scorecards → offer/rejection.

---

## Stack
| Layer | Choice |
|-------|--------|
| Runtime | Node.js 20+ |
| Framework | Fastify 4 |
| ORM | Prisma 5 |
| Database | PostgreSQL 15 |
| Auth | @fastify/jwt (HS256) |
| Queue | BullMQ + Redis 7 |
| Validation | Zod |
| Testing | Vitest + Supertest |
| API Docs | @fastify/swagger → /docs |
| Code Execution | Judge0 (self-hosted) |
| Code Editor | Monaco Editor (frontend) |
| Whiteboard | Excalidraw (frontend) |

---

## Domain Model (23 models)

```
Role → InterviewTemplate → Stage → QuestionBank → TestCase → TestCaseRun
     ↘ RoleSkill → Skill ← StageSkill ↗

Candidate → Application → ApplicationSnapshotStage
                        → ApplicationDocument
                        → ApplicationAuditLog
                        → InterviewSession → SessionPanel → Interviewer
                                          → Evaluation   → QuestionBank
                                          → StageDecision
                                          → CodeSubmission → TestCaseRun
                                          → WhiteboardSnapshot
                        → TakeHomeAssignment
                        → CommunicationLog

Interviewer (also: panelSlots, evaluations, decisions)
```

---

## Build Reading Order

Feed files to Claude **one at a time**, in order. Each file ends with acceptance
criteria — verify before proceeding.

| Step | File | Covers |
|------|------|--------|
| 1 | `03-build/01-scaffold.md` | Project init, config, errors, health |
| 2 | `02-design/01-database.md` | Prisma schema — run migrations here |
| 3 | `03-build/02-auth.md` | JWT login, password hashing, guards |
| 4 | `03-build/03-skills-roles.md` | Skill CRUD, Role CRUD |
| 5 | `03-build/04-templates-stages.md` | Templates, Stage CRUD, reorder, Questions |
| 6 | `03-build/05-interviewers.md` | Interviewer CRUD, availability, suggest |
| 7 | `03-build/06-candidates.md` | Candidate register + profile |
| 8 | `03-build/07-applications.md` | Application state machine (full) |
| 9 | `03-build/08-sessions.md` | Session lifecycle + panel management |
| 10 | `03-build/09-evaluations-decisions.md` | Evaluations, verdicts, overrides |
| 11 | `03-build/10-takehome.md` | Take-home send/submit/review/expire |
| 12 | `03-build/11-scorecard.md` | Weighted scoring + recommendation |
| 13 | `03-build/12-notifications.md` | BullMQ queue + worker (10 event types) |
| 14 | `03-build/13-communications.md` | Communication log endpoints |
| 15 | `03-build/14-code-editor.md` | Monaco + Judge0 + Excalidraw |
| 16 | `03-build/15-wiring.md` | Final app.ts assembly, Swagger, smoke test |
| 17 | `04-tests.md` | Integration smoke tests |

---

## Key Design Decisions
- **Single tenant** — no Company model, no companyId scoping. All data belongs to
  one organisation. Seed one admin interviewer on first run.
- **Snapshot pattern** — when an application is created, stage order is frozen in
  `ApplicationSnapshotStage`. Template changes don't affect in-flight applications.
- **State machine** — `Application.status` follows strict transitions enforced in
  the service layer with 4 advance guards.
- **Verdict strategies** — MAJORITY / LEAD_DECIDES / UNANIMOUS / ANY_YES resolved
  per stage via `Stage.panelVerdictStrategy`.
- **Async notifications** — BullMQ handles all candidate/panelist emails; the HTTP
  layer never waits on email delivery.
