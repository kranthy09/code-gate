import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { RoleLevel, RoleStatus } from '@prisma/client'
import { roleService } from '../services/role.service'

const CreateRoleSchema = z.object({
  title:      z.string().min(1),
  department: z.string().min(1),
  level:      z.nativeEnum(RoleLevel),
  templateId: z.string().uuid().optional(),
  skills:     z.array(z.object({ skillId: z.string().uuid(), isMustHave: z.boolean() })).optional(),
})

export async function roleRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/roles', H, async (req: any) =>
    roleService.list(req.query.status as RoleStatus | undefined))

  app.post('/roles', H, async (req: any, reply) => {
    const body = CreateRoleSchema.parse(req.body)
    return reply.status(201).send(await roleService.create(body))
  })

  app.get('/roles/:roleId', H, async (req: any) => roleService.getById(req.params.roleId))

  app.patch('/roles/:roleId', H, async (req: any) => {
    const body = z.object({
      title:      z.string().optional(),
      department: z.string().optional(),
      status:     z.nativeEnum(RoleStatus).optional(),
      templateId: z.string().uuid().optional(),
    }).parse(req.body)
    return roleService.update(req.params.roleId, body)
  })

  app.get('/roles/:roleId/skills', H, async (req: any) => roleService.listSkills(req.params.roleId))

  app.post('/roles/:roleId/skills', H, async (req: any, reply) => {
    const body = z.object({ skillId: z.string().uuid(), isMustHave: z.boolean().default(false) }).parse(req.body)
    return reply.status(201).send(await roleService.addSkill(req.params.roleId, body.skillId, body.isMustHave))
  })

  app.delete('/roles/:roleId/skills/:skillId', H, async (req: any, reply) => {
    await roleService.removeSkill(req.params.roleId, req.params.skillId)
    return reply.status(204).send()
  })
}
