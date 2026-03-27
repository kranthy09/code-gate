"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluationService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
exports.evaluationService = {
    async list(sessionId) {
        return prisma_1.prisma.evaluation.findMany({
            where: { sessionId },
            include: { question: true, interviewer: { select: { id: true, name: true } } },
        });
    },
    async create(sessionId, interviewerId, data) {
        const session = await prisma_1.prisma.interviewSession.findUnique({ where: { id: sessionId } });
        if (!session)
            throw app_error_1.Errors.NOT_FOUND('Session not found');
        if (session.status === 'COMPLETED')
            throw app_error_1.Errors.UNPROCESSABLE('SESSION_CLOSED', 'Session already completed');
        const exists = await prisma_1.prisma.evaluation.findUnique({
            where: { sessionId_questionId_interviewerId: { sessionId, questionId: data.questionId, interviewerId } },
        });
        if (exists)
            throw app_error_1.Errors.CONFLICT('Evaluation already submitted for this question by this interviewer');
        const eval_ = await prisma_1.prisma.evaluation.create({
            data: { sessionId, interviewerId, ...data, signalsObserved: data.signalsObserved ?? [] },
        });
        await this.maybeMarkSubmitted(sessionId, interviewerId);
        return eval_;
    },
    async update(id, sessionId, data) {
        const session = await prisma_1.prisma.interviewSession.findUnique({ where: { id: sessionId } });
        if (session?.status === 'COMPLETED')
            throw app_error_1.Errors.UNPROCESSABLE('SESSION_CLOSED', 'Cannot edit evaluation after session is completed');
        return prisma_1.prisma.evaluation.update({ where: { id }, data });
    },
    async maybeMarkSubmitted(sessionId, interviewerId) {
        const count = await prisma_1.prisma.evaluation.count({ where: { sessionId, interviewerId } });
        if (count > 0) {
            await prisma_1.prisma.sessionPanel.updateMany({
                where: { sessionId, interviewerId },
                data: { hasSubmitted: true },
            });
        }
    },
};
//# sourceMappingURL=evaluation.service.js.map