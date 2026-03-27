# Build Phase 07 — Sessions, Evaluations & Decisions

## Goal
Session lifecycle (SCHEDULED → IN_PROGRESS → COMPLETED), multi-panel management,
per-question evaluations, and stage-level verdict resolution with 4 strategies.

---

## `src/services/session.service.ts`

```ts
import { PanelRole, SessionStatus } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { questionService } from './question.service'
import { interviewerService } from './interviewer.service'
import { notificationQueue } from '../queues/notification.queue'

export const sessionService = {
  async listForApplication(applicationId: string) {
    return prisma.interviewSession.findMany({
      where: { applicationId },
      include: { stage: true, panel: { include: { interviewer: { select: { id: true, name: true, role: true } } } } },
      orderBy: { scheduledAt: 'asc' },
    })
  },

  async getById(id: string) {
    const session = await prisma.interviewSession.findUnique({
      where: { id },
      include: {
        stage:      { include: { skills: { include: { skill: true } } } },
        panel:      { include: { interviewer: { select: { id: true, name: true, role: true } } } },
        evaluations: true,
        decisions:   true,
      },
    })
    if (!session) throw Errors.NOT_FOUND('Session not found')
    return session
  },

  async create(applicationId: string, data: {
    scheduledAt: Date
    meetingUrl?: string
    panel: { interviewerId: string; role: PanelRole }[]
  }) {
    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { snapshotStages: { orderBy: { orderIndex: 'asc' } }, candidate: true },
    })
    if (!app) throw Errors.NOT_FOUND('Application not found')

    // Positional lookup
    const snapshotStage = app.snapshotStages[app.currentStageIndex]
    if (!snapshotStage) throw Errors.UNPROCESSABLE('NO_STAGE', 'No stage at current index')

    const stage = await prisma.stage.findUnique({ where: { id: snapshotStage.stageId } })
    if (!stage) throw Errors.NOT_FOUND('Stage not found')

    // Guard: no active session for this stage already
    const existing = await prisma.interviewSession.findFirst({
      where: { applicationId, stageId: stage.id, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
    })
    if (existing) throw Errors.CONFLICT('A session is already scheduled or in progress for this stage')

    // Guard: validate all panelists available + no prior candidate contact
    for (const member of data.panel) {
      const available = await interviewerService.isAvailableAt(member.interviewerId, data.scheduledAt, stage.durationMins)
      if (!available) {
        throw Errors.CONFLICT(`Interviewer ${member.interviewerId} is not available at the requested time`)
      }
      const priorContact = await prisma.sessionPanel.findFirst({
        where: {
          interviewerId: member.interviewerId,
          session: { application: { candidateId: app.candidateId } },
        },
      })
      if (priorContact) {
        throw Errors.CONFLICT(`Interviewer ${member.interviewerId} has previously interviewed this candidate`)
      }
    }

    const questions = await questionService.selectForSession(
      stage.id, app.candidateId,
      (stage.scoringRubric as any)?.questionDistribution,
    )

    return prisma.$transaction(async (tx) => {
      const session = await tx.interviewSession.create({
        data: { applicationId, stageId: stage.id, status: 'SCHEDULED', scheduledAt: data.scheduledAt, meetingUrl: data.meetingUrl },
      })
      await tx.sessionPanel.createMany({
        data: data.panel.map((p) => ({ sessionId: session.id, interviewerId: p.interviewerId, role: p.role })),
      })
      await notificationQueue.add('session.scheduled', {
        sessionId:   session.id,
        candidateId: app.candidateId,
        panelIds:    data.panel.map((p) => p.interviewerId),
        scheduledAt: data.scheduledAt,
        stageName:   stage.name,
      })
      return { ...session, assignedQuestions: questions }
    })
  },

  async transition(id: string, status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW', extra?: { recordingUrl?: string }) {
    const session = await this.getById(id)
    const allowed: Record<string, SessionStatus[]> = {
      SCHEDULED:   ['IN_PROGRESS', 'CANCELLED'],
      IN_PROGRESS: ['COMPLETED', 'NO_SHOW'],
    }
    if (!allowed[session.status]?.includes(status)) {
      throw Errors.UNPROCESSABLE('INVALID_TRANSITION', `Cannot move session from ${session.status} to ${status}`)
    }
    return prisma.interviewSession.update({
      where: { id },
      data: {
        status,
        ...(status === 'IN_PROGRESS' ? { startedAt: new Date() }                       : {}),
        ...(status === 'COMPLETED'   ? { completedAt: new Date(), ...extra }            : {}),
      },
    })
  },

  async reschedule(id: string, scheduledAt: Date) {
    const session = await this.getById(id)
    if (session.status !== 'SCHEDULED') {
      throw Errors.UNPROCESSABLE('INVALID_STATE', 'Only SCHEDULED sessions can be rescheduled')
    }
    return prisma.interviewSession.update({ where: { id }, data: { scheduledAt } })
  },

  async addPanelMember(sessionId: string, data: { interviewerId: string; role: PanelRole }) {
    const session = await this.getById(sessionId)
    if (session.status !== 'SCHEDULED') throw Errors.UNPROCESSABLE('INVALID_STATE', 'Session already started')
    return prisma.sessionPanel.create({ data: { sessionId, ...data } })
  },

  async removePanelMember(sessionId: string, interviewerId: string) {
    const member = await prisma.sessionPanel.findUnique({
      where: { sessionId_interviewerId: { sessionId, interviewerId } },
    })
    if (!member) throw Errors.NOT_FOUND('Panel member not found')
    await prisma.sessionPanel.delete({ where: { sessionId_interviewerId: { sessionId, interviewerId } } })
  },
}
```

---

## `src/services/evaluation.service.ts`

```ts
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const evaluationService = {
  async list(sessionId: string) {
    return prisma.evaluation.findMany({
      where: { sessionId },
      include: { question: true, interviewer: { select: { id: true, name: true } } },
    })
  },

  async create(sessionId: string, interviewerId: string, data: {
    questionId: string; score: number; notes?: string; signalsObserved?: string[]
  }) {
    const session = await prisma.interviewSession.findUnique({ where: { id: sessionId } })
    if (!session) throw Errors.NOT_FOUND('Session not found')
    if (session.status === 'COMPLETED') throw Errors.UNPROCESSABLE('SESSION_CLOSED', 'Session already completed')

    const exists = await prisma.evaluation.findUnique({
      where: { sessionId_questionId_interviewerId: { sessionId, questionId: data.questionId, interviewerId } },
    })
    if (exists) throw Errors.CONFLICT('Evaluation already submitted for this question by this interviewer')

    const eval_ = await prisma.evaluation.create({
      data: { sessionId, interviewerId, ...data, signalsObserved: data.signalsObserved ?? [] },
    })
    await this.maybeMarkSubmitted(sessionId, interviewerId)
    return eval_
  },

  async update(id: string, sessionId: string, data: Partial<{ score: number; notes: string; signalsObserved: string[] }>) {
    const session = await prisma.interviewSession.findUnique({ where: { id: sessionId } })
    if (session?.status === 'COMPLETED') throw Errors.UNPROCESSABLE('SESSION_CLOSED', 'Cannot edit evaluation after session is completed')
    return prisma.evaluation.update({ where: { id }, data })
  },

  async maybeMarkSubmitted(sessionId: string, interviewerId: string) {
    const count = await prisma.evaluation.count({ where: { sessionId, interviewerId } })
    if (count > 0) {
      await prisma.sessionPanel.updateMany({
        where: { sessionId, interviewerId },
        data:  { hasSubmitted: true },
      })
    }
  },
}
```

---

## `src/services/decision.service.ts`

```ts
import { Verdict, PanelVerdictStrategy } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

const POSITIVE: Verdict[] = ['STRONG_YES', 'YES']
const NEGATIVE: Verdict[] = ['STRONG_NO', 'NO']

export const decisionService = {
  async list(sessionId: string) {
    return prisma.stageDecision.findMany({
      where: { sessionId },
      include: { interviewer: { select: { id: true, name: true, role: true } } },
    })
  },

  async create(sessionId: string, interviewerId: string, data: { verdict: Verdict; overallNotes?: string }) {
    const exists = await prisma.stageDecision.findUnique({
      where: { sessionId_interviewerId: { sessionId, interviewerId } },
    })
    if (exists) throw Errors.CONFLICT('Decision already submitted by this interviewer')

    const decision = await prisma.stageDecision.create({
      data: { sessionId, interviewerId, ...data },
    })
    return { decision, resolvedVerdict: await this.resolve(sessionId) }
  },

  async override(decisionId: string, actorId: string, verdict: Verdict, overrideReason: string) {
    const actor = await prisma.interviewer.findUnique({ where: { id: actorId } })
    if (!actor || !['HIRING_MANAGER', 'BAR_RAISER'].includes(actor.role)) {
      throw Errors.FORBIDDEN('Only HIRING_MANAGER or BAR_RAISER can override decisions')
    }
    return prisma.stageDecision.update({
      where: { id: decisionId },
      data: { verdict, isOverride: true, overrideReason },
    })
  },

  async resolve(sessionId: string): Promise<Verdict | null> {
    const session = await prisma.interviewSession.findUnique({
      where: { id: sessionId },
      include: { stage: true, decisions: { include: { interviewer: true } }, panel: true },
    })
    if (!session || session.decisions.length === 0) return null

    const strategy: PanelVerdictStrategy = session.stage.panelVerdictStrategy
    const decisions = session.decisions

    switch (strategy) {
      case 'MAJORITY': {
        const yes = decisions.filter((d) => POSITIVE.includes(d.verdict)).length
        const no  = decisions.filter((d) => NEGATIVE.includes(d.verdict)).length
        if (yes === no) return null // tie
        return yes > no ? 'YES' : 'NO'
      }
      case 'LEAD_DECIDES': {
        const lead = session.panel.find((p) => p.role === 'LEAD')
        if (!lead) return null
        const leadDecision = decisions.find((d) => d.interviewerId === lead.interviewerId)
        return leadDecision?.verdict ?? null
      }
      case 'UNANIMOUS': {
        if (decisions.every((d) => POSITIVE.includes(d.verdict))) return 'YES'
        if (decisions.every((d) => NEGATIVE.includes(d.verdict))) return 'NO'
        return null
      }
      case 'ANY_YES': {
        return decisions.some((d) => POSITIVE.includes(d.verdict)) ? 'YES' : 'NO'
      }
    }
  },
}
```

---

## `src/routes/sessions.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PanelRole, Verdict } from '@prisma/client'
import { sessionService } from '../services/session.service'
import { evaluationService } from '../services/evaluation.service'
import { decisionService } from '../services/decision.service'

export async function sessionRoutes(app: FastifyInstance) {
  const H  = { preHandler: [app.authenticate] }
  const HM = { preHandler: [app.authenticate, app.requireRoles('HIRING_MANAGER', 'BAR_RAISER')] }

  app.get('/applications/:applicationId/sessions', H, async (req: any) =>
    sessionService.listForApplication(req.params.applicationId))

  app.post('/applications/:applicationId/sessions', H, async (req: any, reply) => {
    const body = z.object({
      scheduledAt: z.string().datetime(),
      meetingUrl:  z.string().url().optional(),
      panel: z.array(z.object({
        interviewerId: z.string().uuid(),
        role:          z.nativeEnum(PanelRole),
      })).min(1),
    }).parse(req.body)
    const session = await sessionService.create(req.params.applicationId, {
      ...body, scheduledAt: new Date(body.scheduledAt),
    })
    return reply.status(201).send(session)
  })

  app.get('/sessions/:sessionId', H, async (req: any) => sessionService.getById(req.params.sessionId))

  app.post('/sessions/:sessionId/start', H, async (req: any) =>
    sessionService.transition(req.params.sessionId, 'IN_PROGRESS'))

  app.post('/sessions/:sessionId/complete', H, async (req: any) => {
    const { recordingUrl } = z.object({ recordingUrl: z.string().url().optional() }).parse(req.body ?? {})
    return sessionService.transition(req.params.sessionId, 'COMPLETED', { recordingUrl })
  })

  app.post('/sessions/:sessionId/reschedule', H, async (req: any) => {
    const { scheduledAt } = z.object({ scheduledAt: z.string().datetime() }).parse(req.body)
    return sessionService.reschedule(req.params.sessionId, new Date(scheduledAt))
  })

  app.get('/sessions/:sessionId/panel', H, async (req: any) => {
    const s = await sessionService.getById(req.params.sessionId)
    return s.panel
  })

  app.post('/sessions/:sessionId/panel', H, async (req: any, reply) => {
    const body = z.object({ interviewerId: z.string().uuid(), role: z.nativeEnum(PanelRole) }).parse(req.body)
    return reply.status(201).send(await sessionService.addPanelMember(req.params.sessionId, body))
  })

  app.delete('/sessions/:sessionId/panel/:interviewerId', H, async (req: any, reply) => {
    await sessionService.removePanelMember(req.params.sessionId, req.params.interviewerId)
    return reply.status(204).send()
  })

  // Evaluations
  app.get('/sessions/:sessionId/evaluations', H, async (req: any) =>
    evaluationService.list(req.params.sessionId))

  app.post('/sessions/:sessionId/evaluations', H, async (req: any, reply) => {
    const body = z.object({
      questionId:      z.string().uuid(),
      score:           z.number().int().min(1).max(5),
      notes:           z.string().optional(),
      signalsObserved: z.array(z.string()).optional(),
    }).parse(req.body)
    return reply.status(201).send(
      await evaluationService.create(req.params.sessionId, req.actor.interviewerId, body)
    )
  })

  app.patch('/sessions/:sessionId/evaluations/:evaluationId', H, async (req: any) => {
    const body = z.object({
      score:           z.number().int().min(1).max(5).optional(),
      notes:           z.string().optional(),
      signalsObserved: z.array(z.string()).optional(),
    }).parse(req.body)
    return evaluationService.update(req.params.evaluationId, req.params.sessionId, body)
  })

  // Decisions
  app.get('/sessions/:sessionId/decisions', H, async (req: any) =>
    decisionService.list(req.params.sessionId))

  app.post('/sessions/:sessionId/decisions', H, async (req: any, reply) => {
    const body = z.object({ verdict: z.nativeEnum(Verdict), overallNotes: z.string().optional() }).parse(req.body)
    return reply.status(201).send(
      await decisionService.create(req.params.sessionId, req.actor.interviewerId, body)
    )
  })

  app.post('/sessions/:sessionId/decisions/:decisionId/override', HM, async (req: any) => {
    const { verdict, override_reason } = z.object({
      verdict:         z.nativeEnum(Verdict),
      override_reason: z.string().min(1),
    }).parse(req.body)
    return decisionService.override(req.params.decisionId, req.actor.interviewerId, verdict, override_reason)
  })
}
```

---

## Register in `src/app.ts`
```ts
import { sessionRoutes } from './routes/sessions'
await app.register(sessionRoutes, { prefix: '/v1' })
```

---

## Acceptance Criteria
- Session creation blocked when panelist has conflicting slot
- Session creation blocked when panelist previously interviewed candidate
- `evaluationService.maybeMarkSubmitted` sets `panel.hasSubmitted = true` after first eval
- `MAJORITY`: 2 YES + 1 NO → YES; 1 YES + 1 NO → null (tie)
- `LEAD_DECIDES`: only LEAD panelist's verdict counts
- `UNANIMOUS`: any NO → null
- `ANY_YES`: one YES is enough
- Override requires HIRING_MANAGER or BAR_RAISER; other roles → 403
- Evaluation edit after session COMPLETED → 422
