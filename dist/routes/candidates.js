"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.candidateRoutes = candidateRoutes;
const zod_1 = require("zod");
const candidate_service_1 = require("../services/candidate.service");
async function candidateRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    app.get('/candidates', H, async (req) => candidate_service_1.candidateService.search(req.query?.email));
    app.post('/candidates', H, async (req, reply) => {
        const body = zod_1.z.object({
            fullName: zod_1.z.string().min(1),
            email: zod_1.z.string().email(),
            resumeUrl: zod_1.z.string().url().optional(),
            profile: zod_1.z.any().optional(),
        }).parse(req.body);
        return reply.status(201).send(await candidate_service_1.candidateService.create(body));
    });
    app.get('/candidates/:candidateId', H, async (req) => candidate_service_1.candidateService.getById(req.params.candidateId));
    app.patch('/candidates/:candidateId', H, async (req) => {
        const body = zod_1.z.object({
            fullName: zod_1.z.string().min(1).optional(),
            resumeUrl: zod_1.z.string().url().optional(),
            profile: zod_1.z.any().optional(),
        }).parse(req.body);
        return candidate_service_1.candidateService.update(req.params.candidateId, body);
    });
    app.get('/candidates/:candidateId/applications', H, async (req) => candidate_service_1.candidateService.listApplications(req.params.candidateId));
}
//# sourceMappingURL=candidates.js.map