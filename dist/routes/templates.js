"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.templateRoutes = templateRoutes;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const template_service_1 = require("../services/template.service");
const stage_service_1 = require("../services/stage.service");
const question_service_1 = require("../services/question.service");
const StageCreateSchema = zod_1.z.object({
    name: zod_1.z.string().min(1),
    type: zod_1.z.nativeEnum(client_1.StageType),
    durationMins: zod_1.z.number().int().positive(),
    focusArea: zod_1.z.string().optional(),
    passScoreThreshold: zod_1.z.number().min(1).max(5).optional(),
    minEvaluators: zod_1.z.number().int().min(1).optional(),
    panelVerdictStrategy: zod_1.z.nativeEnum(client_1.PanelVerdictStrategy).optional(),
    stageTool: zod_1.z.nativeEnum(client_1.StageTool).optional(),
    skills: zod_1.z.array(zod_1.z.object({ skillId: zod_1.z.string().uuid(), weight: zod_1.z.number().int().min(1).optional() })).optional(),
});
async function templateRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    // Templates
    app.get('/templates', H, async () => template_service_1.templateService.list());
    app.post('/templates', H, async (req, reply) => {
        const body = zod_1.z.object({ name: zod_1.z.string().min(1) }).parse(req.body);
        return reply.status(201).send(await template_service_1.templateService.create(body));
    });
    app.get('/templates/:templateId', H, async (req) => template_service_1.templateService.getById(req.params.templateId));
    app.patch('/templates/:templateId', H, async (req) => {
        const body = zod_1.z.object({ name: zod_1.z.string().optional(), isActive: zod_1.z.boolean().optional() }).parse(req.body);
        return template_service_1.templateService.update(req.params.templateId, body);
    });
    app.post('/templates/:templateId/clone', H, async (req, reply) => {
        return reply.status(201).send(await template_service_1.templateService.clone(req.params.templateId));
    });
    // Stages
    app.get('/templates/:templateId/stages', H, async (req) => stage_service_1.stageService.list(req.params.templateId));
    app.post('/templates/:templateId/stages', H, async (req, reply) => {
        const body = StageCreateSchema.parse(req.body);
        return reply.status(201).send(await stage_service_1.stageService.create(req.params.templateId, body));
    });
    app.patch('/templates/:templateId/stages/:stageId', H, async (req) => {
        const body = zod_1.z.object({
            name: zod_1.z.string().optional(),
            durationMins: zod_1.z.number().int().positive().optional(),
            focusArea: zod_1.z.string().optional(),
            passScoreThreshold: zod_1.z.number().min(1).max(5).optional(),
            minEvaluators: zod_1.z.number().int().min(1).optional(),
            panelVerdictStrategy: zod_1.z.nativeEnum(client_1.PanelVerdictStrategy).optional(),
            stageTool: zod_1.z.nativeEnum(client_1.StageTool).optional(),
        }).parse(req.body);
        return stage_service_1.stageService.update(req.params.stageId, req.params.templateId, body);
    });
    app.delete('/templates/:templateId/stages/:stageId', H, async (req, reply) => {
        await stage_service_1.stageService.delete(req.params.stageId, req.params.templateId);
        return reply.status(204).send();
    });
    app.post('/templates/:templateId/stages/reorder', H, async (req) => {
        const { stageIds } = zod_1.z.object({ stageIds: zod_1.z.array(zod_1.z.string().uuid()) }).parse(req.body);
        return stage_service_1.stageService.reorder(req.params.templateId, stageIds);
    });
    // Questions
    app.get('/stages/:stageId/questions', H, async (req) => question_service_1.questionService.list(req.params.stageId, req.query.includeInactive === 'true'));
    app.post('/stages/:stageId/questions', H, async (req, reply) => {
        const body = zod_1.z.object({
            question: zod_1.z.string().min(1),
            difficulty: zod_1.z.enum(['EASY', 'MEDIUM', 'HARD']),
            category: zod_1.z.string().min(1),
            expectedSignals: zod_1.z.array(zod_1.z.string()),
        }).parse(req.body);
        return reply.status(201).send(await question_service_1.questionService.create(req.params.stageId, body));
    });
    app.delete('/stages/:stageId/questions/:questionId', H, async (req, reply) => {
        await question_service_1.questionService.softDelete(req.params.questionId, req.params.stageId);
        return reply.status(204).send();
    });
}
//# sourceMappingURL=templates.js.map