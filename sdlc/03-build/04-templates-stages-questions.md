# Build Phase 04 — Templates, Stages & Questions

## Goal
Interview template management, stage CRUD with atomic reorder, question bank with soft delete and session-selection algorithm.

---

## `src/services/template.service.ts`

```ts
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const templateService = {
  async list() {
    return prisma.interviewTemplate.findMany({
      include: { stages: { orderBy: { orderIndex: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    })
  },

  async create(data: { name: string }) {
    return prisma.interviewTemplate.create({ data })
  },

  async getById(id: string) {
    const t = await prisma.interviewTemplate.findUnique({
      where: { id },
      include: { stages: { orderBy: { orderIndex: 'asc' }, include: { skills: { include: { skill: true } } } } },
    })
    if (!t) throw Errors.NOT_FOUND('Template not found')
    return t
  },

  async update(id: string, data: Partial<{ name: string; isActive: boolean }>) {
    await this.getById(id)
    return prisma.interviewTemplate.update({ where: { id }, data })
  },

  async clone(id: string) {
    const source = await this.getById(id)
    return prisma.$transaction(async (tx) => {
      const newTemplate = await tx.interviewTemplate.create({
        data: { name: `${source.name} (copy)`, clonedFrom: source.id },
      })
      for (const stage of source.stages) {
        const { id: _sid, templateId: _tid, skills, ...stageData } = stage as any
        const newStage = await tx.stage.create({
          data: { ...stageData, templateId: newTemplate.id },
        })
        if (skills?.length) {
          await tx.stageSkill.createMany({
            data: skills.map((ss: any) => ({ stageId: newStage.id, skillId: ss.skillId, weight: ss.weight })),
          })
        }
      }
      return newTemplate
    })
  },
}
```

---

## `src/services/stage.service.ts`

```ts
import { PanelVerdictStrategy, StageType, StageTool } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const stageService = {
  async list(templateId: string) {
    return prisma.stage.findMany({
      where: { templateId },
      include: { skills: { include: { skill: true } } },
      orderBy: { orderIndex: 'asc' },
    })
  },

  async create(templateId: string, data: {
    name: string; type: StageType; durationMins: number
    focusArea?: string; passScoreThreshold?: number; minEvaluators?: number
    panelVerdictStrategy?: PanelVerdictStrategy; stageTool?: StageTool
    skills?: { skillId: string; weight?: number }[]
  }) {
    await prisma.interviewTemplate.findUnique({ where: { id: templateId } })
      .then(t => { if (!t) throw Errors.NOT_FOUND('Template not found') })

    const lastStage = await prisma.stage.findFirst({
      where: { templateId }, orderBy: { orderIndex: 'desc' },
    })
    const orderIndex = (lastStage?.orderIndex ?? -1) + 1

    return prisma.$transaction(async (tx) => {
      const stage = await tx.stage.create({
        data: {
          templateId, orderIndex,
          name: data.name, type: data.type, durationMins: data.durationMins,
          focusArea: data.focusArea,
          passScoreThreshold: data.passScoreThreshold ?? 3.5,
          minEvaluators: data.minEvaluators ?? 1,
          panelVerdictStrategy: data.panelVerdictStrategy ?? 'MAJORITY',
          stageTool: data.stageTool ?? 'NONE',
        },
      })
      if (data.skills?.length) {
        await tx.stageSkill.createMany({
          data: data.skills.map((s) => ({ stageId: stage.id, skillId: s.skillId, weight: s.weight ?? 1 })),
        })
      }
      return stage
    })
  },

  async update(id: string, templateId: string, data: Partial<{
    name: string; durationMins: number; focusArea: string
    passScoreThreshold: number; minEvaluators: number
    panelVerdictStrategy: PanelVerdictStrategy; stageTool: StageTool
  }>) {
    const stage = await prisma.stage.findFirst({ where: { id, templateId } })
    if (!stage) throw Errors.NOT_FOUND('Stage not found')
    return prisma.stage.update({ where: { id }, data })
  },

  async delete(id: string, templateId: string) {
    const stage = await prisma.stage.findFirst({ where: { id, templateId } })
    if (!stage) throw Errors.NOT_FOUND('Stage not found')
    return prisma.stage.delete({ where: { id } })
  },

  // Atomic reorder: accepts full ordered array of stageIds
  async reorder(templateId: string, stageIds: string[]) {
    const stages = await prisma.stage.findMany({ where: { templateId } })
    const stageSet = new Set(stages.map((s) => s.id))
    if (stageIds.length !== stages.length || !stageIds.every((id) => stageSet.has(id))) {
      throw Errors.UNPROCESSABLE('INVALID_REORDER', 'stageIds must contain all and only stages for this template')
    }
    return prisma.$transaction(
      stageIds.map((stageId, index) =>
        prisma.stage.update({ where: { id: stageId }, data: { orderIndex: index } })
      )
    )
  },
}
```

---

## `src/services/question.service.ts`

```ts
import { Difficulty } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const questionService = {
  async list(stageId: string, includeInactive = false) {
    return prisma.questionBank.findMany({
      where: { stageId, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: { difficulty: 'asc' },
    })
  },

  async create(stageId: string, data: {
    question: string; difficulty: Difficulty; category: string; expectedSignals: string[]
  }) {
    const stage = await prisma.stage.findUnique({ where: { id: stageId } })
    if (!stage) throw Errors.NOT_FOUND('Stage not found')
    return prisma.questionBank.create({ data: { stageId, ...data } })
  },

  async softDelete(id: string, stageId: string) {
    const q = await prisma.questionBank.findFirst({ where: { id, stageId } })
    if (!q) throw Errors.NOT_FOUND('Question not found')
    return prisma.questionBank.update({ where: { id }, data: { isActive: false } })
  },

  // Session selection: distribute across difficulties, skip questions already seen by this candidate
  async selectForSession(stageId: string, candidateId: string, distribution?: { EASY?: number; MEDIUM?: number; HARD?: number }) {
    const dist = distribution ?? { EASY: 1, MEDIUM: 2, HARD: 1 }

    // Questions already used for this candidate in this stage
    const used = await prisma.evaluation.findMany({
      where: { session: { application: { candidateId }, stageId } },
      select: { questionId: true },
    })
    const usedIds = new Set(used.map((e) => e.questionId))

    const selected = []
    for (const [diff, count] of Object.entries(dist) as [Difficulty, number][]) {
      if (!count) continue
      const pool = await prisma.questionBank.findMany({
        where: { stageId, difficulty: diff, isActive: true, id: { notIn: [...usedIds] } },
      })
      // Shuffle and pick
      const shuffled = pool.sort(() => Math.random() - 0.5)
      selected.push(...shuffled.slice(0, count))
    }
    return selected
  },
}
```

---

## Routes — `src/routes/templates.ts`

```ts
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
    questionService.list(req.params.stageId))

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
```

---

## Register in `src/app.ts`
```ts
import { templateRoutes } from './routes/templates'
await app.register(templateRoutes, { prefix: '/v1' })
```

---

## Acceptance Criteria
- Clone creates independent copy; modifying original doesn't affect clone
- Reorder with wrong/missing stageIds → 422
- Soft-deleted questions still returned when `includeInactive=true`
- Stage `orderIndex` is auto-assigned as `max(existing) + 1`
