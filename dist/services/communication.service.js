"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.communicationService = void 0;
const prisma_1 = require("../repositories/prisma");
const notification_service_1 = require("./notification.service");
exports.communicationService = {
    async list(filter) {
        return prisma_1.prisma.communicationLog.findMany({
            where: {
                ...(filter.candidateId ? { candidateId: filter.candidateId } : {}),
                ...(filter.applicationId ? { applicationId: filter.applicationId } : {}),
            },
            orderBy: { sentAt: 'desc' },
        });
    },
    async send(data) {
        const candidate = await prisma_1.prisma.candidate.findUnique({ where: { id: data.candidateId } });
        if (!candidate)
            throw new Error('Candidate not found');
        return notification_service_1.notificationService.send({ to: candidate.email, ...data });
    },
};
//# sourceMappingURL=communication.service.js.map