"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.takeHomeRoutes = takeHomeRoutes;
const zod_1 = require("zod");
const takehome_service_1 = require("../services/takehome.service");
async function takeHomeRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    app.get('/applications/:applicationId/take-home', H, async (req) => takehome_service_1.takeHomeService.get(req.params.applicationId));
    app.post('/applications/:applicationId/take-home', H, async (req, reply) => {
        const body = zod_1.z.object({
            instructionsUrl: zod_1.z.string().url(),
            deadline: zod_1.z.string().datetime(),
        }).parse(req.body);
        return reply.status(201).send(await takehome_service_1.takeHomeService.send(req.params.applicationId, { ...body, deadline: new Date(body.deadline) }));
    });
    app.post('/applications/:applicationId/take-home/submit', H, async (req) => {
        const { submitted_url } = zod_1.z.object({ submitted_url: zod_1.z.string().url() }).parse(req.body);
        return takehome_service_1.takeHomeService.submit(req.params.applicationId, submitted_url);
    });
    app.post('/applications/:applicationId/take-home/review', H, async (req) => takehome_service_1.takeHomeService.review(req.params.applicationId));
}
//# sourceMappingURL=takehome.js.map