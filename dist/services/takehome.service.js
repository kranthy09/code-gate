"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.takeHomeService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
const notification_queue_1 = require("../queues/notification.queue");
exports.takeHomeService = {
    async get(applicationId) {
        return prisma_1.prisma.takeHomeAssignment.findFirst({ where: { applicationId } });
    },
    async send(applicationId, data) {
        const app = await prisma_1.prisma.application.findUnique({
            where: { id: applicationId },
            include: { candidate: true, snapshotStages: { orderBy: { orderIndex: 'asc' } } },
        });
        if (!app)
            throw app_error_1.Errors.NOT_FOUND('Application not found');
        const snapshotStage = app.snapshotStages[app.currentStageIndex];
        if (!snapshotStage)
            throw app_error_1.Errors.UNPROCESSABLE('NO_STAGE', 'No stage at current index');
        const existing = await prisma_1.prisma.takeHomeAssignment.findFirst({
            where: { applicationId, stageId: snapshotStage.stageId },
        });
        if (existing)
            throw app_error_1.Errors.CONFLICT('Take-home already sent for this stage');
        const assignment = await prisma_1.prisma.takeHomeAssignment.create({
            data: {
                applicationId,
                stageId: snapshotStage.stageId,
                instructionsUrl: data.instructionsUrl,
                deadline: data.deadline,
                status: 'SENT',
            },
        });
        // Enqueue 3 jobs (best-effort — Redis outage won't roll back DB record)
        const reminderDelay = data.deadline.getTime() - 24 * 60 * 60 * 1000 - Date.now();
        await notification_queue_1.notificationQueue.add('takehome.sent', { assignmentId: assignment.id, candidateId: app.candidateId });
        await notification_queue_1.notificationQueue.add('takehome.deadline_24h', { assignmentId: assignment.id, candidateId: app.candidateId }, { delay: Math.max(0, reminderDelay) });
        await notification_queue_1.notificationQueue.add('takehome.expire', { assignmentId: assignment.id }, { delay: Math.max(0, data.deadline.getTime() - Date.now()) });
        return assignment;
    },
    async submit(applicationId, submittedUrl) {
        const assignment = await prisma_1.prisma.takeHomeAssignment.findFirst({ where: { applicationId } });
        if (!assignment)
            throw app_error_1.Errors.NOT_FOUND('No take-home found for this application');
        if (assignment.status === 'EXPIRED')
            throw app_error_1.Errors.UNPROCESSABLE('EXPIRED', 'Take-home deadline has passed');
        if (['SUBMITTED', 'REVIEWED'].includes(assignment.status)) {
            throw app_error_1.Errors.CONFLICT('Take-home already submitted');
        }
        return prisma_1.prisma.takeHomeAssignment.update({
            where: { id: assignment.id },
            data: { submittedUrl, status: 'SUBMITTED', submittedAt: new Date() },
        });
    },
    async review(applicationId) {
        const assignment = await prisma_1.prisma.takeHomeAssignment.findFirst({ where: { applicationId } });
        if (!assignment)
            throw app_error_1.Errors.NOT_FOUND('No take-home found');
        if (assignment.status !== 'SUBMITTED') {
            throw app_error_1.Errors.UNPROCESSABLE('NOT_SUBMITTED', 'Take-home has not been submitted yet');
        }
        return prisma_1.prisma.takeHomeAssignment.update({ where: { id: assignment.id }, data: { status: 'REVIEWED' } });
    },
    // Called by BullMQ worker — idempotent
    async expire(assignmentId) {
        const a = await prisma_1.prisma.takeHomeAssignment.findUnique({ where: { id: assignmentId } });
        if (!a || a.status !== 'SENT')
            return; // already submitted or reviewed; skip
        await prisma_1.prisma.takeHomeAssignment.update({ where: { id: assignmentId }, data: { status: 'EXPIRED' } });
        await notification_queue_1.notificationQueue.add('takehome.expired', { assignmentId, applicationId: a.applicationId });
    },
};
//# sourceMappingURL=takehome.service.js.map