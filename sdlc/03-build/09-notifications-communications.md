# Build Phase 09 — Notifications & Communications

## Goal
BullMQ queue + worker handling 10 event types. All notifications logged to
`CommunicationLog` with PENDING → SENT/FAILED lifecycle.
Separate communications log endpoint for audit/history.

---

## `src/queues/notification.queue.ts`

```ts
import { Queue } from 'bullmq'
import IORedis from 'ioredis'
import { config } from '../config'

export const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null })

export const notificationQueue = new Queue('codegate:notifications', { connection })
```

---

## `src/services/notification.service.ts`

```ts
import { prisma } from '../repositories/prisma'

type NotificationPayload = {
  to:            string
  subject:       string
  body:          string
  candidateId:   string
  applicationId?: string
}

export const notificationService = {
  async send(payload: NotificationPayload) {
    // Create log with PENDING first
    const log = await prisma.communicationLog.create({
      data: {
        candidateId:   payload.candidateId,
        applicationId: payload.applicationId ?? null,
        type:          'EMAIL',
        subject:       payload.subject,
        body:          payload.body,
        status:        'PENDING',
      },
    })

    try {
      // TODO: replace console.log with SendGrid / SES / Resend
      console.log(`[EMAIL] To: ${payload.to} | Subject: ${payload.subject}`)

      await prisma.communicationLog.update({
        where: { id: log.id },
        data:  { status: 'SENT' },
      })
    } catch (err) {
      await prisma.communicationLog.update({
        where: { id: log.id },
        data:  { status: 'FAILED' },
      })
      throw err  // re-throw so BullMQ can retry
    }
  },
}
```

---

## `src/queues/workers/notification.worker.ts`

```ts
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
    // Retry 3 times with exponential backoff
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
    },
  },
)

notificationWorker.on('failed', (job, err) => {
  console.error(`Notification job ${job?.id} (${job?.name}) failed after retries:`, err.message)
})
```

---

## Boot worker alongside server — `src/server.ts`
```ts
import './queues/workers/notification.worker'
```
Or run as a separate process in production:
```bash
ts-node src/queues/workers/notification.worker.ts
```

---

## `src/services/communication.service.ts`

```ts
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
```

---

## `src/routes/communications.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { CommunicationType } from '@prisma/client'
import { communicationService } from '../services/communication.service'

export async function communicationRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/communications', H, async (req: any) =>
    communicationService.list({
      applicationId: req.query.applicationId,
      candidateId:   req.query.candidateId,
    }))

  app.post('/communications', H, async (req: any, reply) => {
    const body = z.object({
      candidateId:   z.string().uuid(),
      applicationId: z.string().uuid().optional(),
      type:          z.nativeEnum(CommunicationType),
      subject:       z.string().min(1),
      body:          z.string().min(1),
    }).parse(req.body)
    return reply.status(201).send(await communicationService.send(body))
  })
}
```

---

## Register in `src/app.ts`
```ts
import { communicationRoutes } from './routes/communications'
await app.register(communicationRoutes, { prefix: '/v1' })
```

---

## Notification Event Reference

| Job name | Triggered by | Recipients |
|---|---|---|
| `session.scheduled` | `sessionService.create` | Candidate + all panelists |
| `session.reminder_24h` | Auto-scheduled 24h before session | Candidate |
| `application.rejected` | `applicationService.reject` | Candidate |
| `application.offer` | `applicationService.advance` (last stage) | Candidate |
| `takehome.sent` | `takeHomeService.send` | Candidate |
| `takehome.deadline_24h` | Delayed on send | Candidate |
| `takehome.expire` | Delayed on send | Triggers status update only |
| `takehome.expired` | `takeHomeService.expire` | Log only (TODO: hiring manager) |

---

## Acceptance Criteria
- Worker starts and processes queued jobs
- Every `notificationService.send` creates `CommunicationLog` with PENDING, then updates to SENT/FAILED
- `takehome.expire` is idempotent (no-op if status ≠ SENT)
- 24h session reminder does not fire if session is cancelled
- Failed jobs logged to console after 3 retry attempts
- `GET /communications?applicationId=xxx` returns filtered results
