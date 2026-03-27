import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { notificationQueue } from '../queues/notification.queue'

export const takeHomeService = {
  async get(applicationId: string) {
    return prisma.takeHomeAssignment.findFirst({ where: { applicationId } })
  },

  async send(applicationId: string, data: { instructionsUrl: string; deadline: Date }) {
    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: true, snapshotStages: { orderBy: { orderIndex: 'asc' } } },
    })
    if (!app) throw Errors.NOT_FOUND('Application not found')

    const snapshotStage = app.snapshotStages[app.currentStageIndex]
    if (!snapshotStage) throw Errors.UNPROCESSABLE('NO_STAGE', 'No stage at current index')

    const existing = await prisma.takeHomeAssignment.findFirst({
      where: { applicationId, stageId: snapshotStage.stageId },
    })
    if (existing) throw Errors.CONFLICT('Take-home already sent for this stage')

    const assignment = await prisma.takeHomeAssignment.create({
      data: {
        applicationId,
        stageId:         snapshotStage.stageId,
        instructionsUrl: data.instructionsUrl,
        deadline:        data.deadline,
        status:          'SENT',
      },
    })

    // Enqueue 3 jobs (best-effort — Redis outage won't roll back DB record)
    const reminderDelay = data.deadline.getTime() - 24 * 60 * 60 * 1000 - Date.now()
    await notificationQueue.add('takehome.sent', { assignmentId: assignment.id, candidateId: app.candidateId })
    await notificationQueue.add(
      'takehome.deadline_24h',
      { assignmentId: assignment.id, candidateId: app.candidateId },
      { delay: Math.max(0, reminderDelay) },
    )
    await notificationQueue.add(
      'takehome.expire',
      { assignmentId: assignment.id },
      { delay: Math.max(0, data.deadline.getTime() - Date.now()) },
    )

    return assignment
  },

  async submit(applicationId: string, submittedUrl: string) {
    const assignment = await prisma.takeHomeAssignment.findFirst({ where: { applicationId } })
    if (!assignment) throw Errors.NOT_FOUND('No take-home found for this application')
    if (assignment.status === 'EXPIRED') throw Errors.UNPROCESSABLE('EXPIRED', 'Take-home deadline has passed')
    if (['SUBMITTED', 'REVIEWED'].includes(assignment.status)) {
      throw Errors.CONFLICT('Take-home already submitted')
    }
    return prisma.takeHomeAssignment.update({
      where: { id: assignment.id },
      data: { submittedUrl, status: 'SUBMITTED', submittedAt: new Date() },
    })
  },

  async review(applicationId: string) {
    const assignment = await prisma.takeHomeAssignment.findFirst({ where: { applicationId } })
    if (!assignment) throw Errors.NOT_FOUND('No take-home found')
    if (assignment.status !== 'SUBMITTED') {
      throw Errors.UNPROCESSABLE('NOT_SUBMITTED', 'Take-home has not been submitted yet')
    }
    return prisma.takeHomeAssignment.update({ where: { id: assignment.id }, data: { status: 'REVIEWED' } })
  },

  // Called by BullMQ worker — idempotent
  async expire(assignmentId: string) {
    const a = await prisma.takeHomeAssignment.findUnique({ where: { id: assignmentId } })
    if (!a || a.status !== 'SENT') return  // already submitted or reviewed; skip
    await prisma.takeHomeAssignment.update({ where: { id: assignmentId }, data: { status: 'EXPIRED' } })
    await notificationQueue.add('takehome.expired', { assignmentId, applicationId: a.applicationId })
  },
}
