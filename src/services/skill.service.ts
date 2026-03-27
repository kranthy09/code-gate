import { SkillDomain } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const skillService = {
  async list(domain?: SkillDomain) {
    return prisma.skill.findMany({
      where: domain ? { domain } : {},
      orderBy: { name: 'asc' },
    })
  },

  async create(data: { name: string; domain: SkillDomain }) {
    const exists = await prisma.skill.findUnique({ where: { name: data.name } })
    if (exists) throw Errors.CONFLICT(`Skill '${data.name}' already exists`)
    return prisma.skill.create({ data })
  },

  async getById(id: string) {
    const skill = await prisma.skill.findUnique({ where: { id } })
    if (!skill) throw Errors.NOT_FOUND('Skill not found')
    return skill
  },

  async delete(id: string) {
    await this.getById(id)
    const usedInStage = await prisma.stageSkill.findFirst({ where: { skillId: id } })
    const usedInRole  = await prisma.roleSkill.findFirst({ where: { skillId: id } })
    if (usedInStage || usedInRole) {
      throw Errors.CONFLICT('Skill is in use by stages or roles. Remove references first.')
    }
    return prisma.skill.delete({ where: { id } })
  },
}
