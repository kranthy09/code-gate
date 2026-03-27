# CodeGate — Known Gaps & Post-MVP Backlog

All gaps below are already **fixed** in the build documents (phases 01–11).
This file records what was intentionally deferred and explains the trade-off.

---

## Fixed in MVP Build (already applied in sdlc/03-build/)

| ID | Fix applied |
|----|-------------|
| Password auth | Phase 02 — bcrypt login, JWT expires in 8h |
| JWT expiry | Phase 02 — `expiresIn: config.jwtExpiresIn` |
| Wrong candidateId on code submission | Phase 10 — derived from `session.application.candidateId` |
| Offer notification never fired | Phase 06 — `application.offer` enqueued on last-stage advance |
| Rejection notification never fired | Phase 06 — `application.rejected` enqueued on reject |
| Withdraw no audit log | Phase 06 — wrapped in transaction, audit entry added |
| `takehome.expired` no handler | Phase 09 — handler added (log + TODO for HM email) |
| Scorecard GET writes to DB | Phase 08 — GET is read-only; POST persists |
| Snapshot orderIndex gap | Phase 06 — positional snapshot (0,1,2...) not copied from Stage.orderIndex |
| PATCH routes bypass Zod | Phase 05, 06 — Zod schemas added to all PATCH bodies |
| Whiteboard writable after session | Phase 10 — 422 if session.status === COMPLETED |
| `isAvailableAt` misses multiple conflicts | Phase 05 — uses `findMany`, checks all overlapping sessions |
| `signalCoverage` defaults 1.0 with no signals | Phase 08 — returns `null` when no expected signals |
| Date query params unvalidated | Phase 05 — `z.string().datetime()` on availability query |
| CommunicationLog status always SENT | Phase 09 — PENDING → SENT/FAILED lifecycle |
| Password never returned in responses | Phase 05 — all interviewer queries use `select` to exclude password |

---

## Deferred — Post-MVP Backlog

### P1 — Do soon after launch

**BIZ-RACE: Race condition on advance()**
Two concurrent `advance()` calls can both pass guards before either commits.
Fix: add a `version Int @default(0)` field to `Application`; use optimistic locking
(`WHERE id = ? AND version = ?`, reject if 0 rows updated).

**INFRA-ATOMIC: BullMQ jobs not atomic with DB**
Take-home DB record is committed, then 3 Redis jobs enqueued separately.
Redis outage after DB commit loses all delayed jobs silently.
Fix: use a transactional outbox table (`OutboxEvent`) or BullMQ `FlowProducer`
to guarantee job creation survives DB transactions.

**NOTIFY-HM: `takehome.expired` hiring manager email**
The `case 'takehome.expired'` handler only logs to console.
Fix: query the application's creating interviewer (or a config-defined HM email)
and send an email notification.

### P2 — Scalability

**API-PAGINATION: No pagination on list endpoints**
All `findMany` queries return full result sets.
Fix: add `skip`/`take` query params (default `take: 50`) to `/interviewers`,
`/applications`, `/sessions`, `/evaluations`, `/communications`.

**INFRA-JUDGE0: Busy-polling blocks event loop**
`runOnJudge0` sleeps in a loop (500ms × 20 = 10s) on the main thread.
Fix: use Judge0's `callback_url` parameter to push results back asynchronously,
then store in a polling cache or WebSocket.

**INFRA-REDIS: Single Redis is SPOF for both queue and Judge0**
Fix: separate Redis instances (app queue vs Judge0).

### P3 — Observability

**OBS-DLQ: No dead-letter queue**
Failed notification jobs are only console-logged after 3 retries.
Fix: add a separate `codegate:notifications:dlq` queue; on `failed` event,
move job there and alert via Slack/PagerDuty.

**OBS-METRICS: No request metrics**
Fix: add `@fastify/metrics` (Prometheus) and expose `/metrics` endpoint.
Track: p99 latency, error rate, Judge0 execution time.
