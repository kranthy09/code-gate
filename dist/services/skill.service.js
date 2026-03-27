"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.skillService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
exports.skillService = {
    async list(domain) {
        return prisma_1.prisma.skill.findMany({
            where: domain ? { domain } : {},
            orderBy: { name: 'asc' },
        });
    },
    async create(data) {
        const exists = await prisma_1.prisma.skill.findUnique({ where: { name: data.name } });
        if (exists)
            throw app_error_1.Errors.CONFLICT(`Skill '${data.name}' already exists`);
        return prisma_1.prisma.skill.create({ data });
    },
    async getById(id) {
        const skill = await prisma_1.prisma.skill.findUnique({ where: { id } });
        if (!skill)
            throw app_error_1.Errors.NOT_FOUND('Skill not found');
        return skill;
    },
    async delete(id) {
        await this.getById(id);
        const usedInStage = await prisma_1.prisma.stageSkill.findFirst({ where: { skillId: id } });
        const usedInRole = await prisma_1.prisma.roleSkill.findFirst({ where: { skillId: id } });
        if (usedInStage || usedInRole) {
            throw app_error_1.Errors.CONFLICT('Skill is in use by stages or roles. Remove references first.');
        }
        return prisma_1.prisma.skill.delete({ where: { id } });
    },
};
//# sourceMappingURL=skill.service.js.map