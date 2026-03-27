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
