import { PanelRole, SessionStatus } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { questionService } from './question.service'
import { interviewerService } from './interviewer.service'
import { notificationQueue } from '../queues/notification.queue'

export const sessionService = {
  async listForApplication(applicationId: string) {
    return prisma.interviewSession.findMany({
      where: { applicationId },
      include: { stage: true, panel: { include: { interviewer: { select: { id: true, name: true, role: true } } } } },
      orderBy: { scheduledAt: 'asc' },
    })
  },

  async getById(id: string) {
    const session = await prisma.interviewSession.findUnique({
      where: { id },
      include: {
        stage:      { include: { skills: { include: { skill: true } } } },
        panel:      { include: { interviewer: { select: { id: true, name: true, role: true } } } },
        evaluations: true,
        decisions:   true,
      },
    })
    if (!session) throw Errors.NOT_FOUND('Session not found')
    return session
  },

  async create(applicationId: string, data: {
    scheduledAt: Date
    meetingUrl?: string
    panel: { interviewerId: string; role: PanelRole }[]
  }) {
    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { snapshotStages: { orderBy: { orderIndex: 'asc' } }, candidate: true },
    })
    if (!app) throw Errors.NOT_FOUND('Application not found')

    // Positional lookup
    const snapshotStage = app.snapshotStages[app.currentStageIndex]
    if (!snapshotStage) throw Errors.UNPROCESSABLE('NO_STAGE', 'No stage at current index')

    const stage = await prisma.stage.findUnique({ where: { id: snapshotStage.stageId } })
    if (!stage) throw Errors.NOT_FOUND('Stage not found')

    // Guard: no active session for this stage already
    const existing = await prisma.interviewSession.findFirst({
      where: { applicationId, stageId: stage.id, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
    })
    if (existing) throw Errors.CONFLICT('A session is already scheduled or in progress for this stage')

    // Guard: validate all panelists available + no prior candidate contact
    for (const member of data.panel) {
      const available = await interviewerService.isAvailableAt(member.interviewerId, data.scheduledAt, stage.durationMins)
      if (!available) {
        throw Errors.CONFLICT(`Interviewer ${member.interviewerId} is not available at the requested time`)
      }
      const priorContact = await prisma.sessionPanel.findFirst({
        where: {
          interviewerId: member.interviewerId,
          session: { application: { candidateId: app.candidateId } },
        },
      })
      if (priorContact) {
        throw Errors.CONFLICT(`Interviewer ${member.interviewerId} has previously interviewed this candidate`)
      }
    }

    const questions = await questionService.selectForSession(
      stage.id, app.candidateId,
      (stage.scoringRubric as any)?.questionDistribution,
    )

    return prisma.$transaction(async (tx) => {
      const session = await tx.interviewSession.create({
        data: { applicationId, stageId: stage.id, status: 'SCHEDULED', scheduledAt: data.scheduledAt, meetingUrl: data.meetingUrl },
      })
      await tx.sessionPanel.createMany({
        data: data.panel.map((p) => ({ sessionId: session.id, interviewerId: p.interviewerId, role: p.role })),
      })
      await notificationQueue.add('session.scheduled', {
        sessionId:   session.id,
        candidateId: app.candidateId,
        panelIds:    data.panel.map((p) => p.interviewerId),
        scheduledAt: data.scheduledAt,
        stageName:   stage.name,
      })
      return { ...session, assignedQuestions: questions }
    })
  },

  async transition(id: string, status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW', extra?: { recordingUrl?: string }) {
    const session = await this.getById(id)
    const allowed: Record<string, SessionStatus[]> = {
      SCHEDULED:   ['IN_PROGRESS', 'CANCELLED'],
      IN_PROGRESS: ['COMPLETED', 'NO_SHOW'],
    }
    if (!allowed[session.status]?.includes(status)) {
      throw Errors.UNPROCESSABLE('INVALID_TRANSITION', `Cannot move session from ${session.status} to ${status}`)
    }
    return prisma.interviewSession.update({
      where: { id },
      data: {
        status,
        ...(status === 'IN_PROGRESS' ? { startedAt: new Date() }                       : {}),
        ...(status === 'COMPLETED'   ? { completedAt: new Date(), ...extra }            : {}),
      },
    })
  },

  async reschedule(id: string, scheduledAt: Date) {
    const session = await this.getById(id)
    if (session.status !== 'SCHEDULED') {
      throw Errors.UNPROCESSABLE('INVALID_STATE', 'Only SCHEDULED sessions can be rescheduled')
    }
    return prisma.interviewSession.update({ where: { id }, data: { scheduledAt } })
  },

  async addPanelMember(sessionId: string, data: { interviewerId: string; role: PanelRole }) {
    const session = await this.getById(sessionId)
    if (session.status !== 'SCHEDULED') throw Errors.UNPROCESSABLE('INVALID_STATE', 'Session already started')
    return prisma.sessionPanel.create({ data: { sessionId, ...data } })
  },

  async removePanelMember(sessionId: string, interviewerId: string) {
    const member = await prisma.sessionPanel.findUnique({
      where: { sessionId_interviewerId: { sessionId, interviewerId } },
    })
    if (!member) throw Errors.NOT_FOUND('Panel member not found')
    await prisma.sessionPanel.delete({ where: { sessionId_interviewerId: { sessionId, interviewerId } } })
  },
}
