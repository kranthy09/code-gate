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
