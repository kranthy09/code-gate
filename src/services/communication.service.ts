import { CommunicationType } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { notificationService } from './notification.service'

export const communicationService = {
  async list(filter: { applicationId?: string; candidateId?: string }) {
    return prisma.communicationLog.findMany({
      where: {
        ...(filter.candidateId   ? { candidateId:   filter.candidateId }   : {}),
        ...(filter.applicationId ? { applicationId: filter.applicationId } : {}),
      },
      orderBy: { sentAt: 'desc' },
    })
  },

  async send(data: {
    candidateId:    string
    applicationId?: string
    type:           CommunicationType
    subject:        string
    body:           string
  }) {
    const candidate = await prisma.candidate.findUnique({ where: { id: data.candidateId } })
    if (!candidate) throw new Error('Candidate not found')
    return notificationService.send({ to: candidate.email, ...data })
  },
}
