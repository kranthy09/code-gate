import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { SkillDomain } from '@prisma/client'
import { skillService } from '../services/skill.service'

export async function skillRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/skills', H, async (req: any) =>
    skillService.list(req.query.domain as SkillDomain | undefined))

  app.post('/skills', H, async (req: any, reply) => {
    const body = z.object({ name: z.string().min(1), domain: z.nativeEnum(SkillDomain) }).parse(req.body)
    return reply.status(201).send(await skillService.create(body))
  })

  app.get('/skills/:skillId', H, async (req: any) => skillService.getById(req.params.skillId))

  app.delete('/skills/:skillId', H, async (req: any, reply) => {
    await skillService.delete(req.params.skillId)
    return reply.status(204).send()
  })
}
