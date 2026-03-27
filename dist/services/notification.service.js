"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationService = void 0;
const prisma_1 = require("../repositories/prisma");
exports.notificationService = {
    async send(payload) {
        // Create log with PENDING first
        const log = await prisma_1.prisma.communicationLog.create({
            data: {
                candidateId: payload.candidateId,
                applicationId: payload.applicationId ?? null,
                type: 'EMAIL',
                subject: payload.subject,
                body: payload.body,
                status: 'PENDING',
            },
        });
        try {
            // TODO: replace console.log with SendGrid / SES / Resend
            console.log(`[EMAIL] To: ${payload.to} | Subject: ${payload.subject}`);
            await prisma_1.prisma.communicationLog.update({
                where: { id: log.id },
                data: { status: 'SENT' },
            });
        }
        catch (err) {
            await prisma_1.prisma.communicationLog.update({
                where: { id: log.id },
                data: { status: 'FAILED' },
            });
            throw err; // re-throw so BullMQ can retry
        }
    },
};
//# sourceMappingURL=notification.service.js.map