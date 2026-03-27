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
