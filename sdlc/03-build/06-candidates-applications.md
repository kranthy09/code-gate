# Build Phase 06 — Candidates & Applications

## Goal
Candidate registration and the full application state machine with all 4 advance guards,
notifications on advance/reject/withdraw, and immutable audit log on every status change.

---

## `src/services/candidate.service.ts`

```ts
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const candidateService = {
  async create(data: { fullName: string; email: string; resumeUrl?: string; profile?: object }) {
    const exists = await prisma.candidate.findUnique({ where: { email: data.email } })
    if (exists) throw Errors.CONFLICT('Candidate with this email already exists')
    return prisma.candidate.create({ data })
  },

  async getById(id: string) {
    const c = await prisma.candidate.findUnique({ where: { id } })
    if (!c) throw Errors.NOT_FOUND('Candidate not found')
    return c
  },

  async update(id: string, data: { fullName?: string; resumeUrl?: string; profile?: object }) {
    await this.getById(id)
    return prisma.candidate.update({ where: { id }, data })
  },

  async listApplications(candidateId: string) {
    return prisma.application.findMany({
      where: { candidateId },
      include: { role: true },
      orderBy: { appliedAt: 'desc' },
    })
  },

  async search(email?: string) {
    return prisma.candidate.findMany({
      where: email ? { email: { contains: email, mode: 'insensitive' } } : {},
      orderBy: { createdAt: 'desc' },
    })
  },
}
```

---

## `src/services/application.service.ts`

```ts
import { ApplicationStatus } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { notificationQueue } from '../queues/notification.queue'

export const applicationService = {
  async create(data: { candidateId: string; roleId: string }) {
    // Guard: no active application for same candidate + role
    const active = await prisma.application.findFirst({
      where: {
        candidateId: data.candidateId,
        roleId:      data.roleId,
        status:      { notIn: ['REJECTED', 'WITHDRAWN'] },
      },
    })
    if (active) throw Errors.CONFLICT('An active application already exists for this candidate and role')

    const role = await prisma.role.findUnique({
      where: { id: data.roleId },
      include: { template: { include: { stages: { orderBy: { orderIndex: 'asc' } } } } },
    })
    if (!role) throw Errors.NOT_FOUND('Role not found')
    if (!role.template) throw Errors.UNPROCESSABLE('NO_TEMPLATE', 'Role has no interview template assigned')
    if (role.template.stages.length === 0) throw Errors.UNPROCESSABLE('NO_STAGES', 'Interview template has no stages')

    return prisma.$transaction(async (tx) => {
      const application = await tx.application.create({
        data: {
          candidateId: data.candidateId,
          roleId:      data.roleId,
          templateSnapshotId: role.template!.id,
          status: 'APPLIED',
          currentStageIndex: 0,
        },
      })
      // Snapshot uses positional index (0, 1, 2...), NOT the Stage.orderIndex value
      await tx.applicationSnapshotStage.createMany({
        data: role.template!.stages.map((s, position) => ({
          applicationId: application.id,
          stageId:       s.id,
          orderIndex:    position,        // positional, always sequential
        })),
      })
      await tx.applicationAuditLog.create({
        data: { applicationId: application.id, changedBy: 'SYSTEM', field: 'status', oldValue: null, newValue: 'APPLIED' },
      })
      return application
    })
  },

  async getById(id: string) {
    const app = await prisma.application.findUnique({
      where: { id },
      include: {
        candidate: true,
        role: true,
        documents: true,
        snapshotStages: { include: { stage: true }, orderBy: { orderIndex: 'asc' } },
        sessions: { orderBy: { scheduledAt: 'desc' }, take: 1 },
      },
    })
    if (!app) throw Errors.NOT_FOUND('Application not found')
    return app
  },

  async advance(id: string, actorId: string) {
    const app = await this.getById(id)

    if (['REJECTED', 'WITHDRAWN', 'HIRED', 'OFFER_EXTENDED'].includes(app.status)) {
      throw Errors.UNPROCESSABLE('INVALID_STATE', `Cannot advance application in status ${app.status}`)
    }

    // Positional lookup (snapshot orderIndex is 0, 1, 2...)
    const snapshotStage = app.snapshotStages[app.currentStageIndex]
    if (!snapshotStage) throw Errors.UNPROCESSABLE('NO_STAGE', 'No stage found at current index')

    const session = await prisma.interviewSession.findFirst({
      where: { applicationId: id, stageId: snapshotStage.stageId },
      include: { stage: true, panel: true, evaluations: true, decisions: true },
    })

    // Guard 1: session must be COMPLETED
    if (!session || session.status !== 'COMPLETED') {
      throw Errors.UNPROCESSABLE('SESSION_NOT_COMPLETE', 'Current stage session must be COMPLETED before advancing')
    }

    // Guard 2: min evaluators met
    const submittedCount = session.panel.filter((p) => p.hasSubmitted).length
    if (submittedCount < session.stage.minEvaluators) {
      throw Errors.UNPROCESSABLE(
        'MISSING_EVALUATIONS',
        `${session.stage.minEvaluators - submittedCount} panelist(s) have not submitted evaluations`,
      )
    }

    // Guard 3: stage decision exists
    if (session.decisions.length === 0) {
      throw Errors.UNPROCESSABLE('NO_DECISION', 'No stage decision submitted for this session')
    }

    // Guard 4: score threshold (waived if any override decision exists)
    const hasOverride = session.decisions.some((d) => d.isOverride)
    if (!hasOverride) {
      const scores = session.evaluations.map((e) => e.score)
      const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0
      if (avgScore < session.stage.passScoreThreshold) {
        throw Errors.UNPROCESSABLE(
          'SCORE_BELOW_THRESHOLD',
          `Aggregate score ${avgScore.toFixed(1)} is below required threshold ${session.stage.passScoreThreshold}`,
        )
      }
    }

    const totalStages = app.snapshotStages.length
    const nextIndex   = app.currentStageIndex + 1
    const newStatus: ApplicationStatus = nextIndex >= totalStages ? 'OFFER_EXTENDED' : 'IN_PROCESS'

    return prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id },
        data: {
          currentStageIndex: nextIndex,
          status:            newStatus,
          ...(newStatus === 'OFFER_EXTENDED' ? { closedAt: new Date() } : {}),
        },
      })
      await tx.applicationAuditLog.create({
        data: { applicationId: id, changedBy: actorId, field: 'status', oldValue: app.status, newValue: newStatus },
      })

      // Enqueue offer notification when last stage cleared
      if (newStatus === 'OFFER_EXTENDED') {
        await notificationQueue.add('application.offer', { applicationId: id })
      }

      return updated
    })
  },

  async reject(id: string, actorId: string, reason: string) {
    const app = await this.getById(id)
    if (['REJECTED', 'WITHDRAWN', 'HIRED'].includes(app.status)) {
      throw Errors.UNPROCESSABLE('INVALID_STATE', `Cannot reject application in status ${app.status}`)
    }
    return prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id },
        data: { status: 'REJECTED', closedAt: new Date() },
      })
      await tx.applicationAuditLog.create({
        data: { applicationId: id, changedBy: actorId, field: 'status', oldValue: app.status, newValue: 'REJECTED' },
      })
      // Enqueue rejection notification
      await notificationQueue.add('application.rejected', { applicationId: id })
      return updated
    })
  },

  async withdraw(id: string, actorId: string) {
    const app = await this.getById(id)
    if (['REJECTED', 'WITHDRAWN', 'HIRED'].includes(app.status)) {
      throw Errors.UNPROCESSABLE('INVALID_STATE', 'Cannot withdraw application in this state')
    }
    return prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id },
        data: { status: 'WITHDRAWN', closedAt: new Date() },
      })
      await tx.applicationAuditLog.create({
        data: { applicationId: id, changedBy: actorId, field: 'status', oldValue: app.status, newValue: 'WITHDRAWN' },
      })
      return updated
    })
  },

  async getAudit(applicationId: string) {
    return prisma.applicationAuditLog.findMany({
      where: { applicationId }, orderBy: { changedAt: 'asc' },
    })
  },

  async addDocument(applicationId: string, data: { type: any; fileUrl: string }) {
    return prisma.applicationDocument.create({ data: { applicationId, ...data } })
  },

  async listDocuments(applicationId: string) {
    return prisma.applicationDocument.findMany({ where: { applicationId } })
  },

  async removeDocument(id: string, applicationId: string) {
    const doc = await prisma.applicationDocument.findFirst({ where: { id, applicationId } })
    if (!doc) throw Errors.NOT_FOUND('Document not found')
    await prisma.applicationDocument.delete({ where: { id } })
  },
}
```

---

## `src/routes/candidates.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { candidateService } from '../services/candidate.service'

export async function candidateRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/candidates', H, async (req: any) => candidateService.search(req.query.email))

  app.post('/candidates', H, async (req: any, reply) => {
    const body = z.object({
      fullName:  z.string().min(1),
      email:     z.string().email(),
      resumeUrl: z.string().url().optional(),
      profile:   z.record(z.unknown()).optional(),
    }).parse(req.body)
    return reply.status(201).send(await candidateService.create(body))
  })

  app.get('/candidates/:candidateId', H, async (req: any) =>
    candidateService.getById(req.params.candidateId))

  app.patch('/candidates/:candidateId', H, async (req: any) => {
    const body = z.object({
      fullName:  z.string().min(1).optional(),
      resumeUrl: z.string().url().optional(),
      profile:   z.record(z.unknown()).optional(),
    }).parse(req.body)
    return candidateService.update(req.params.candidateId, body)
  })

  app.get('/candidates/:candidateId/applications', H, async (req: any) =>
    candidateService.listApplications(req.params.candidateId))
}
```

---

## `src/routes/applications.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { applicationService } from '../services/application.service'

export async function applicationRoutes(app: FastifyInstance) {
  const H  = { preHandler: [app.authenticate] }
  const HM = { preHandler: [app.authenticate, app.requireRoles('HIRING_MANAGER', 'BAR_RAISER')] }

  app.post('/applications', H, async (req: any, reply) => {
    const body = z.object({ candidateId: z.string().uuid(), roleId: z.string().uuid() }).parse(req.body)
    return reply.status(201).send(await applicationService.create(body))
  })

  app.get('/applications/:applicationId', H, async (req: any) =>
    applicationService.getById(req.params.applicationId))

  app.post('/applications/:applicationId/advance', H, async (req: any) =>
    applicationService.advance(req.params.applicationId, req.actor.interviewerId))

  app.post('/applications/:applicationId/reject', HM, async (req: any) => {
    const { reason } = z.object({ reason: z.string().min(1) }).parse(req.body)
    return applicationService.reject(req.params.applicationId, req.actor.interviewerId, reason)
  })

  app.post('/applications/:applicationId/withdraw', H, async (req: any) =>
    applicationService.withdraw(req.params.applicationId, req.actor.interviewerId))

  app.get('/applications/:applicationId/audit', H, async (req: any) =>
    applicationService.getAudit(req.params.applicationId))

  app.get('/applications/:applicationId/documents', H, async (req: any) =>
    applicationService.listDocuments(req.params.applicationId))

  app.post('/applications/:applicationId/documents', H, async (req: any, reply) => {
    const body = z.object({ type: z.string(), fileUrl: z.string().url() }).parse(req.body)
    return reply.status(201).send(await applicationService.addDocument(req.params.applicationId, body))
  })

  app.delete('/applications/:applicationId/documents/:documentId', H, async (req: any, reply) => {
    await applicationService.removeDocument(req.params.documentId, req.params.applicationId)
    return reply.status(204).send()
  })
}
```

---

## Register in `src/app.ts`
```ts
import { candidateRoutes }    from './routes/candidates'
import { applicationRoutes }  from './routes/applications'
await app.register(candidateRoutes,   { prefix: '/v1' })
await app.register(applicationRoutes, { prefix: '/v1' })
```

---

## Acceptance Criteria
- Duplicate active application → 409
- `advance` → 422 with correct code for each failed guard
- Last-stage advance → `OFFER_EXTENDED` + `application.offer` job enqueued
- Reject → `REJECTED` status + `application.rejected` job enqueued
- Withdraw → `WITHDRAWN` status + audit log entry written
- Every status change has an `ApplicationAuditLog` row
- `reject` requires HIRING_MANAGER or BAR_RAISER role; recruiter gets 403
- Snapshot `orderIndex` is positional (0, 1, 2...) regardless of Stage.orderIndex values
