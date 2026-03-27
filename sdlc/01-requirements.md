# CodeGate — Requirements

## 1. Business Requirements

| # | Requirement |
|---|-------------|
| BR-01 | Hiring team can define roles with required skills and assign interview templates |
| BR-02 | Interview templates are reusable, cloneable, and independent from roles once assigned |
| BR-03 | Candidates can apply to roles; each application tracks its own stage progression |
| BR-04 | Sessions can be scheduled with multiple interviewers; conflicts are prevented automatically |
| BR-05 | Each panelist submits per-question evaluations and an overall verdict |
| BR-06 | A configured verdict strategy (majority/lead/unanimous/any) resolves the panel outcome |
| BR-07 | Hiring managers and bar-raisers can override verdicts |
| BR-08 | Advancing an application enforces guards: session complete, evaluations submitted, decision exists, score threshold met |
| BR-09 | Take-home assignments can be sent with a deadline; automatic expiry if not submitted |
| BR-10 | Scorecards aggregate weighted stage scores and produce a hire/no-hire recommendation |
| BR-11 | All status changes on an application are written to an immutable audit log |
| BR-12 | Candidates and interviewers receive email notifications at key lifecycle events |
| BR-13 | DSA/Technical sessions support live code execution via a sandboxed code editor |
| BR-14 | System Design sessions support a shared collaborative whiteboard |

---

## 2. Functional Requirements

### Auth
- FR-AUTH-01: Interviewers log in with email + password; receive a signed JWT (8h expiry)
- FR-AUTH-02: All API routes except `POST /auth/login` require a valid JWT
- FR-AUTH-03: Role-based access: `HIRING_MANAGER` / `BAR_RAISER` required for override and reject operations

### Skills
- FR-SKILL-01: Create / list / delete skills with domain tags (ALGORITHMS, SYSTEM_DESIGN, …)
- FR-SKILL-02: Deleting a skill in use by a stage or role returns 409

### Roles
- FR-ROLE-01: CRUD on roles with status (DRAFT / ACTIVE / CLOSED / ON_HOLD)
- FR-ROLE-02: Roles carry required/nice-to-have skill tags
- FR-ROLE-03: Closing a role does not affect in-flight applications

### Templates & Stages
- FR-TPL-01: Create, clone, and deactivate interview templates
- FR-TPL-02: Cloned template is fully independent (changes to original don't affect clone)
- FR-TPL-03: Stage CRUD with ordered `orderIndex`; atomic reorder across all sibling stages
- FR-TPL-04: Each stage has: type, duration, pass threshold, min evaluators, verdict strategy, optional skill weights

### Questions
- FR-Q-01: Create / soft-delete questions per stage with difficulty, category, expected signals
- FR-Q-02: Soft-deleted questions still visible in historical evaluations
- FR-Q-03: Session question selection algorithm — distribute across difficulties, avoid repeats

### Interviewers
- FR-INT-01: CRUD on interviewers with expertise tags and role
- FR-INT-02: Availability check returns booked slots for a time window
- FR-INT-03: Suggest endpoint returns top-5 available interviewers ranked by skill match, excluding those who previously interviewed the candidate

### Candidates
- FR-CND-01: Register candidate (name, email, optional resume URL, JSON profile)
- FR-CND-02: Update profile; email is unique system-wide
- FR-CND-03: List all applications for a candidate

### Applications
- FR-APP-01: Create application → snapshot stage order → audit log entry
- FR-APP-02: Prevent duplicate active applications (same candidate + role)
- FR-APP-03: Advance with 4 guards: session COMPLETED, min evaluators met, decision exists, avg score ≥ threshold (waivable by override)
- FR-APP-04: Last-stage advance → OFFER_EXTENDED → trigger offer notification
- FR-APP-05: Reject with reason → audit log + rejection notification
- FR-APP-06: Withdraw → audit log entry
- FR-APP-07: Attach / list / delete documents (RESUME, COVER_LETTER, PORTFOLIO…)
- FR-APP-08: Full audit log retrieval

### Sessions
- FR-SES-01: Create session for current stage; block if active session exists for that stage
- FR-SES-02: Block scheduling if any panelist has a time conflict
- FR-SES-03: Block scheduling if any panelist previously interviewed the same candidate
- FR-SES-04: SCHEDULED → IN_PROGRESS → COMPLETED / NO_SHOW state transitions
- FR-SES-05: Reschedule only when SCHEDULED
- FR-SES-06: Add / remove panelists while session is SCHEDULED

### Evaluations & Decisions
- FR-EVL-01: Per-question evaluation (score 1–5, notes, signals observed)
- FR-EVL-02: Edit evaluation only before session COMPLETED
- FR-EVL-03: `hasSubmitted` flag set on panelist after first evaluation
- FR-DEC-01: Stage decision (STRONG_YES / YES / NO / STRONG_NO) per interviewer
- FR-DEC-02: Resolved verdict computed per `panelVerdictStrategy` (MAJORITY / LEAD_DECIDES / UNANIMOUS / ANY_YES)
- FR-DEC-03: Override requires HIRING_MANAGER or BAR_RAISER

### Take-Home
- FR-TH-01: Send take-home with instructions URL + deadline
- FR-TH-02: Enqueue 3 jobs: sent notification, 24h reminder, expiry trigger
- FR-TH-03: Submit before deadline
- FR-TH-04: Mark as reviewed
- FR-TH-05: Expiry job idempotent — only fires if status still SENT

### Scorecard
- FR-SC-01: Compute weighted aggregate score from all completed stages
- FR-SC-02: Stage weight = sum(stageSkill.weight) or 1 if no skills
- FR-SC-03: Signal coverage = |observed ∩ expected| / |expected|
- FR-SC-04: Recommendation thresholds: ≥4.5 STRONG_HIRE · ≥3.5 HIRE · ≥2.5 NO_HIRE · else STRONG_NO_HIRE
- FR-SC-05: Persist `aggregateScore` only on explicit POST /scorecard (not on GET)

### Notifications
- FR-NOT-01: BullMQ worker processes 10 event types asynchronously
- FR-NOT-02: Every notification writes a `CommunicationLog` row with status PENDING → SENT/FAILED
- FR-NOT-03: Dead-letter logging for failed jobs (console.error minimum for MVP)

### Code Editor
- FR-CE-01: Create test cases (input/output) per question; hidden flag for private cases
- FR-CE-02: Submit code → execute against all test cases via Judge0 → return pass/fail per case
- FR-CE-03: ACCEPTED only when all test cases pass
- FR-CE-04: Submission rejected if session is COMPLETED
- FR-CE-05: Whiteboard save (upsert) per session; blocked when session COMPLETED

---

## 3. Non-Functional Requirements (MVP)

| Category | Requirement |
|----------|-------------|
| Security | Passwords hashed with bcrypt (cost 12) |
| Security | JWT expires in 8 hours |
| Security | All routes except login require authentication |
| Security | HIRING_MANAGER / BAR_RAISER role check on override/reject |
| Correctness | Application advance is atomic (Prisma transaction) |
| Correctness | Duplicate application (same candidate + role, non-closed) → 409 |
| Correctness | Stage index resolved positionally (sort snapshot stages, not by raw orderIndex value) |
| Reliability | BullMQ retry: 3 attempts with exponential backoff on notification jobs |
| Reliability | Judge0 poll timeout 10s; surface TIMEOUT error to client |
| Observability | Fastify logger enabled in all environments |
| Observability | Error handler logs unknown 5xx errors |
| Dev Experience | Swagger UI at /docs; all routes documented |
| Dev Experience | `prisma studio` shows all tables correctly |
