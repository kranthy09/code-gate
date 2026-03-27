"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applicationRoutes = applicationRoutes;
const zod_1 = require("zod");
const application_service_1 = require("../services/application.service");
async function applicationRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    const HM = { preHandler: [app.authenticate, app.requireRoles('HIRING_MANAGER', 'BAR_RAISER')] };
    app.post('/applications', H, async (req, reply) => {
        const body = zod_1.z.object({ candidateId: zod_1.z.string().uuid(), roleId: zod_1.z.string().uuid() }).parse(req.body);
        return reply.status(201).send(await application_service_1.applicationService.create(body));
    });
    app.get('/applications/:applicationId', H, async (req) => application_service_1.applicationService.getById(req.params.applicationId));
    app.post('/applications/:applicationId/advance', H, async (req) => application_service_1.applicationService.advance(req.params.applicationId, req.actor.interviewerId));
    app.post('/applications/:applicationId/reject', HM, async (req) => {
        const { reason } = zod_1.z.object({ reason: zod_1.z.string().min(1) }).parse(req.body);
        return application_service_1.applicationService.reject(req.params.applicationId, req.actor.interviewerId, reason);
    });
    app.post('/applications/:applicationId/withdraw', H, async (req) => application_service_1.applicationService.withdraw(req.params.applicationId, req.actor.interviewerId));
    app.get('/applications/:applicationId/audit', H, async (req) => application_service_1.applicationService.getAudit(req.params.applicationId));
    app.get('/applications/:applicationId/documents', H, async (req) => application_service_1.applicationService.listDocuments(req.params.applicationId));
    app.post('/applications/:applicationId/documents', H, async (req, reply) => {
        const body = zod_1.z.object({ type: zod_1.z.string(), fileUrl: zod_1.z.string().url() }).parse(req.body);
        return reply.status(201).send(await application_service_1.applicationService.addDocument(req.params.applicationId, body));
    });
    app.delete('/applications/:applicationId/documents/:documentId', H, async (req, reply) => {
        await application_service_1.applicationService.removeDocument(req.params.documentId, req.params.applicationId);
        return reply.status(204).send();
    });
}
//# sourceMappingURL=applications.js.map