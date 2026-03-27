"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.questionService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
exports.questionService = {
    async list(stageId, includeInactive = false) {
        return prisma_1.prisma.questionBank.findMany({
            where: { stageId, ...(includeInactive ? {} : { isActive: true }) },
            orderBy: { difficulty: 'asc' },
        });
    },
    async create(stageId, data) {
        const stage = await prisma_1.prisma.stage.findUnique({ where: { id: stageId } });
        if (!stage)
            throw app_error_1.Errors.NOT_FOUND('Stage not found');
        return prisma_1.prisma.questionBank.create({ data: { stageId, ...data } });
    },
    async softDelete(id, stageId) {
        const q = await prisma_1.prisma.questionBank.findFirst({ where: { id, stageId } });
        if (!q)
            throw app_error_1.Errors.NOT_FOUND('Question not found');
        return prisma_1.prisma.questionBank.update({ where: { id }, data: { isActive: false } });
    },
    async selectForSession(stageId, candidateId, distribution) {
        const dist = distribution ?? { EASY: 1, MEDIUM: 2, HARD: 1 };
        const used = await prisma_1.prisma.evaluation.findMany({
            where: { session: { application: { candidateId }, stageId } },
            select: { questionId: true },
        });
        const usedIds = new Set(used.map((e) => e.questionId));
        const selected = [];
        for (const [diff, count] of Object.entries(dist)) {
            if (!count)
                continue;
            const pool = await prisma_1.prisma.questionBank.findMany({
                where: { stageId, difficulty: diff, isActive: true, id: { notIn: [...usedIds] } },
            });
            const shuffled = pool.sort(() => Math.random() - 0.5);
            selected.push(...shuffled.slice(0, count));
        }
        return selected;
    },
};
//# sourceMappingURL=question.service.js.map