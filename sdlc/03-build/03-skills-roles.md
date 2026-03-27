# Build Phase 03 — Skills & Roles

## Goal
Full CRUD for Skills and Roles with skill tagging.

---

## `src/services/skill.service.ts`

```ts
import { SkillDomain } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const skillService = {
  async list(domain?: SkillDomain) {
    return prisma.skill.findMany({
      where: domain ? { domain } : {},
      orderBy: { name: 'asc' },
    })
  },

  async create(data: { name: string; domain: SkillDomain }) {
    const exists = await prisma.skill.findUnique({ where: { name: data.name } })
    if (exists) throw Errors.CONFLICT(`Skill '${data.name}' already exists`)
    return prisma.skill.create({ data })
  },

  async getById(id: string) {
    const skill = await prisma.skill.findUnique({ where: { id } })
    if (!skill) throw Errors.NOT_FOUND('Skill not found')
    return skill
  },

  async delete(id: string) {
    await this.getById(id)
    const usedInStage = await prisma.stageSkill.findFirst({ where: { skillId: id } })
    const usedInRole  = await prisma.roleSkill.findFirst({ where: { skillId: id } })
    if (usedInStage || usedInRole) {
      throw Errors.CONFLICT('Skill is in use by stages or roles. Remove references first.')
    }
    return prisma.skill.delete({ where: { id } })
  },
}
```

---

## `src/services/role.service.ts`

```ts
import { RoleLevel, RoleStatus } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const roleService = {
  async list(status?: RoleStatus) {
    return prisma.role.findMany({
      where: status ? { status } : {},
      include: { skills: { include: { skill: true } }, template: true },
      orderBy: { createdAt: 'desc' },
    })
  },

  async create(data: {
    title: string; department: string; level: RoleLevel
    templateId?: string; skills?: { skillId: string; isMustHave: boolean }[]
  }) {
    return prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: { title: data.title, department: data.department, level: data.level, templateId: data.templateId },
      })
      if (data.skills?.length) {
        await tx.roleSkill.createMany({
          data: data.skills.map((s) => ({ roleId: role.id, skillId: s.skillId, isMustHave: s.isMustHave })),
        })
      }
      return role
    })
  },

  async getById(id: string) {
    const role = await prisma.role.findUnique({
      where: { id },
      include: { skills: { include: { skill: true } }, template: true },
    })
    if (!role) throw Errors.NOT_FOUND('Role not found')
    return role
  },

  async update(id: string, data: Partial<{ title: string; department: string; status: RoleStatus; templateId: string }>) {
    await this.getById(id)
    return prisma.role.update({ where: { id }, data })
  },

  async addSkill(roleId: string, skillId: string, isMustHave = false) {
    const exists = await prisma.roleSkill.findUnique({ where: { roleId_skillId: { roleId, skillId } } })
    if (exists) throw Errors.CONFLICT('Skill already attached to this role')
    return prisma.roleSkill.create({ data: { roleId, skillId, isMustHave } })
  },

  async removeSkill(roleId: string, skillId: string) {
    const exists = await prisma.roleSkill.findUnique({ where: { roleId_skillId: { roleId, skillId } } })
    if (!exists) throw Errors.NOT_FOUND('RoleSkill not found')
    return prisma.roleSkill.delete({ where: { roleId_skillId: { roleId, skillId } } })
  },

  async listSkills(roleId: string) {
    return prisma.roleSkill.findMany({ where: { roleId }, include: { skill: true } })
  },
}
```

---

## `src/routes/skills.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { SkillDomain } from '@prisma/client'
import { skillService } from '../services/skill.service'

export async function skillRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/skills', H, async (req: any) =>
    skillService.list(req.query.domain as SkillDomain | undefined))

  app.post('/skills', H, async (req: any, reply) => {
    const body = z.object({ name: z.string().min(1), domain: z.nativeEnum(SkillDomain) }).parse(req.body)
    return reply.status(201).send(await skillService.create(body))
  })

  app.get('/skills/:skillId', H, async (req: any) => skillService.getById(req.params.skillId))

  app.delete('/skills/:skillId', H, async (req: any, reply) => {
    await skillService.delete(req.params.skillId)
    return reply.status(204).send()
  })
}
```

---

## `src/routes/roles.ts`

```ts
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
```

---

## Register in `src/app.ts`
```ts
import { skillRoutes } from './routes/skills'
import { roleRoutes }  from './routes/roles'
await app.register(skillRoutes, { prefix: '/v1' })
await app.register(roleRoutes,  { prefix: '/v1' })
```

---

## Acceptance Criteria
- Duplicate skill name → 409
- Delete skill in use by a stage/role → 409
- `POST /v1/roles` with valid templateId creates role with skill tags
- `PATCH /v1/roles/:id` with `status: 'CLOSED'` updates correctly
