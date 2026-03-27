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
