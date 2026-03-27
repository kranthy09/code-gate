"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stageService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
exports.stageService = {
    async list(templateId) {
        return prisma_1.prisma.stage.findMany({
            where: { templateId },
            include: { skills: { include: { skill: true } } },
            orderBy: { orderIndex: 'asc' },
        });
    },
    async create(templateId, data) {
        await prisma_1.prisma.interviewTemplate.findUnique({ where: { id: templateId } })
            .then(t => { if (!t)
            throw app_error_1.Errors.NOT_FOUND('Template not found'); });
        const lastStage = await prisma_1.prisma.stage.findFirst({
            where: { templateId }, orderBy: { orderIndex: 'desc' },
        });
        const orderIndex = (lastStage?.orderIndex ?? -1) + 1;
        return prisma_1.prisma.$transaction(async (tx) => {
            const stage = await tx.stage.create({
                data: {
                    templateId, orderIndex,
                    name: data.name, type: data.type, durationMins: data.durationMins,
                    focusArea: data.focusArea,
                    passScoreThreshold: data.passScoreThreshold ?? 3.5,
                    minEvaluators: data.minEvaluators ?? 1,
                    panelVerdictStrategy: data.panelVerdictStrategy ?? 'MAJORITY',
                    stageTool: data.stageTool ?? 'NONE',
                },
            });
            if (data.skills?.length) {
                await tx.stageSkill.createMany({
                    data: data.skills.map((s) => ({ stageId: stage.id, skillId: s.skillId, weight: s.weight ?? 1 })),
                });
            }
            return stage;
        });
    },
    async update(id, templateId, data) {
        const stage = await prisma_1.prisma.stage.findFirst({ where: { id, templateId } });
        if (!stage)
            throw app_error_1.Errors.NOT_FOUND('Stage not found');
        return prisma_1.prisma.stage.update({ where: { id }, data });
    },
    async delete(id, templateId) {
        const stage = await prisma_1.prisma.stage.findFirst({ where: { id, templateId } });
        if (!stage)
            throw app_error_1.Errors.NOT_FOUND('Stage not found');
        return prisma_1.prisma.stage.delete({ where: { id } });
    },
    async reorder(templateId, stageIds) {
        const stages = await prisma_1.prisma.stage.findMany({ where: { templateId } });
        const stageSet = new Set(stages.map((s) => s.id));
        if (stageIds.length !== stages.length || !stageIds.every((id) => stageSet.has(id))) {
            throw app_error_1.Errors.UNPROCESSABLE('INVALID_REORDER', 'stageIds must contain all and only stages for this template');
        }
        return prisma_1.prisma.$transaction(stageIds.map((stageId, index) => prisma_1.prisma.stage.update({ where: { id: stageId }, data: { orderIndex: index } })));
    },
};
//# sourceMappingURL=stage.service.js.map