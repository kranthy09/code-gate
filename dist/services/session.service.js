"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sessionService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
const question_service_1 = require("./question.service");
const interviewer_service_1 = require("./interviewer.service");
const notification_queue_1 = require("../queues/notification.queue");
exports.sessionService = {
    async listForApplication(applicationId) {
        return prisma_1.prisma.interviewSession.findMany({
            where: { applicationId },
            include: { stage: true, panel: { include: { interviewer: { select: { id: true, name: true, role: true } } } } },
            orderBy: { scheduledAt: 'asc' },
        });
    },
    async getById(id) {
        const session = await prisma_1.prisma.interviewSession.findUnique({
            where: { id },
            include: {
                stage: { include: { skills: { include: { skill: true } } } },
                panel: { include: { interviewer: { select: { id: true, name: true, role: true } } } },
                evaluations: true,
                decisions: true,
            },
        });
        if (!session)
            throw app_error_1.Errors.NOT_FOUND('Session not found');
        return session;
    },
    async create(applicationId, data) {
        const app = await prisma_1.prisma.application.findUnique({
            where: { id: applicationId },
            include: { snapshotStages: { orderBy: { orderIndex: 'asc' } }, candidate: true },
        });
        if (!app)
            throw app_error_1.Errors.NOT_FOUND('Application not found');
        // Positional lookup
        const snapshotStage = app.snapshotStages[app.currentStageIndex];
        if (!snapshotStage)
            throw app_error_1.Errors.UNPROCESSABLE('NO_STAGE', 'No stage at current index');
        const stage = await prisma_1.prisma.stage.findUnique({ where: { id: snapshotStage.stageId } });
        if (!stage)
            throw app_error_1.Errors.NOT_FOUND('Stage not found');
        // Guard: no active session for this stage already
        const existing = await prisma_1.prisma.interviewSession.findFirst({
            where: { applicationId, stageId: stage.id, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
        });
        if (existing)
            throw app_error_1.Errors.CONFLICT('A session is already scheduled or in progress for this stage');
        // Guard: validate all panelists available + no prior candidate contact
        for (const member of data.panel) {
            const available = await interviewer_service_1.interviewerService.isAvailableAt(member.interviewerId, data.scheduledAt, stage.durationMins);
            if (!available) {
                throw app_error_1.Errors.CONFLICT(`Interviewer ${member.interviewerId} is not available at the requested time`);
            }
            const priorContact = await prisma_1.prisma.sessionPanel.findFirst({
                where: {
                    interviewerId: member.interviewerId,
                    session: { application: { candidateId: app.candidateId } },
                },
            });
            if (priorContact) {
                throw app_error_1.Errors.CONFLICT(`Interviewer ${member.interviewerId} has previously interviewed this candidate`);
            }
        }
        const questions = await question_service_1.questionService.selectForSession(stage.id, app.candidateId, stage.scoringRubric?.questionDistribution);
        return prisma_1.prisma.$transaction(async (tx) => {
            const session = await tx.interviewSession.create({
                data: { applicationId, stageId: stage.id, status: 'SCHEDULED', scheduledAt: data.scheduledAt, meetingUrl: data.meetingUrl },
            });
            await tx.sessionPanel.createMany({
                data: data.panel.map((p) => ({ sessionId: session.id, interviewerId: p.interviewerId, role: p.role })),
            });
            await notification_queue_1.notificationQueue.add('session.scheduled', {
                sessionId: session.id,
                candidateId: app.candidateId,
                panelIds: data.panel.map((p) => p.interviewerId),
                scheduledAt: data.scheduledAt,
                stageName: stage.name,
            });
            return { ...session, assignedQuestions: questions };
        });
    },
    async transition(id, status, extra) {
        const session = await this.getById(id);
        const allowed = {
            SCHEDULED: ['IN_PROGRESS', 'CANCELLED'],
            IN_PROGRESS: ['COMPLETED', 'NO_SHOW'],
        };
        if (!allowed[session.status]?.includes(status)) {
            throw app_error_1.Errors.UNPROCESSABLE('INVALID_TRANSITION', `Cannot move session from ${session.status} to ${status}`);
        }
        return prisma_1.prisma.interviewSession.update({
            where: { id },
            data: {
                status,
                ...(status === 'IN_PROGRESS' ? { startedAt: new Date() } : {}),
                ...(status === 'COMPLETED' ? { completedAt: new Date(), ...extra } : {}),
            },
        });
    },
    async reschedule(id, scheduledAt) {
        const session = await this.getById(id);
        if (session.status !== 'SCHEDULED') {
            throw app_error_1.Errors.UNPROCESSABLE('INVALID_STATE', 'Only SCHEDULED sessions can be rescheduled');
        }
        return prisma_1.prisma.interviewSession.update({ where: { id }, data: { scheduledAt } });
    },
    async addPanelMember(sessionId, data) {
        const session = await this.getById(sessionId);
        if (session.status !== 'SCHEDULED')
            throw app_error_1.Errors.UNPROCESSABLE('INVALID_STATE', 'Session already started');
        return prisma_1.prisma.sessionPanel.create({ data: { sessionId, ...data } });
    },
    async removePanelMember(sessionId, interviewerId) {
        const member = await prisma_1.prisma.sessionPanel.findUnique({
            where: { sessionId_interviewerId: { sessionId, interviewerId } },
        });
        if (!member)
            throw app_error_1.Errors.NOT_FOUND('Panel member not found');
        await prisma_1.prisma.sessionPanel.delete({ where: { sessionId_interviewerId: { sessionId, interviewerId } } });
    },
};
//# sourceMappingURL=session.service.js.map