import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const candidateService = {
  async create(data: { fullName: string; email: string; resumeUrl?: string; profile?: object }) {
    const exists = await prisma.candidate.findUnique({ where: { email: data.email } })
    if (exists) throw Errors.CONFLICT('Candidate with this email already exists')
    return prisma.candidate.create({ data })
  },

  async getById(id: string) {
    const c = await prisma.candidate.findUnique({ where: { id } })
    if (!c) throw Errors.NOT_FOUND('Candidate not found')
    return c
  },

  async update(id: string, data: { fullName?: string; resumeUrl?: string; profile?: object }) {
    await this.getById(id)
    return prisma.candidate.update({ where: { id }, data })
  },

  async listApplications(candidateId: string) {
    return prisma.application.findMany({
      where: { candidateId },
      include: { role: true },
      orderBy: { appliedAt: 'desc' },
    })
  },

  async search(email?: string) {
    return prisma.candidate.findMany({
      where: email ? { email: { contains: email, mode: 'insensitive' } } : {},
      orderBy: { createdAt: 'desc' },
    })
  },
}
