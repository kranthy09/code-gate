"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.skillRoutes = skillRoutes;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const skill_service_1 = require("../services/skill.service");
async function skillRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    app.get('/skills', H, async (req) => skill_service_1.skillService.list(req.query.domain));
    app.post('/skills', H, async (req, reply) => {
        const body = zod_1.z.object({ name: zod_1.z.string().min(1), domain: zod_1.z.nativeEnum(client_1.SkillDomain) }).parse(req.body);
        return reply.status(201).send(await skill_service_1.skillService.create(body));
    });
    app.get('/skills/:skillId', H, async (req) => skill_service_1.skillService.getById(req.params.skillId));
    app.delete('/skills/:skillId', H, async (req, reply) => {
        await skill_service_1.skillService.delete(req.params.skillId);
        return reply.status(204).send();
    });
}
//# sourceMappingURL=skills.js.map