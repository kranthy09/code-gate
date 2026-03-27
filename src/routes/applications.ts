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
