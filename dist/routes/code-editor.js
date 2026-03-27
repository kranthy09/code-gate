"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.codeEditorRoutes = codeEditorRoutes;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const code_editor_service_1 = require("../services/code-editor.service");
async function codeEditorRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    const HM = { preHandler: [app.authenticate, app.requireRoles('HIRING_MANAGER', 'BAR_RAISER')] };
    // Test cases (hidden visible only to HM/BR)
    app.get('/stages/:stageId/questions/:questionId/test-cases', H, async (req) => {
        const includeHidden = ['HIRING_MANAGER', 'BAR_RAISER'].includes(req.actor.role);
        return code_editor_service_1.testCaseService.list(req.params.questionId, includeHidden);
    });
    app.post('/stages/:stageId/questions/:questionId/test-cases', HM, async (req, reply) => {
        const body = zod_1.z.object({
            input: zod_1.z.string(),
            expectedOutput: zod_1.z.string(),
            isHidden: zod_1.z.boolean().default(false),
            orderIndex: zod_1.z.number().int().min(0),
        }).parse(req.body);
        return reply.status(201).send(await code_editor_service_1.testCaseService.create(req.params.questionId, body));
    });
    app.delete('/stages/:stageId/questions/:questionId/test-cases/:testCaseId', HM, async (req, reply) => {
        await code_editor_service_1.testCaseService.delete(req.params.testCaseId, req.params.questionId);
        return reply.status(204).send();
    });
    // Code submissions
    app.post('/sessions/:sessionId/code-submissions', H, async (req, reply) => {
        const body = zod_1.z.object({
            questionId: zod_1.z.string().uuid(),
            language: zod_1.z.nativeEnum(client_1.ProgrammingLanguage),
            code: zod_1.z.string().min(1),
        }).parse(req.body);
        return reply.status(201).send(await code_editor_service_1.codeEditorService.submit(req.params.sessionId, body));
    });
    app.get('/sessions/:sessionId/code-submissions', H, async (req) => code_editor_service_1.codeEditorService.listSubmissions(req.params.sessionId));
    app.get('/sessions/:sessionId/code-submissions/:submissionId', H, async (req) => code_editor_service_1.codeEditorService.getSubmission(req.params.submissionId, req.params.sessionId));
    // Whiteboard
    app.get('/sessions/:sessionId/whiteboard', H, async (req) => code_editor_service_1.whiteboardService.get(req.params.sessionId));
    app.put('/sessions/:sessionId/whiteboard', H, async (req) => {
        const { canvas_data } = zod_1.z.object({ canvas_data: zod_1.z.any() }).parse(req.body);
        return code_editor_service_1.whiteboardService.save(req.params.sessionId, canvas_data);
    });
}
//# sourceMappingURL=code-editor.js.map