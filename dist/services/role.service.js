"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.roleService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
exports.roleService = {
    async list(status) {
        return prisma_1.prisma.role.findMany({
            where: status ? { status } : {},
            include: { skills: { include: { skill: true } }, template: true },
            orderBy: { createdAt: 'desc' },
        });
    },
    async create(data) {
        return prisma_1.prisma.$transaction(async (tx) => {
            const role = await tx.role.create({
                data: { title: data.title, department: data.department, level: data.level, templateId: data.templateId },
            });
            if (data.skills?.length) {
                await tx.roleSkill.createMany({
                    data: data.skills.map((s) => ({ roleId: role.id, skillId: s.skillId, isMustHave: s.isMustHave })),
                });
            }
            return role;
        });
    },
    async getById(id) {
        const role = await prisma_1.prisma.role.findUnique({
            where: { id },
            include: { skills: { include: { skill: true } }, template: true },
        });
        if (!role)
            throw app_error_1.Errors.NOT_FOUND('Role not found');
        return role;
    },
    async update(id, data) {
        await this.getById(id);
        return prisma_1.prisma.role.update({ where: { id }, data });
    },
    async addSkill(roleId, skillId, isMustHave = false) {
        const exists = await prisma_1.prisma.roleSkill.findUnique({ where: { roleId_skillId: { roleId, skillId } } });
        if (exists)
            throw app_error_1.Errors.CONFLICT('Skill already attached to this role');
        return prisma_1.prisma.roleSkill.create({ data: { roleId, skillId, isMustHave } });
    },
    async removeSkill(roleId, skillId) {
        const exists = await prisma_1.prisma.roleSkill.findUnique({ where: { roleId_skillId: { roleId, skillId } } });
        if (!exists)
            throw app_error_1.Errors.NOT_FOUND('RoleSkill not found');
        return prisma_1.prisma.roleSkill.delete({ where: { roleId_skillId: { roleId, skillId } } });
    },
    async listSkills(roleId) {
        return prisma_1.prisma.roleSkill.findMany({ where: { roleId }, include: { skill: true } });
    },
};
//# sourceMappingURL=role.service.js.map