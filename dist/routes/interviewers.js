"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.interviewerRoutes = interviewerRoutes;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const interviewer_service_1 = require("../services/interviewer.service");
const CreateSchema = zod_1.z.object({
    name: zod_1.z.string().min(1),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8),
    role: zod_1.z.nativeEnum(client_1.InterviewerRole),
    expertiseTags: zod_1.z.array(zod_1.z.string()).optional(),
});
const UpdateSchema = zod_1.z.object({
    expertiseTags: zod_1.z.array(zod_1.z.string()).optional(),
    role: zod_1.z.nativeEnum(client_1.InterviewerRole).optional(),
    isActive: zod_1.z.boolean().optional(),
});
const SuggestSchema = zod_1.z.object({
    stageId: zod_1.z.string().uuid(),
    scheduledAt: zod_1.z.string().datetime(),
    durationMins: zod_1.z.number().int().positive(),
    candidateId: zod_1.z.string().uuid().optional(),
});
async function interviewerRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    app.get('/interviewers', H, async (req) => interviewer_service_1.interviewerService.list(req.query.expertise));
    app.post('/interviewers', H, async (req, reply) => {
        const body = CreateSchema.parse(req.body);
        return reply.status(201).send(await interviewer_service_1.interviewerService.create(body));
    });
    app.get('/interviewers/:interviewerId', H, async (req) => interviewer_service_1.interviewerService.getById(req.params.interviewerId));
    app.patch('/interviewers/:interviewerId', H, async (req) => {
        const body = UpdateSchema.parse(req.body);
        return interviewer_service_1.interviewerService.update(req.params.interviewerId, body);
    });
    app.get('/interviewers/:interviewerId/availability', H, async (req) => {
        const { from, to } = zod_1.z.object({ from: zod_1.z.string().datetime(), to: zod_1.z.string().datetime() }).parse(req.query);
        return interviewer_service_1.interviewerService.getAvailability(req.params.interviewerId, new Date(from), new Date(to));
    });
    app.post('/interviewers/suggest', H, async (req) => {
        const body = SuggestSchema.parse(req.body);
        return interviewer_service_1.interviewerService.suggest({ ...body, scheduledAt: new Date(body.scheduledAt) });
    });
}
//# sourceMappingURL=interviewers.js.map