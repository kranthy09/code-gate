"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.candidateService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
exports.candidateService = {
    async create(data) {
        const exists = await prisma_1.prisma.candidate.findUnique({ where: { email: data.email } });
        if (exists)
            throw app_error_1.Errors.CONFLICT('Candidate with this email already exists');
        return prisma_1.prisma.candidate.create({ data });
    },
    async getById(id) {
        const c = await prisma_1.prisma.candidate.findUnique({ where: { id } });
        if (!c)
            throw app_error_1.Errors.NOT_FOUND('Candidate not found');
        return c;
    },
    async update(id, data) {
        await this.getById(id);
        return prisma_1.prisma.candidate.update({ where: { id }, data });
    },
    async listApplications(candidateId) {
        return prisma_1.prisma.application.findMany({
            where: { candidateId },
            include: { role: true },
            orderBy: { appliedAt: 'desc' },
        });
    },
    async search(email) {
        return prisma_1.prisma.candidate.findMany({
            where: email ? { email: { contains: email, mode: 'insensitive' } } : {},
            orderBy: { createdAt: 'desc' },
        });
    },
};
//# sourceMappingURL=candidate.service.js.map