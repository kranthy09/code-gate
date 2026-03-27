"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.roleRoutes = roleRoutes;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const role_service_1 = require("../services/role.service");
const CreateRoleSchema = zod_1.z.object({
    title: zod_1.z.string().min(1),
    department: zod_1.z.string().min(1),
    level: zod_1.z.nativeEnum(client_1.RoleLevel),
    templateId: zod_1.z.string().uuid().optional(),
    skills: zod_1.z.array(zod_1.z.object({ skillId: zod_1.z.string().uuid(), isMustHave: zod_1.z.boolean() })).optional(),
});
async function roleRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    app.get('/roles', H, async (req) => role_service_1.roleService.list(req.query.status));
    app.post('/roles', H, async (req, reply) => {
        const body = CreateRoleSchema.parse(req.body);
        return reply.status(201).send(await role_service_1.roleService.create(body));
    });
    app.get('/roles/:roleId', H, async (req) => role_service_1.roleService.getById(req.params.roleId));
    app.patch('/roles/:roleId', H, async (req) => {
        const body = zod_1.z.object({
            title: zod_1.z.string().optional(),
            department: zod_1.z.string().optional(),
            status: zod_1.z.nativeEnum(client_1.RoleStatus).optional(),
            templateId: zod_1.z.string().uuid().optional(),
        }).parse(req.body);
        return role_service_1.roleService.update(req.params.roleId, body);
    });
    app.get('/roles/:roleId/skills', H, async (req) => role_service_1.roleService.listSkills(req.params.roleId));
    app.post('/roles/:roleId/skills', H, async (req, reply) => {
        const body = zod_1.z.object({ skillId: zod_1.z.string().uuid(), isMustHave: zod_1.z.boolean().default(false) }).parse(req.body);
        return reply.status(201).send(await role_service_1.roleService.addSkill(req.params.roleId, body.skillId, body.isMustHave));
    });
    app.delete('/roles/:roleId/skills/:skillId', H, async (req, reply) => {
        await role_service_1.roleService.removeSkill(req.params.roleId, req.params.skillId);
        return reply.status(204).send();
    });
}
//# sourceMappingURL=roles.js.map