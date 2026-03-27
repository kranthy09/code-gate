"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.interviewerService = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
exports.interviewerService = {
    async list(expertise) {
        return prisma_1.prisma.interviewer.findMany({
            where: {
                isActive: true,
                ...(expertise ? { expertiseTags: { has: expertise } } : {}),
            },
            select: { id: true, name: true, email: true, role: true, expertiseTags: true, isActive: true },
        });
    },
    async create(data) {
        const exists = await prisma_1.prisma.interviewer.findUnique({ where: { email: data.email } });
        if (exists)
            throw app_error_1.Errors.CONFLICT('Interviewer with this email already exists');
        const hashed = await bcrypt_1.default.hash(data.password, 12);
        return prisma_1.prisma.interviewer.create({
            data: { ...data, password: hashed, expertiseTags: data.expertiseTags ?? [] },
            select: { id: true, name: true, email: true, role: true, expertiseTags: true, isActive: true },
        });
    },
    async getById(id) {
        const i = await prisma_1.prisma.interviewer.findUnique({
            where: { id },
            select: { id: true, name: true, email: true, role: true, expertiseTags: true, isActive: true },
        });
        if (!i)
            throw app_error_1.Errors.NOT_FOUND('Interviewer not found');
        return i;
    },
    async update(id, data) {
        await this.getById(id);
        return prisma_1.prisma.interviewer.update({
            where: { id },
            data,
            select: { id: true, name: true, email: true, role: true, expertiseTags: true, isActive: true },
        });
    },
    async getAvailability(id, from, to) {
        const sessions = await prisma_1.prisma.interviewSession.findMany({
            where: {
                panel: { some: { interviewerId: id } },
                status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
                scheduledAt: { gte: from, lte: to },
            },
            include: { stage: { select: { durationMins: true } } },
        });
        const bookedSlots = sessions.map((s) => ({
            from: s.scheduledAt,
            to: new Date(s.scheduledAt.getTime() + s.stage.durationMins * 60000),
        }));
        return { interviewerId: id, bookedSlots };
    },
    async isAvailableAt(id, scheduledAt, durationMins) {
        const slotEnd = new Date(scheduledAt.getTime() + durationMins * 60000);
        const conflicts = await prisma_1.prisma.interviewSession.findMany({
            where: {
                panel: { some: { interviewerId: id } },
                status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
                scheduledAt: { lt: slotEnd },
            },
            include: { stage: { select: { durationMins: true } } },
        });
        for (const conflict of conflicts) {
            const conflictEnd = new Date(conflict.scheduledAt.getTime() + conflict.stage.durationMins * 60000);
            if (conflictEnd > scheduledAt)
                return false;
        }
        return true;
    },
    async suggest(data) {
        const all = await prisma_1.prisma.interviewer.findMany({ where: { isActive: true } });
        const stageSkills = await prisma_1.prisma.stageSkill.findMany({
            where: { stageId: data.stageId }, include: { skill: true },
        });
        const requiredTags = stageSkills.map((ss) => ss.skill.name.toLowerCase());
        const priorIds = data.candidateId
            ? (await prisma_1.prisma.sessionPanel.findMany({
                where: { session: { application: { candidateId: data.candidateId } } },
                select: { interviewerId: true },
            })).map((p) => p.interviewerId)
            : [];
        const priorSet = new Set(priorIds);
        const results = [];
        for (const interviewer of all) {
            const available = await this.isAvailableAt(interviewer.id, data.scheduledAt, data.durationMins);
            const tags = interviewer.expertiseTags.map((t) => t.toLowerCase());
            const overlap = requiredTags.filter((t) => tags.includes(t)).length;
            const matchScore = requiredTags.length > 0 ? overlap / requiredTags.length : 0;
            results.push({ interviewer, matchScore, hasConflict: !available, interviewedCandidateBefore: priorSet.has(interviewer.id) });
        }
        return results
            .filter((s) => !s.hasConflict && !s.interviewedCandidateBefore)
            .sort((a, b) => b.matchScore - a.matchScore)
            .slice(0, 5);
    },
};
//# sourceMappingURL=interviewer.service.js.map