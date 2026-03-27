"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.decisionService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
const POSITIVE = ['STRONG_YES', 'YES'];
const NEGATIVE = ['STRONG_NO', 'NO'];
exports.decisionService = {
    async list(sessionId) {
        return prisma_1.prisma.stageDecision.findMany({
            where: { sessionId },
            include: { interviewer: { select: { id: true, name: true, role: true } } },
        });
    },
    async create(sessionId, interviewerId, data) {
        const exists = await prisma_1.prisma.stageDecision.findUnique({
            where: { sessionId_interviewerId: { sessionId, interviewerId } },
        });
        if (exists)
            throw app_error_1.Errors.CONFLICT('Decision already submitted by this interviewer');
        const decision = await prisma_1.prisma.stageDecision.create({
            data: { sessionId, interviewerId, ...data },
        });
        return { decision, resolvedVerdict: await this.resolve(sessionId) };
    },
    async override(decisionId, actorId, verdict, overrideReason) {
        const actor = await prisma_1.prisma.interviewer.findUnique({ where: { id: actorId } });
        if (!actor || !['HIRING_MANAGER', 'BAR_RAISER'].includes(actor.role)) {
            throw app_error_1.Errors.FORBIDDEN('Only HIRING_MANAGER or BAR_RAISER can override decisions');
        }
        return prisma_1.prisma.stageDecision.update({
            where: { id: decisionId },
            data: { verdict, isOverride: true, overrideReason },
        });
    },
    async resolve(sessionId) {
        const session = await prisma_1.prisma.interviewSession.findUnique({
            where: { id: sessionId },
            include: { stage: true, decisions: { include: { interviewer: true } }, panel: true },
        });
        if (!session || session.decisions.length === 0)
            return null;
        const strategy = session.stage.panelVerdictStrategy;
        const decisions = session.decisions;
        switch (strategy) {
            case 'MAJORITY': {
                const yes = decisions.filter((d) => POSITIVE.includes(d.verdict)).length;
                const no = decisions.filter((d) => NEGATIVE.includes(d.verdict)).length;
                if (yes === no)
                    return null; // tie
                return yes > no ? 'YES' : 'NO';
            }
            case 'LEAD_DECIDES': {
                const lead = session.panel.find((p) => p.role === 'LEAD');
                if (!lead)
                    return null;
                const leadDecision = decisions.find((d) => d.interviewerId === lead.interviewerId);
                return leadDecision?.verdict ?? null;
            }
            case 'UNANIMOUS': {
                if (decisions.every((d) => POSITIVE.includes(d.verdict)))
                    return 'YES';
                if (decisions.every((d) => NEGATIVE.includes(d.verdict)))
                    return 'NO';
                return null;
            }
            case 'ANY_YES': {
                return decisions.some((d) => POSITIVE.includes(d.verdict)) ? 'YES' : 'NO';
            }
        }
    },
};
//# sourceMappingURL=decision.service.js.map