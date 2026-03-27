import { RoleLevel, RoleStatus } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const roleService = {
  async list(status?: RoleStatus) {
    return prisma.role.findMany({
      where: status ? { status } : {},
      include: { skills: { include: { skill: true } }, template: true },
      orderBy: { createdAt: 'desc' },
    })
  },

  async create(data: {
    title: string; department: string; level: RoleLevel
    templateId?: string; skills?: { skillId: string; isMustHave: boolean }[]
  }) {
    return prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: { title: data.title, department: data.department, level: data.level, templateId: data.templateId },
      })
      if (data.skills?.length) {
        await tx.roleSkill.createMany({
          data: data.skills.map((s) => ({ roleId: role.id, skillId: s.skillId, isMustHave: s.isMustHave })),
        })
      }
      return role
    })
  },

  async getById(id: string) {
    const role = await prisma.role.findUnique({
      where: { id },
      include: { skills: { include: { skill: true } }, template: true },
    })
    if (!role) throw Errors.NOT_FOUND('Role not found')
    return role
  },

  async update(id: string, data: Partial<{ title: string; department: string; status: RoleStatus; templateId: string }>) {
    await this.getById(id)
    return prisma.role.update({ where: { id }, data })
  },

  async addSkill(roleId: string, skillId: string, isMustHave = false) {
    const exists = await prisma.roleSkill.findUnique({ where: { roleId_skillId: { roleId, skillId } } })
    if (exists) throw Errors.CONFLICT('Skill already attached to this role')
    return prisma.roleSkill.create({ data: { roleId, skillId, isMustHave } })
  },

  async removeSkill(roleId: string, skillId: string) {
    const exists = await prisma.roleSkill.findUnique({ where: { roleId_skillId: { roleId, skillId } } })
    if (!exists) throw Errors.NOT_FOUND('RoleSkill not found')
    return prisma.roleSkill.delete({ where: { roleId_skillId: { roleId, skillId } } })
  },

  async listSkills(roleId: string) {
    return prisma.roleSkill.findMany({ where: { roleId }, include: { skill: true } })
  },
}
