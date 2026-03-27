import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { StageType, StageTool, PanelVerdictStrategy } from '@prisma/client'
import { templateService } from '../services/template.service'
import { stageService } from '../services/stage.service'
import { questionService } from '../services/question.service'

const StageCreateSchema = z.object({
  name:                 z.string().min(1),
  type:                 z.nativeEnum(StageType),
  durationMins:         z.number().int().positive(),
  focusArea:            z.string().optional(),
  passScoreThreshold:   z.number().min(1).max(5).optional(),
  minEvaluators:        z.number().int().min(1).optional(),
  panelVerdictStrategy: z.nativeEnum(PanelVerdictStrategy).optional(),
  stageTool:            z.nativeEnum(StageTool).optional(),
  skills: z.array(z.object({ skillId: z.string().uuid(), weight: z.number().int().min(1).optional() })).optional(),
})

export async function templateRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  // Templates
  app.get('/templates', H, async () => templateService.list())

  app.post('/templates', H, async (req: any, reply) => {
    const body = z.object({ name: z.string().min(1) }).parse(req.body)
    return reply.status(201).send(await templateService.create(body))
  })

  app.get('/templates/:templateId', H, async (req: any) =>
    templateService.getById(req.params.templateId))

  app.patch('/templates/:templateId', H, async (req: any) => {
    const body = z.object({ name: z.string().optional(), isActive: z.boolean().optional() }).parse(req.body)
    return templateService.update(req.params.templateId, body)
  })

  app.post('/templates/:templateId/clone', H, async (req: any, reply) => {
    return reply.status(201).send(await templateService.clone(req.params.templateId))
  })

  // Stages
  app.get('/templates/:templateId/stages', H, async (req: any) =>
    stageService.list(req.params.templateId))

  app.post('/templates/:templateId/stages', H, async (req: any, reply) => {
    const body = StageCreateSchema.parse(req.body)
    return reply.status(201).send(await stageService.create(req.params.templateId, body))
  })

  app.patch('/templates/:templateId/stages/:stageId', H, async (req: any) => {
    const body = z.object({
      name:                 z.string().optional(),
      durationMins:         z.number().int().positive().optional(),
      focusArea:            z.string().optional(),
      passScoreThreshold:   z.number().min(1).max(5).optional(),
      minEvaluators:        z.number().int().min(1).optional(),
      panelVerdictStrategy: z.nativeEnum(PanelVerdictStrategy).optional(),
      stageTool:            z.nativeEnum(StageTool).optional(),
    }).parse(req.body)
    return stageService.update(req.params.stageId, req.params.templateId, body)
  })

  app.delete('/templates/:templateId/stages/:stageId', H, async (req: any, reply) => {
    await stageService.delete(req.params.stageId, req.params.templateId)
    return reply.status(204).send()
  })

  app.post('/templates/:templateId/stages/reorder', H, async (req: any) => {
    const { stageIds } = z.object({ stageIds: z.array(z.string().uuid()) }).parse(req.body)
    return stageService.reorder(req.params.templateId, stageIds)
  })

  // Questions
  app.get('/stages/:stageId/questions', H, async (req: any) =>
    questionService.list(req.params.stageId, req.query.includeInactive === 'true'))

  app.post('/stages/:stageId/questions', H, async (req: any, reply) => {
    const body = z.object({
      question:        z.string().min(1),
      difficulty:      z.enum(['EASY', 'MEDIUM', 'HARD']),
      category:        z.string().min(1),
      expectedSignals: z.array(z.string()),
    }).parse(req.body)
    return reply.status(201).send(await questionService.create(req.params.stageId, body))
  })

  app.delete('/stages/:stageId/questions/:questionId', H, async (req: any, reply) => {
    await questionService.softDelete(req.params.questionId, req.params.stageId)
    return reply.status(204).send()
  })
}
