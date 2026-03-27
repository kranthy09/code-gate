# CodeGate — Integration Tests

## Strategy
Minimal cross-functional tests that validate the full business flow end-to-end.
No unit tests. Each test exercises a real DB + real service layer.
Use a separate test database (`codegate_test`) seeded fresh per suite.

---

## Setup — `tests/helpers/app.ts`

```ts
import { buildApp } from '../../src/app'
import { prisma }   from '../../src/repositories/prisma'
import bcrypt       from 'bcrypt'

export async function setupTestApp() {
  const app = await buildApp()
  await app.ready()
  return app
}

export async function seedAdmin() {
  return prisma.interviewer.upsert({
    where:  { email: 'test-admin@codegate.io' },
    update: {},
    create: {
      name:          'Test Admin',
      email:         'test-admin@codegate.io',
      password:      await bcrypt.hash('TestPass@1', 12),
      role:          'HIRING_MANAGER',
      expertiseTags: [],
    },
  })
}

export async function getToken(app: any, email = 'test-admin@codegate.io', password = 'TestPass@1') {
  const res = await app.inject({
    method: 'POST', url: '/v1/auth/login',
    payload: { email, password },
  })
  return JSON.parse(res.body).token
}

export async function cleanDb() {
  // Delete in FK-safe order
  await prisma.testCaseRun.deleteMany()
  await prisma.codeSubmission.deleteMany()
  await prisma.whiteboardSnapshot.deleteMany()
  await prisma.evaluation.deleteMany()
  await prisma.stageDecision.deleteMany()
  await prisma.sessionPanel.deleteMany()
  await prisma.interviewSession.deleteMany()
  await prisma.takeHomeAssignment.deleteMany()
  await prisma.communicationLog.deleteMany()
  await prisma.applicationAuditLog.deleteMany()
  await prisma.applicationDocument.deleteMany()
  await prisma.applicationSnapshotStage.deleteMany()
  await prisma.application.deleteMany()
  await prisma.testCase.deleteMany()
  await prisma.questionBank.deleteMany()
  await prisma.stageSkill.deleteMany()
  await prisma.stage.deleteMany()
  await prisma.interviewTemplate.deleteMany()
  await prisma.roleSkill.deleteMany()
  await prisma.role.deleteMany()
  await prisma.skill.deleteMany()
  await prisma.candidate.deleteMany()
  await prisma.interviewer.deleteMany()
}
```

---

## Test File — `tests/integration.test.ts`

```ts
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestApp, seedAdmin, getToken, cleanDb } from './helpers/app'
import { prisma } from '../src/repositories/prisma'

let app: any
let token: string
let adminId: string

beforeAll(async () => {
  app = await setupTestApp()
})

afterAll(async () => {
  await app.close()
  await prisma.$disconnect()
})

beforeEach(async () => {
  await cleanDb()
  const admin = await seedAdmin()
  adminId = admin.id
  token = await getToken(app)
})

const auth = () => ({ Authorization: `Bearer ${token}` })

// ── Auth ──────────────────────────────────────────────────────

describe('Auth', () => {
  it('login with valid credentials returns JWT', async () => {
    const res = await app.inject({
      method: 'POST', url: '/v1/auth/login',
      payload: { email: 'test-admin@codegate.io', password: 'TestPass@1' },
    })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).token).toBeDefined()
  })

  it('wrong password returns 401', async () => {
    const res = await app.inject({
      method: 'POST', url: '/v1/auth/login',
      payload: { email: 'test-admin@codegate.io', password: 'wrong' },
    })
    expect(res.statusCode).toBe(401)
  })

  it('protected route without token returns 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/skills' })
    expect(res.statusCode).toBe(401)
  })
})

// ── Application State Machine ─────────────────────────────────

describe('Application state machine', () => {
  it('full lifecycle: create → advance → offer', async () => {
    // Seed template + stage + role + candidate
    const template = await prisma.interviewTemplate.create({ data: { name: 'T1' } })
    const stage = await prisma.stage.create({
      data: {
        templateId: template.id, orderIndex: 0, name: 'Tech', type: 'DSA',
        durationMins: 60, passScoreThreshold: 3.0, minEvaluators: 1,
      },
    })
    const role = await prisma.role.create({
      data: { title: 'Engineer', department: 'Eng', level: 'MID', templateId: template.id },
    })
    const candidate = await prisma.candidate.create({
      data: { fullName: 'Jane', email: 'jane@test.com' },
    })

    // Create application
    const appRes = await app.inject({
      method: 'POST', url: '/v1/applications',
      headers: auth(),
      payload: { candidateId: candidate.id, roleId: role.id },
    })
    expect(appRes.statusCode).toBe(201)
    const application = JSON.parse(appRes.body)
    expect(application.status).toBe('APPLIED')

    // Create + complete session
    const session = await prisma.interviewSession.create({
      data: { applicationId: application.id, stageId: stage.id, status: 'COMPLETED', scheduledAt: new Date() },
    })
    await prisma.sessionPanel.create({
      data: { sessionId: session.id, interviewerId: adminId, role: 'LEAD', hasSubmitted: true },
    })
    const q = await prisma.questionBank.create({
      data: { stageId: stage.id, question: 'Q1', difficulty: 'EASY', category: 'algo', expectedSignals: ['loops'] },
    })
    await prisma.evaluation.create({
      data: { sessionId: session.id, questionId: q.id, interviewerId: adminId, score: 4, signalsObserved: ['loops'] },
    })
    await prisma.stageDecision.create({
      data: { sessionId: session.id, interviewerId: adminId, verdict: 'YES' },
    })

    // Advance
    const advRes = await app.inject({
      method: 'POST', url: `/v1/applications/${application.id}/advance`,
      headers: auth(),
    })
    expect(advRes.statusCode).toBe(200)
    const advanced = JSON.parse(advRes.body)
    // Single stage template → OFFER_EXTENDED on first advance
    expect(advanced.status).toBe('OFFER_EXTENDED')

    // Audit log should have 2 entries: APPLIED + OFFER_EXTENDED
    const audit = await prisma.applicationAuditLog.findMany({ where: { applicationId: application.id } })
    expect(audit).toHaveLength(2)
  })

  it('duplicate active application returns 409', async () => {
    const template = await prisma.interviewTemplate.create({ data: { name: 'T2' } })
    await prisma.stage.create({
      data: { templateId: template.id, orderIndex: 0, name: 'S', type: 'SCREENING', durationMins: 30 },
    })
    const role = await prisma.role.create({
      data: { title: 'Dev', department: 'Eng', level: 'JUNIOR', templateId: template.id },
    })
    const candidate = await prisma.candidate.create({ data: { fullName: 'Bob', email: 'bob@test.com' } })

    await app.inject({ method: 'POST', url: '/v1/applications', headers: auth(),
      payload: { candidateId: candidate.id, roleId: role.id } })

    const res2 = await app.inject({ method: 'POST', url: '/v1/applications', headers: auth(),
      payload: { candidateId: candidate.id, roleId: role.id } })
    expect(res2.statusCode).toBe(409)
  })

  it('advance blocked when session not completed', async () => {
    const template = await prisma.interviewTemplate.create({ data: { name: 'T3' } })
    const stage = await prisma.stage.create({
      data: { templateId: template.id, orderIndex: 0, name: 'S', type: 'SCREENING', durationMins: 30 },
    })
    const role = await prisma.role.create({
      data: { title: 'Dev2', department: 'Eng', level: 'MID', templateId: template.id },
    })
    const candidate = await prisma.candidate.create({ data: { fullName: 'Alice', email: 'alice@test.com' } })
    const appRes = await app.inject({ method: 'POST', url: '/v1/applications', headers: auth(),
      payload: { candidateId: candidate.id, roleId: role.id } })
    const { id } = JSON.parse(appRes.body)

    // Session is SCHEDULED, not COMPLETED
    await prisma.interviewSession.create({
      data: { applicationId: id, stageId: stage.id, status: 'SCHEDULED', scheduledAt: new Date() },
    })

    const advRes = await app.inject({ method: 'POST', url: `/v1/applications/${id}/advance`, headers: auth() })
    expect(advRes.statusCode).toBe(422)
    expect(JSON.parse(advRes.body).code).toBe('SESSION_NOT_COMPLETE')
  })

  it('reject requires HIRING_MANAGER role', async () => {
    // Create INTERVIEWER role user
    const bcrypt = await import('bcrypt')
    const plain = await prisma.interviewer.create({
      data: { name: 'Interviewer', email: 'iv@test.com', password: await bcrypt.hash('pass123!', 12), role: 'INTERVIEWER', expertiseTags: [] },
    })
    const ivToken = await getToken(app, 'iv@test.com', 'pass123!')

    // Create an application to reject
    const template = await prisma.interviewTemplate.create({ data: { name: 'T4' } })
    await prisma.stage.create({ data: { templateId: template.id, orderIndex: 0, name: 'S', type: 'SCREENING', durationMins: 30 } })
    const role = await prisma.role.create({ data: { title: 'Dev3', department: 'Eng', level: 'MID', templateId: template.id } })
    const candidate = await prisma.candidate.create({ data: { fullName: 'Carol', email: 'carol@test.com' } })
    const appRes = await app.inject({ method: 'POST', url: '/v1/applications', headers: auth(), payload: { candidateId: candidate.id, roleId: role.id } })
    const { id } = JSON.parse(appRes.body)

    const rejectRes = await app.inject({
      method: 'POST', url: `/v1/applications/${id}/reject`,
      headers: { Authorization: `Bearer ${ivToken}` },
      payload: { reason: 'Not qualified' },
    })
    expect(rejectRes.statusCode).toBe(403)
  })
})

// ── Scorecard ─────────────────────────────────────────────────

describe('Scorecard', () => {
  it('GET scorecard does not persist aggregateScore', async () => {
    const template = await prisma.interviewTemplate.create({ data: { name: 'SC1' } })
    const stage = await prisma.stage.create({
      data: { templateId: template.id, orderIndex: 0, name: 'Tech', type: 'DSA', durationMins: 60 },
    })
    const role = await prisma.role.create({ data: { title: 'E', department: 'Eng', level: 'MID', templateId: template.id } })
    const candidate = await prisma.candidate.create({ data: { fullName: 'Dave', email: 'dave@test.com' } })
    const appRecord = await prisma.application.create({
      data: {
        candidateId: candidate.id, roleId: role.id, templateSnapshotId: template.id,
        snapshotStages: { create: [{ stageId: stage.id, orderIndex: 0 }] },
      },
    })
    const session = await prisma.interviewSession.create({
      data: { applicationId: appRecord.id, stageId: stage.id, status: 'COMPLETED', scheduledAt: new Date() },
    })
    const q = await prisma.questionBank.create({
      data: { stageId: stage.id, question: 'Q', difficulty: 'EASY', category: 'algo', expectedSignals: [] },
    })
    await prisma.evaluation.create({ data: { sessionId: session.id, questionId: q.id, interviewerId: adminId, score: 5, signalsObserved: [] } })

    // GET should NOT persist
    await app.inject({ method: 'GET', url: `/v1/applications/${appRecord.id}/scorecard`, headers: auth() })
    const after = await prisma.application.findUnique({ where: { id: appRecord.id } })
    expect(after?.aggregateScore).toBeNull()

    // POST should persist
    await app.inject({ method: 'POST', url: `/v1/applications/${appRecord.id}/scorecard`, headers: auth() })
    const persisted = await prisma.application.findUnique({ where: { id: appRecord.id } })
    expect(persisted?.aggregateScore).toBe(5)
  })
})
```

---

## Run Tests
```bash
# Use a separate test DB
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/codegate_test npm test
```

```json
// vitest.config.ts
import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: { globals: true, testTimeout: 30000 }
})
```
