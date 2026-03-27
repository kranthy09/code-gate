import { Worker, Job } from 'bullmq'
import { connection } from '../notification.queue'
import { prisma } from '../../repositories/prisma'
import { notificationService } from '../../services/notification.service'

type JobName =
  | 'session.scheduled'
  | 'session.reminder_24h'
  | 'application.rejected'
  | 'application.offer'
  | 'takehome.sent'
  | 'takehome.deadline_24h'
  | 'takehome.expire'
  | 'takehome.expired'

async function processJob(job: Job) {
  const name = job.name as JobName
  const data = job.data

  switch (name) {

    case 'session.scheduled': {
      const session = await prisma.interviewSession.findUnique({
        where:   { id: data.sessionId },
        include: { application: { include: { candidate: true } }, stage: true },
      })
      if (!session) return

      const candidate = session.application.candidate
      const dateStr   = session.scheduledAt.toLocaleString()

      await notificationService.send({
        to:            candidate.email,
        subject:       `Interview scheduled: ${session.stage.name}`,
        body:          `Hi ${candidate.fullName}, your ${session.stage.name} interview is on ${dateStr}. Link: ${session.meetingUrl ?? 'TBD'}`,
        candidateId:   candidate.id,
        applicationId: session.applicationId,
      })

      const panel = await prisma.sessionPanel.findMany({
        where: { sessionId: session.id }, include: { interviewer: true },
      })
      for (const member of panel) {
        await notificationService.send({
          to:            member.interviewer.email,
          subject:       `Interview assigned: ${session.stage.name} with ${candidate.fullName}`,
          body:          `You have been assigned to conduct the ${session.stage.name} stage for ${candidate.fullName} on ${dateStr}.`,
          candidateId:   candidate.id,
          applicationId: session.applicationId,
        })
      }

      // Schedule 24h reminder
      const reminderDelay = session.scheduledAt.getTime() - 24 * 60 * 60 * 1000 - Date.now()
      if (reminderDelay > 0) {
        const { notificationQueue } = await import('../notification.queue')
        await notificationQueue.add('session.reminder_24h', { sessionId: session.id }, { delay: reminderDelay })
      }
      break
    }

    case 'session.reminder_24h': {
      const session = await prisma.interviewSession.findUnique({
        where:   { id: data.sessionId },
        include: { application: { include: { candidate: true } }, stage: true },
      })
      if (!session || session.status !== 'SCHEDULED') return

      const candidate = session.application.candidate
      await notificationService.send({
        to:            candidate.email,
        subject:       `Reminder: Interview tomorrow — ${session.stage.name}`,
        body:          `Reminder: your ${session.stage.name} interview is scheduled for ${session.scheduledAt.toLocaleString()}.`,
        candidateId:   candidate.id,
        applicationId: session.applicationId,
      })
      break
    }

    case 'application.rejected': {
      const app = await prisma.application.findUnique({
        where:   { id: data.applicationId },
        include: { candidate: true, role: true },
      })
      if (!app) return
      await notificationService.send({
        to:            app.candidate.email,
        subject:       `Your application for ${app.role.title}`,
        body:          `Thank you for your interest in the ${app.role.title} position. After careful consideration, we will not be moving forward at this time.`,
        candidateId:   app.candidate.id,
        applicationId: app.id,
      })
      break
    }

    case 'application.offer': {
      const app = await prisma.application.findUnique({
        where:   { id: data.applicationId },
        include: { candidate: true, role: true },
      })
      if (!app) return
      await notificationService.send({
        to:            app.candidate.email,
        subject:       `Offer extended — ${app.role.title}`,
        body:          `Congratulations! We are pleased to extend you an offer for the ${app.role.title} position. Our team will be in touch shortly.`,
        candidateId:   app.candidate.id,
        applicationId: app.id,
      })
      break
    }

    case 'takehome.sent': {
      const assignment = await prisma.takeHomeAssignment.findUnique({
        where:   { id: data.assignmentId },
        include: { application: { include: { candidate: true } }, stage: true },
      })
      if (!assignment) return
      await notificationService.send({
        to:            assignment.application.candidate.email,
        subject:       `Take-home assignment: ${assignment.stage.name}`,
        body:          `Please complete your take-home. Instructions: ${assignment.instructionsUrl}. Deadline: ${assignment.deadline.toLocaleString()}.`,
        candidateId:   assignment.application.candidateId,
        applicationId: assignment.applicationId,
      })
      break
    }

    case 'takehome.deadline_24h': {
      const assignment = await prisma.takeHomeAssignment.findUnique({
        where:   { id: data.assignmentId },
        include: { application: { include: { candidate: true } } },
      })
      if (!assignment || assignment.status !== 'SENT') return
      await notificationService.send({
        to:            assignment.application.candidate.email,
        subject:       'Take-home assignment due tomorrow',
        body:          `Your take-home is due ${assignment.deadline.toLocaleString()}.`,
        candidateId:   assignment.application.candidateId,
        applicationId: assignment.applicationId,
      })
      break
    }

    case 'takehome.expire': {
      const { takeHomeService } = await import('../../services/takehome.service')
      await takeHomeService.expire(data.assignmentId)
      break
    }

    case 'takehome.expired': {
      // Notify hiring team that a take-home expired (log only for MVP)
      console.log(`[TAKEHOME_EXPIRED] assignmentId=${data.assignmentId} applicationId=${data.applicationId}`)
      // TODO: send email to hiring manager
      break
    }

    default:
      console.warn(`Unknown notification job: ${name}`)
  }
}

export const notificationWorker = new Worker(
  'codegate:notifications',
  processJob,
  {
    connection,
    concurrency: 5,
  },
)

notificationWorker.on('failed', (job, err) => {
  console.error(`Notification job ${job?.id} (${job?.name}) failed after retries:`, err.message)
})
