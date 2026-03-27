import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { CommunicationType } from '@prisma/client'
import { communicationService } from '../services/communication.service'

export async function communicationRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/communications', H, async (req: any) =>
    communicationService.list({
      applicationId: req.query.applicationId,
      candidateId:   req.query.candidateId,
    }))

  app.post('/communications', H, async (req: any, reply) => {
    const body = z.object({
      candidateId:   z.string().uuid(),
      applicationId: z.string().uuid().optional(),
      type:          z.nativeEnum(CommunicationType),
      subject:       z.string().min(1),
      body:          z.string().min(1),
    }).parse(req.body)
    return reply.status(201).send(await communicationService.send(body))
  })
}
