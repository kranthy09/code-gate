"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.communicationRoutes = communicationRoutes;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const communication_service_1 = require("../services/communication.service");
async function communicationRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    app.get('/communications', H, async (req) => communication_service_1.communicationService.list({
        applicationId: req.query.applicationId,
        candidateId: req.query.candidateId,
    }));
    app.post('/communications', H, async (req, reply) => {
        const body = zod_1.z.object({
            candidateId: zod_1.z.string().uuid(),
            applicationId: zod_1.z.string().uuid().optional(),
            type: zod_1.z.nativeEnum(client_1.CommunicationType),
            subject: zod_1.z.string().min(1),
            body: zod_1.z.string().min(1),
        }).parse(req.body);
        return reply.status(201).send(await communication_service_1.communicationService.send(body));
    });
}
//# sourceMappingURL=communications.js.map