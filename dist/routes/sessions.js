"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sessionRoutes = sessionRoutes;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const session_service_1 = require("../services/session.service");
const evaluation_service_1 = require("../services/evaluation.service");
const decision_service_1 = require("../services/decision.service");
async function sessionRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    const HM = { preHandler: [app.authenticate, app.requireRoles('HIRING_MANAGER', 'BAR_RAISER')] };
    app.get('/applications/:applicationId/sessions', H, async (req) => session_service_1.sessionService.listForApplication(req.params.applicationId));
    app.post('/applications/:applicationId/sessions', H, async (req, reply) => {
        const body = zod_1.z.object({
            scheduledAt: zod_1.z.string().datetime(),
            meetingUrl: zod_1.z.string().url().optional(),
            panel: zod_1.z.array(zod_1.z.object({
                interviewerId: zod_1.z.string().uuid(),
                role: zod_1.z.nativeEnum(client_1.PanelRole),
            })).min(1),
        }).parse(req.body);
        const session = await session_service_1.sessionService.create(req.params.applicationId, {
            ...body, scheduledAt: new Date(body.scheduledAt),
        });
        return reply.status(201).send(session);
    });
    app.get('/sessions/:sessionId', H, async (req) => session_service_1.sessionService.getById(req.params.sessionId));
    app.post('/sessions/:sessionId/start', H, async (req) => session_service_1.sessionService.transition(req.params.sessionId, 'IN_PROGRESS'));
    app.post('/sessions/:sessionId/complete', H, async (req) => {
        const { recordingUrl } = zod_1.z.object({ recordingUrl: zod_1.z.string().url().optional() }).parse(req.body ?? {});
        return session_service_1.sessionService.transition(req.params.sessionId, 'COMPLETED', { recordingUrl });
    });
    app.post('/sessions/:sessionId/reschedule', H, async (req) => {
        const { scheduledAt } = zod_1.z.object({ scheduledAt: zod_1.z.string().datetime() }).parse(req.body);
        return session_service_1.sessionService.reschedule(req.params.sessionId, new Date(scheduledAt));
    });
    app.get('/sessions/:sessionId/panel', H, async (req) => {
        const s = await session_service_1.sessionService.getById(req.params.sessionId);
        return s.panel;
    });
    app.post('/sessions/:sessionId/panel', H, async (req, reply) => {
        const body = zod_1.z.object({ interviewerId: zod_1.z.string().uuid(), role: zod_1.z.nativeEnum(client_1.PanelRole) }).parse(req.body);
        return reply.status(201).send(await session_service_1.sessionService.addPanelMember(req.params.sessionId, body));
    });
    app.delete('/sessions/:sessionId/panel/:interviewerId', H, async (req, reply) => {
        await session_service_1.sessionService.removePanelMember(req.params.sessionId, req.params.interviewerId);
        return reply.status(204).send();
    });
    // Evaluations
    app.get('/sessions/:sessionId/evaluations', H, async (req) => evaluation_service_1.evaluationService.list(req.params.sessionId));
    app.post('/sessions/:sessionId/evaluations', H, async (req, reply) => {
        const body = zod_1.z.object({
            questionId: zod_1.z.string().uuid(),
            score: zod_1.z.number().int().min(1).max(5),
            notes: zod_1.z.string().optional(),
            signalsObserved: zod_1.z.array(zod_1.z.string()).optional(),
        }).parse(req.body);
        return reply.status(201).send(await evaluation_service_1.evaluationService.create(req.params.sessionId, req.actor.interviewerId, body));
    });
    app.patch('/sessions/:sessionId/evaluations/:evaluationId', H, async (req) => {
        const body = zod_1.z.object({
            score: zod_1.z.number().int().min(1).max(5).optional(),
            notes: zod_1.z.string().optional(),
            signalsObserved: zod_1.z.array(zod_1.z.string()).optional(),
        }).parse(req.body);
        return evaluation_service_1.evaluationService.update(req.params.evaluationId, req.params.sessionId, body);
    });
    // Decisions
    app.get('/sessions/:sessionId/decisions', H, async (req) => decision_service_1.decisionService.list(req.params.sessionId));
    app.post('/sessions/:sessionId/decisions', H, async (req, reply) => {
        const body = zod_1.z.object({ verdict: zod_1.z.nativeEnum(client_1.Verdict), overallNotes: zod_1.z.string().optional() }).parse(req.body);
        return reply.status(201).send(await decision_service_1.decisionService.create(req.params.sessionId, req.actor.interviewerId, body));
    });
    app.post('/sessions/:sessionId/decisions/:decisionId/override', HM, async (req) => {
        const { verdict, override_reason } = zod_1.z.object({
            verdict: zod_1.z.nativeEnum(client_1.Verdict),
            override_reason: zod_1.z.string().min(1),
        }).parse(req.body);
        return decision_service_1.decisionService.override(req.params.decisionId, req.actor.interviewerId, verdict, override_reason);
    });
}
//# sourceMappingURL=sessions.js.map