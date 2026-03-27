import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { candidateService } from '../services/candidate.service'

export async function candidateRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/candidates', H, async (req: any) =>
    candidateService.search(req.query?.email))

  app.post('/candidates', H, async (req: any, reply) => {
    const body = z.object({
      fullName:  z.string().min(1),
      email:     z.string().email(),
      resumeUrl: z.string().url().optional(),
      profile:   z.any().optional(),
    }).parse(req.body)
    return reply.status(201).send(await candidateService.create(body))
  })

  app.get('/candidates/:candidateId', H, async (req: any) =>
    candidateService.getById(req.params.candidateId))

  app.patch('/candidates/:candidateId', H, async (req: any) => {
    const body = z.object({
      fullName:  z.string().min(1).optional(),
      resumeUrl: z.string().url().optional(),
      profile:   z.any().optional(),
    }).parse(req.body)
    return candidateService.update(req.params.candidateId, body)
  })

  app.get('/candidates/:candidateId/applications', H, async (req: any) =>
    candidateService.listApplications(req.params.candidateId))
}
