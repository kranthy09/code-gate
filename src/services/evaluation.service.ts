import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const evaluationService = {
  async list(sessionId: string) {
    return prisma.evaluation.findMany({
      where: { sessionId },
      include: { question: true, interviewer: { select: { id: true, name: true } } },
    })
  },

  async create(sessionId: string, interviewerId: string, data: {
    questionId: string; score: number; notes?: string; signalsObserved?: string[]
  }) {
    const session = await prisma.interviewSession.findUnique({ where: { id: sessionId } })
    if (!session) throw Errors.NOT_FOUND('Session not found')
    if (session.status === 'COMPLETED') throw Errors.UNPROCESSABLE('SESSION_CLOSED', 'Session already completed')

    const exists = await prisma.evaluation.findUnique({
      where: { sessionId_questionId_interviewerId: { sessionId, questionId: data.questionId, interviewerId } },
    })
    if (exists) throw Errors.CONFLICT('Evaluation already submitted for this question by this interviewer')

    const eval_ = await prisma.evaluation.create({
      data: { sessionId, interviewerId, ...data, signalsObserved: data.signalsObserved ?? [] },
    })
    await this.maybeMarkSubmitted(sessionId, interviewerId)
    return eval_
  },

  async update(id: string, sessionId: string, data: Partial<{ score: number; notes: string; signalsObserved: string[] }>) {
    const session = await prisma.interviewSession.findUnique({ where: { id: sessionId } })
    if (session?.status === 'COMPLETED') throw Errors.UNPROCESSABLE('SESSION_CLOSED', 'Cannot edit evaluation after session is completed')
    return prisma.evaluation.update({ where: { id }, data })
  },

  async maybeMarkSubmitted(sessionId: string, interviewerId: string) {
    const count = await prisma.evaluation.count({ where: { sessionId, interviewerId } })
    if (count > 0) {
      await prisma.sessionPanel.updateMany({
        where: { sessionId, interviewerId },
        data:  { hasSubmitted: true },
      })
    }
  },
}
