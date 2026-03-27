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

  async selectForSession(stageId: string, candidateId: string, distribution?: { EASY?: number; MEDIUM?: number; HARD?: number }) {
    const dist = distribution ?? { EASY: 1, MEDIUM: 2, HARD: 1 }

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
      const shuffled = pool.sort(() => Math.random() - 0.5)
      selected.push(...shuffled.slice(0, count))
    }
    return selected
  },
}
