import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { InterviewerRole } from '@prisma/client'
import { interviewerService } from '../services/interviewer.service'

const CreateSchema = z.object({
  name:          z.string().min(1),
  email:         z.string().email(),
  password:      z.string().min(8),
  role:          z.nativeEnum(InterviewerRole),
  expertiseTags: z.array(z.string()).optional(),
})

const UpdateSchema = z.object({
  expertiseTags: z.array(z.string()).optional(),
  role:          z.nativeEnum(InterviewerRole).optional(),
  isActive:      z.boolean().optional(),
})

const SuggestSchema = z.object({
  stageId:      z.string().uuid(),
  scheduledAt:  z.string().datetime(),
  durationMins: z.number().int().positive(),
  candidateId:  z.string().uuid().optional(),
})

export async function interviewerRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/interviewers', H, async (req: any) =>
    interviewerService.list(req.query.expertise))

  app.post('/interviewers', H, async (req: any, reply) => {
    const body = CreateSchema.parse(req.body)
    return reply.status(201).send(await interviewerService.create(body))
  })

  app.get('/interviewers/:interviewerId', H, async (req: any) =>
    interviewerService.getById(req.params.interviewerId))

  app.patch('/interviewers/:interviewerId', H, async (req: any) => {
    const body = UpdateSchema.parse(req.body)
    return interviewerService.update(req.params.interviewerId, body)
  })

  app.get('/interviewers/:interviewerId/availability', H, async (req: any) => {
    const { from, to } = z.object({ from: z.string().datetime(), to: z.string().datetime() }).parse(req.query)
    return interviewerService.getAvailability(req.params.interviewerId, new Date(from), new Date(to))
  })

  app.post('/interviewers/suggest', H, async (req: any) => {
    const body = SuggestSchema.parse(req.body)
    return interviewerService.suggest({ ...body, scheduledAt: new Date(body.scheduledAt) })
  })
}
