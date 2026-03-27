"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationWorker = void 0;
const bullmq_1 = require("bullmq");
const notification_queue_1 = require("../notification.queue");
const prisma_1 = require("../../repositories/prisma");
const notification_service_1 = require("../../services/notification.service");
async function processJob(job) {
    const name = job.name;
    const data = job.data;
    switch (name) {
        case 'session.scheduled': {
            const session = await prisma_1.prisma.interviewSession.findUnique({
                where: { id: data.sessionId },
                include: { application: { include: { candidate: true } }, stage: true },
            });
            if (!session)
                return;
            const candidate = session.application.candidate;
            const dateStr = session.scheduledAt.toLocaleString();
            await notification_service_1.notificationService.send({
                to: candidate.email,
                subject: `Interview scheduled: ${session.stage.name}`,
                body: `Hi ${candidate.fullName}, your ${session.stage.name} interview is on ${dateStr}. Link: ${session.meetingUrl ?? 'TBD'}`,
                candidateId: candidate.id,
                applicationId: session.applicationId,
            });
            const panel = await prisma_1.prisma.sessionPanel.findMany({
                where: { sessionId: session.id }, include: { interviewer: true },
            });
            for (const member of panel) {
                await notification_service_1.notificationService.send({
                    to: member.interviewer.email,
                    subject: `Interview assigned: ${session.stage.name} with ${candidate.fullName}`,
                    body: `You have been assigned to conduct the ${session.stage.name} stage for ${candidate.fullName} on ${dateStr}.`,
                    candidateId: candidate.id,
                    applicationId: session.applicationId,
                });
            }
            // Schedule 24h reminder
            const reminderDelay = session.scheduledAt.getTime() - 24 * 60 * 60 * 1000 - Date.now();
            if (reminderDelay > 0) {
                const { notificationQueue } = await Promise.resolve().then(() => __importStar(require('../notification.queue')));
                await notificationQueue.add('session.reminder_24h', { sessionId: session.id }, { delay: reminderDelay });
            }
            break;
        }
        case 'session.reminder_24h': {
            const session = await prisma_1.prisma.interviewSession.findUnique({
                where: { id: data.sessionId },
                include: { application: { include: { candidate: true } }, stage: true },
            });
            if (!session || session.status !== 'SCHEDULED')
                return;
            const candidate = session.application.candidate;
            await notification_service_1.notificationService.send({
                to: candidate.email,
                subject: `Reminder: Interview tomorrow — ${session.stage.name}`,
                body: `Reminder: your ${session.stage.name} interview is scheduled for ${session.scheduledAt.toLocaleString()}.`,
                candidateId: candidate.id,
                applicationId: session.applicationId,
            });
            break;
        }
        case 'application.rejected': {
            const app = await prisma_1.prisma.application.findUnique({
                where: { id: data.applicationId },
                include: { candidate: true, role: true },
            });
            if (!app)
                return;
            await notification_service_1.notificationService.send({
                to: app.candidate.email,
                subject: `Your application for ${app.role.title}`,
                body: `Thank you for your interest in the ${app.role.title} position. After careful consideration, we will not be moving forward at this time.`,
                candidateId: app.candidate.id,
                applicationId: app.id,
            });
            break;
        }
        case 'application.offer': {
            const app = await prisma_1.prisma.application.findUnique({
                where: { id: data.applicationId },
                include: { candidate: true, role: true },
            });
            if (!app)
                return;
            await notification_service_1.notificationService.send({
                to: app.candidate.email,
                subject: `Offer extended — ${app.role.title}`,
                body: `Congratulations! We are pleased to extend you an offer for the ${app.role.title} position. Our team will be in touch shortly.`,
                candidateId: app.candidate.id,
                applicationId: app.id,
            });
            break;
        }
        case 'takehome.sent': {
            const assignment = await prisma_1.prisma.takeHomeAssignment.findUnique({
                where: { id: data.assignmentId },
                include: { application: { include: { candidate: true } }, stage: true },
            });
            if (!assignment)
                return;
            await notification_service_1.notificationService.send({
                to: assignment.application.candidate.email,
                subject: `Take-home assignment: ${assignment.stage.name}`,
                body: `Please complete your take-home. Instructions: ${assignment.instructionsUrl}. Deadline: ${assignment.deadline.toLocaleString()}.`,
                candidateId: assignment.application.candidateId,
                applicationId: assignment.applicationId,
            });
            break;
        }
        case 'takehome.deadline_24h': {
            const assignment = await prisma_1.prisma.takeHomeAssignment.findUnique({
                where: { id: data.assignmentId },
                include: { application: { include: { candidate: true } } },
            });
            if (!assignment || assignment.status !== 'SENT')
                return;
            await notification_service_1.notificationService.send({
                to: assignment.application.candidate.email,
                subject: 'Take-home assignment due tomorrow',
                body: `Your take-home is due ${assignment.deadline.toLocaleString()}.`,
                candidateId: assignment.application.candidateId,
                applicationId: assignment.applicationId,
            });
            break;
        }
        case 'takehome.expire': {
            const { takeHomeService } = await Promise.resolve().then(() => __importStar(require('../../services/takehome.service')));
            await takeHomeService.expire(data.assignmentId);
            break;
        }
        case 'takehome.expired': {
            // Notify hiring team that a take-home expired (log only for MVP)
            console.log(`[TAKEHOME_EXPIRED] assignmentId=${data.assignmentId} applicationId=${data.applicationId}`);
            // TODO: send email to hiring manager
            break;
        }
        default:
            console.warn(`Unknown notification job: ${name}`);
    }
}
exports.notificationWorker = new bullmq_1.Worker('codegate:notifications', processJob, {
    connection: notification_queue_1.connection,
    concurrency: 5,
});
exports.notificationWorker.on('failed', (job, err) => {
    console.error(`Notification job ${job?.id} (${job?.name}) failed after retries:`, err.message);
});
//# sourceMappingURL=notification.worker.js.map