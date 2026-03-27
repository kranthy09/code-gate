"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applicationService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
const notification_queue_1 = require("../queues/notification.queue");
exports.applicationService = {
    async create(data) {
        // Guard: no active application for same candidate + role
        const active = await prisma_1.prisma.application.findFirst({
            where: {
                candidateId: data.candidateId,
                roleId: data.roleId,
                status: { notIn: ['REJECTED', 'WITHDRAWN'] },
            },
        });
        if (active)
            throw app_error_1.Errors.CONFLICT('An active application already exists for this candidate and role');
        const role = await prisma_1.prisma.role.findUnique({
            where: { id: data.roleId },
            include: { template: { include: { stages: { orderBy: { orderIndex: 'asc' } } } } },
        });
        if (!role)
            throw app_error_1.Errors.NOT_FOUND('Role not found');
        if (!role.template)
            throw app_error_1.Errors.UNPROCESSABLE('NO_TEMPLATE', 'Role has no interview template assigned');
        if (role.template.stages.length === 0)
            throw app_error_1.Errors.UNPROCESSABLE('NO_STAGES', 'Interview template has no stages');
        return prisma_1.prisma.$transaction(async (tx) => {
            const application = await tx.application.create({
                data: {
                    candidateId: data.candidateId,
                    roleId: data.roleId,
                    templateSnapshotId: role.template.id,
                    status: 'APPLIED',
                    currentStageIndex: 0,
                },
            });
            // Snapshot uses positional index (0, 1, 2...), NOT the Stage.orderIndex value
            await tx.applicationSnapshotStage.createMany({
                data: role.template.stages.map((s, position) => ({
                    applicationId: application.id,
                    stageId: s.id,
                    orderIndex: position, // positional, always sequential
                })),
            });
            await tx.applicationAuditLog.create({
                data: { applicationId: application.id, changedBy: 'SYSTEM', field: 'status', oldValue: null, newValue: 'APPLIED' },
            });
            return application;
        });
    },
    async getById(id) {
        const app = await prisma_1.prisma.application.findUnique({
            where: { id },
            include: {
                candidate: true,
                role: true,
                documents: true,
                snapshotStages: { include: { stage: true }, orderBy: { orderIndex: 'asc' } },
                sessions: { orderBy: { scheduledAt: 'desc' }, take: 1 },
            },
        });
        if (!app)
            throw app_error_1.Errors.NOT_FOUND('Application not found');
        return app;
    },
    async advance(id, actorId) {
        const app = await this.getById(id);
        if (['REJECTED', 'WITHDRAWN', 'HIRED', 'OFFER_EXTENDED'].includes(app.status)) {
            throw app_error_1.Errors.UNPROCESSABLE('INVALID_STATE', `Cannot advance application in status ${app.status}`);
        }
        // Positional lookup (snapshot orderIndex is 0, 1, 2...)
        const snapshotStage = app.snapshotStages[app.currentStageIndex];
        if (!snapshotStage)
            throw app_error_1.Errors.UNPROCESSABLE('NO_STAGE', 'No stage found at current index');
        const session = await prisma_1.prisma.interviewSession.findFirst({
            where: { applicationId: id, stageId: snapshotStage.stageId },
            include: { stage: true, panel: true, evaluations: true, decisions: true },
        });
        // Guard 1: session must be COMPLETED
        if (!session || session.status !== 'COMPLETED') {
            throw app_error_1.Errors.UNPROCESSABLE('SESSION_NOT_COMPLETE', 'Current stage session must be COMPLETED before advancing');
        }
        // Guard 2: min evaluators met
        const submittedCount = session.panel.filter((p) => p.hasSubmitted).length;
        if (submittedCount < session.stage.minEvaluators) {
            throw app_error_1.Errors.UNPROCESSABLE('MISSING_EVALUATIONS', `${session.stage.minEvaluators - submittedCount} panelist(s) have not submitted evaluations`);
        }
        // Guard 3: stage decision exists
        if (session.decisions.length === 0) {
            throw app_error_1.Errors.UNPROCESSABLE('NO_DECISION', 'No stage decision submitted for this session');
        }
        // Guard 4: score threshold (waived if any override decision exists)
        const hasOverride = session.decisions.some((d) => d.isOverride);
        if (!hasOverride) {
            const scores = session.evaluations.map((e) => e.score);
            const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
            if (avgScore < session.stage.passScoreThreshold) {
                throw app_error_1.Errors.UNPROCESSABLE('SCORE_BELOW_THRESHOLD', `Aggregate score ${avgScore.toFixed(1)} is below required threshold ${session.stage.passScoreThreshold}`);
            }
        }
        const totalStages = app.snapshotStages.length;
        const nextIndex = app.currentStageIndex + 1;
        const newStatus = nextIndex >= totalStages ? 'OFFER_EXTENDED' : 'IN_PROCESS';
        return prisma_1.prisma.$transaction(async (tx) => {
            const updated = await tx.application.update({
                where: { id },
                data: {
                    currentStageIndex: nextIndex,
                    status: newStatus,
                    ...(newStatus === 'OFFER_EXTENDED' ? { closedAt: new Date() } : {}),
                },
            });
            await tx.applicationAuditLog.create({
                data: { applicationId: id, changedBy: actorId, field: 'status', oldValue: app.status, newValue: newStatus },
            });
            // Enqueue offer notification when last stage cleared
            if (newStatus === 'OFFER_EXTENDED') {
                await notification_queue_1.notificationQueue.add('application.offer', { applicationId: id });
            }
            return updated;
        });
    },
    async reject(id, actorId, reason) {
        const app = await this.getById(id);
        if (['REJECTED', 'WITHDRAWN', 'HIRED'].includes(app.status)) {
            throw app_error_1.Errors.UNPROCESSABLE('INVALID_STATE', `Cannot reject application in status ${app.status}`);
        }
        return prisma_1.prisma.$transaction(async (tx) => {
            const updated = await tx.application.update({
                where: { id },
                data: { status: 'REJECTED', closedAt: new Date() },
            });
            await tx.applicationAuditLog.create({
                data: { applicationId: id, changedBy: actorId, field: 'status', oldValue: app.status, newValue: 'REJECTED' },
            });
            // Enqueue rejection notification
            await notification_queue_1.notificationQueue.add('application.rejected', { applicationId: id });
            return updated;
        });
    },
    async withdraw(id, actorId) {
        const app = await this.getById(id);
        if (['REJECTED', 'WITHDRAWN', 'HIRED'].includes(app.status)) {
            throw app_error_1.Errors.UNPROCESSABLE('INVALID_STATE', 'Cannot withdraw application in this state');
        }
        return prisma_1.prisma.$transaction(async (tx) => {
            const updated = await tx.application.update({
                where: { id },
                data: { status: 'WITHDRAWN', closedAt: new Date() },
            });
            await tx.applicationAuditLog.create({
                data: { applicationId: id, changedBy: actorId, field: 'status', oldValue: app.status, newValue: 'WITHDRAWN' },
            });
            return updated;
        });
    },
    async getAudit(applicationId) {
        return prisma_1.prisma.applicationAuditLog.findMany({
            where: { applicationId }, orderBy: { changedAt: 'asc' },
        });
    },
    async addDocument(applicationId, data) {
        return prisma_1.prisma.applicationDocument.create({ data: { applicationId, ...data } });
    },
    async listDocuments(applicationId) {
        return prisma_1.prisma.applicationDocument.findMany({ where: { applicationId } });
    },
    async removeDocument(id, applicationId) {
        const doc = await prisma_1.prisma.applicationDocument.findFirst({ where: { id, applicationId } });
        if (!doc)
            throw app_error_1.Errors.NOT_FOUND('Document not found');
        await prisma_1.prisma.applicationDocument.delete({ where: { id } });
    },
};
//# sourceMappingURL=application.service.js.map