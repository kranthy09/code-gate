"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.templateService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
exports.templateService = {
    async list() {
        return prisma_1.prisma.interviewTemplate.findMany({
            include: { stages: { orderBy: { orderIndex: 'asc' } } },
            orderBy: { createdAt: 'desc' },
        });
    },
    async create(data) {
        return prisma_1.prisma.interviewTemplate.create({ data });
    },
    async getById(id) {
        const t = await prisma_1.prisma.interviewTemplate.findUnique({
            where: { id },
            include: { stages: { orderBy: { orderIndex: 'asc' }, include: { skills: { include: { skill: true } } } } },
        });
        if (!t)
            throw app_error_1.Errors.NOT_FOUND('Template not found');
        return t;
    },
    async update(id, data) {
        await this.getById(id);
        return prisma_1.prisma.interviewTemplate.update({ where: { id }, data });
    },
    async clone(id) {
        const source = await this.getById(id);
        return prisma_1.prisma.$transaction(async (tx) => {
            const newTemplate = await tx.interviewTemplate.create({
                data: { name: `${source.name} (copy)`, clonedFrom: source.id },
            });
            for (const stage of source.stages) {
                const { id: _sid, templateId: _tid, skills, ...stageData } = stage;
                const newStage = await tx.stage.create({
                    data: { ...stageData, templateId: newTemplate.id },
                });
                if (skills?.length) {
                    await tx.stageSkill.createMany({
                        data: skills.map((ss) => ({ stageId: newStage.id, skillId: ss.skillId, weight: ss.weight })),
                    });
                }
            }
            return newTemplate;
        });
    },
};
//# sourceMappingURL=template.service.js.map