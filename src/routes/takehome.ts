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
