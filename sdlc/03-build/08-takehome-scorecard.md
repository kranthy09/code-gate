# Build Phase 08 — Take-Home & Scorecard

## Goal
Take-home lifecycle with BullMQ-based expiry, and the weighted scoring engine
with separate read vs. persist endpoints.

---

## `src/services/takehome.service.ts`

```ts
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { notificationQueue } from '../queues/notification.queue'

export const takeHomeService = {
  async get(applicationId: string) {
    return prisma.takeHomeAssignment.findFirst({ where: { applicationId } })
  },

  async send(applicationId: string, data: { instructionsUrl: string; deadline: Date }) {
    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: true, snapshotStages: { orderBy: { orderIndex: 'asc' } } },
    })
    if (!app) throw Errors.NOT_FOUND('Application not found')

    const snapshotStage = app.snapshotStages[app.currentStageIndex]
    if (!snapshotStage) throw Errors.UNPROCESSABLE('NO_STAGE', 'No stage at current index')

    const existing = await prisma.takeHomeAssignment.findFirst({
      where: { applicationId, stageId: snapshotStage.stageId },
    })
    if (existing) throw Errors.CONFLICT('Take-home already sent for this stage')

    const assignment = await prisma.takeHomeAssignment.create({
      data: {
        applicationId,
        stageId:         snapshotStage.stageId,
        instructionsUrl: data.instructionsUrl,
        deadline:        data.deadline,
        status:          'SENT',
      },
    })

    // Enqueue 3 jobs (best-effort — Redis outage won't roll back DB record)
    const reminderDelay = data.deadline.getTime() - 24 * 60 * 60 * 1000 - Date.now()
    await notificationQueue.add('takehome.sent', { assignmentId: assignment.id, candidateId: app.candidateId })
    await notificationQueue.add(
      'takehome.deadline_24h',
      { assignmentId: assignment.id, candidateId: app.candidateId },
      { delay: Math.max(0, reminderDelay) },
    )
    await notificationQueue.add(
      'takehome.expire',
      { assignmentId: assignment.id },
      { delay: Math.max(0, data.deadline.getTime() - Date.now()) },
    )

    return assignment
  },

  async submit(applicationId: string, submittedUrl: string) {
    const assignment = await prisma.takeHomeAssignment.findFirst({ where: { applicationId } })
    if (!assignment) throw Errors.NOT_FOUND('No take-home found for this application')
    if (assignment.status === 'EXPIRED') throw Errors.UNPROCESSABLE('EXPIRED', 'Take-home deadline has passed')
    if (['SUBMITTED', 'REVIEWED'].includes(assignment.status)) {
      throw Errors.CONFLICT('Take-home already submitted')
    }
    return prisma.takeHomeAssignment.update({
      where: { id: assignment.id },
      data: { submittedUrl, status: 'SUBMITTED', submittedAt: new Date() },
    })
  },

  async review(applicationId: string) {
    const assignment = await prisma.takeHomeAssignment.findFirst({ where: { applicationId } })
    if (!assignment) throw Errors.NOT_FOUND('No take-home found')
    if (assignment.status !== 'SUBMITTED') {
      throw Errors.UNPROCESSABLE('NOT_SUBMITTED', 'Take-home has not been submitted yet')
    }
    return prisma.takeHomeAssignment.update({ where: { id: assignment.id }, data: { status: 'REVIEWED' } })
  },

  // Called by BullMQ worker — idempotent
  async expire(assignmentId: string) {
    const a = await prisma.takeHomeAssignment.findUnique({ where: { id: assignmentId } })
    if (!a || a.status !== 'SENT') return  // already submitted or reviewed; skip
    await prisma.takeHomeAssignment.update({ where: { id: assignmentId }, data: { status: 'EXPIRED' } })
    await notificationQueue.add('takehome.expired', { assignmentId, applicationId: a.applicationId })
  },
}
```

---

## `src/routes/takehome.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { takeHomeService } from '../services/takehome.service'

export async function takeHomeRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/applications/:applicationId/take-home', H, async (req: any) =>
    takeHomeService.get(req.params.applicationId))

  app.post('/applications/:applicationId/take-home', H, async (req: any, reply) => {
    const body = z.object({
      instructionsUrl: z.string().url(),
      deadline:        z.string().datetime(),
    }).parse(req.body)
    return reply.status(201).send(
      await takeHomeService.send(req.params.applicationId, { ...body, deadline: new Date(body.deadline) })
    )
  })

  app.post('/applications/:applicationId/take-home/submit', H, async (req: any) => {
    const { submitted_url } = z.object({ submitted_url: z.string().url() }).parse(req.body)
    return takeHomeService.submit(req.params.applicationId, submitted_url)
  })

  app.post('/applications/:applicationId/take-home/review', H, async (req: any) =>
    takeHomeService.review(req.params.applicationId))
}
```

---

## `src/services/scorecard.service.ts`

```ts
import { Recommendation } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

function toRecommendation(score: number): Recommendation {
  if (score >= 4.5) return 'STRONG_HIRE'
  if (score >= 3.5) return 'HIRE'
  if (score >= 2.5) return 'NO_HIRE'
  return 'STRONG_NO_HIRE'
}

export const scorecardService = {
  // Pure compute — does not write to DB
  async compute(applicationId: string) {
    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        snapshotStages: {
          include: { stage: { include: { skills: true } } },
          orderBy: { orderIndex: 'asc' },
        },
        sessions: {
          where: { status: 'COMPLETED' },
          include: { evaluations: { include: { question: true } }, decisions: true },
        },
      },
    })
    if (!app) throw Errors.NOT_FOUND('Application not found')

    const stageScores = []
    let weightedSum = 0
    let totalWeight = 0

    for (const snapshot of app.snapshotStages) {
      const session = app.sessions.find((s) => s.stageId === snapshot.stageId)
      if (!session) continue

      const stage  = snapshot.stage
      const evals  = session.evaluations
      const avgScore = evals.length > 0 ? evals.reduce((sum, e) => sum + e.score, 0) / evals.length : 0

      const stageWeight = stage.skills.length > 0
        ? stage.skills.reduce((sum, sk) => sum + sk.weight, 0)
        : 1

      const allExpected = [...new Set(evals.flatMap((e) => e.question.expectedSignals))]
      const allObserved = [...new Set(evals.flatMap((e) => e.signalsObserved))]
      const observed    = allExpected.filter((s) => allObserved.includes(s))
      const signalCoverage = allExpected.length > 0 ? observed.length / allExpected.length : null
      const missingSignals = allExpected.filter((s) => !allObserved.includes(s))

      const lead = session.decisions.find((d) => !d.isOverride) ?? session.decisions[0] ?? null

      weightedSum  += avgScore * stageWeight
      totalWeight  += stageWeight

      stageScores.push({
        stageId:        stage.id,
        stageName:      stage.name,
        stageType:      stage.type,
        averageScore:   Math.round(avgScore * 100) / 100,
        passThreshold:  stage.passScoreThreshold,
        passed:         avgScore >= stage.passScoreThreshold,
        signalCoverage, // null when no expected signals defined
        missingSignals,
        verdict:        lead?.verdict ?? null,
      })
    }

    const overallScore = totalWeight > 0
      ? Math.round((weightedSum / totalWeight) * 100) / 100
      : 0

    return {
      applicationId,
      overallScore,
      recommendation:   toRecommendation(overallScore),
      stagesCompleted:  stageScores.length,
      stageScores,
    }
  },

  // Explicit persist — called on POST
  async computeAndPersist(applicationId: string) {
    const result = await this.compute(applicationId)
    await prisma.application.update({
      where: { id: applicationId },
      data:  { aggregateScore: result.overallScore },
    })
    return result
  },
}
```

---

## `src/routes/scorecards.ts`

```ts
import { FastifyInstance } from 'fastify'
import { scorecardService } from '../services/scorecard.service'

export async function scorecardRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  // Read-only compute (does not persist aggregateScore)
  app.get('/applications/:applicationId/scorecard', H, async (req: any) =>
    scorecardService.compute(req.params.applicationId))

  // Compute + persist aggregateScore on application record
  app.post('/applications/:applicationId/scorecard', H, async (req: any) =>
    scorecardService.computeAndPersist(req.params.applicationId))
}
```

---

## Register in `src/app.ts`
```ts
import { takeHomeRoutes }  from './routes/takehome'
import { scorecardRoutes } from './routes/scorecards'
await app.register(takeHomeRoutes,  { prefix: '/v1' })
await app.register(scorecardRoutes, { prefix: '/v1' })
```

---

## Acceptance Criteria
- Sending take-home enqueues 3 BullMQ jobs
- Submitting after EXPIRED → 422 EXPIRED
- `expire()` is idempotent — skips if status ≠ SENT
- `GET /scorecard` does not update `application.aggregateScore`
- `POST /scorecard` updates `application.aggregateScore`
- Stage weight of 3 counts 3× a stage with weight 1
- `signalCoverage` is null when no expected signals defined (not 1.0)
- Recommendation thresholds: exactly 3.5 → HIRE (not NO_HIRE)
