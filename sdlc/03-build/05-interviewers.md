# Build Phase 05 — Interviewers

## Goal
Interviewer CRUD with password, availability check, and skill-match suggestion algorithm.

---

## `src/services/interviewer.service.ts`

```ts
import { InterviewerRole } from '@prisma/client'
import bcrypt from 'bcrypt'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'

export const interviewerService = {
  async list(expertise?: string) {
    return prisma.interviewer.findMany({
      where: {
        isActive: true,
        ...(expertise ? { expertiseTags: { has: expertise } } : {}),
      },
      select: { id: true, name: true, email: true, role: true, expertiseTags: true, isActive: true },
    })
  },

  async create(data: { name: string; email: string; password: string; role: InterviewerRole; expertiseTags?: string[] }) {
    const exists = await prisma.interviewer.findUnique({ where: { email: data.email } })
    if (exists) throw Errors.CONFLICT('Interviewer with this email already exists')
    const hashed = await bcrypt.hash(data.password, 12)
    return prisma.interviewer.create({
      data: { ...data, password: hashed, expertiseTags: data.expertiseTags ?? [] },
      select: { id: true, name: true, email: true, role: true, expertiseTags: true, isActive: true },
    })
  },

  async getById(id: string) {
    const i = await prisma.interviewer.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true, expertiseTags: true, isActive: true },
    })
    if (!i) throw Errors.NOT_FOUND('Interviewer not found')
    return i
  },

  async update(id: string, data: Partial<{ expertiseTags: string[]; role: InterviewerRole; isActive: boolean }>) {
    await this.getById(id)
    return prisma.interviewer.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, role: true, expertiseTags: true, isActive: true },
    })
  },

  async getAvailability(id: string, from: Date, to: Date) {
    const sessions = await prisma.interviewSession.findMany({
      where: {
        panel: { some: { interviewerId: id } },
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
        scheduledAt: { gte: from, lte: to },
      },
      include: { stage: { select: { durationMins: true } } },
    })
    const bookedSlots = sessions.map((s) => ({
      from: s.scheduledAt,
      to:   new Date(s.scheduledAt.getTime() + s.stage.durationMins * 60_000),
    }))
    return { interviewerId: id, bookedSlots }
  },

  // Check if a specific slot is free (checks ALL overlapping sessions, not just one)
  async isAvailableAt(id: string, scheduledAt: Date, durationMins: number): Promise<boolean> {
    const slotEnd = new Date(scheduledAt.getTime() + durationMins * 60_000)

    const conflicts = await prisma.interviewSession.findMany({
      where: {
        panel: { some: { interviewerId: id } },
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
        scheduledAt: { lt: slotEnd },
      },
      include: { stage: { select: { durationMins: true } } },
    })

    for (const conflict of conflicts) {
      const conflictEnd = new Date(conflict.scheduledAt.getTime() + conflict.stage.durationMins * 60_000)
      if (conflictEnd > scheduledAt) return false // overlap
    }
    return true
  },

  async suggest(data: { stageId: string; scheduledAt: Date; durationMins: number; candidateId?: string }) {
    const all = await prisma.interviewer.findMany({ where: { isActive: true } })
    const stageSkills = await prisma.stageSkill.findMany({
      where: { stageId: data.stageId }, include: { skill: true },
    })
    const requiredTags = stageSkills.map((ss) => ss.skill.name.toLowerCase())

    const priorIds = data.candidateId
      ? (await prisma.sessionPanel.findMany({
          where: { session: { application: { candidateId: data.candidateId } } },
          select: { interviewerId: true },
        })).map((p) => p.interviewerId)
      : []
    const priorSet = new Set(priorIds)

    const results = []
    for (const interviewer of all) {
      const available = await this.isAvailableAt(interviewer.id, data.scheduledAt, data.durationMins)
      const tags = interviewer.expertiseTags.map((t) => t.toLowerCase())
      const overlap = requiredTags.filter((t) => tags.includes(t)).length
      const matchScore = requiredTags.length > 0 ? overlap / requiredTags.length : 0

      results.push({ interviewer, matchScore, hasConflict: !available, interviewedCandidateBefore: priorSet.has(interviewer.id) })
    }

    return results
      .filter((s) => !s.hasConflict && !s.interviewedCandidateBefore)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 5)
  },
}
```

---

## `src/routes/interviewers.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { InterviewerRole } from '@prisma/client'
import { interviewerService } from '../services/interviewer.service'

const CreateSchema = z.object({
  name:          z.string().min(1),
  email:         z.string().email(),
  password:      z.string().min(8),
  role:          z.nativeEnum(InterviewerRole),
  expertiseTags: z.array(z.string()).optional(),
})

const UpdateSchema = z.object({
  expertiseTags: z.array(z.string()).optional(),
  role:          z.nativeEnum(InterviewerRole).optional(),
  isActive:      z.boolean().optional(),
})

const SuggestSchema = z.object({
  stageId:      z.string().uuid(),
  scheduledAt:  z.string().datetime(),
  durationMins: z.number().int().positive(),
  candidateId:  z.string().uuid().optional(),
})

export async function interviewerRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  app.get('/interviewers', H, async (req: any) =>
    interviewerService.list(req.query.expertise))

  app.post('/interviewers', H, async (req: any, reply) => {
    const body = CreateSchema.parse(req.body)
    return reply.status(201).send(await interviewerService.create(body))
  })

  app.get('/interviewers/:interviewerId', H, async (req: any) =>
    interviewerService.getById(req.params.interviewerId))

  app.patch('/interviewers/:interviewerId', H, async (req: any) => {
    const body = UpdateSchema.parse(req.body)
    return interviewerService.update(req.params.interviewerId, body)
  })

  app.get('/interviewers/:interviewerId/availability', H, async (req: any) => {
    const { from, to } = z.object({ from: z.string().datetime(), to: z.string().datetime() }).parse(req.query)
    return interviewerService.getAvailability(req.params.interviewerId, new Date(from), new Date(to))
  })

  app.post('/interviewers/suggest', H, async (req: any) => {
    const body = SuggestSchema.parse(req.body)
    return interviewerService.suggest({ ...body, scheduledAt: new Date(body.scheduledAt) })
  })
}
```

---

## Register in `src/app.ts`
```ts
import { interviewerRoutes } from './routes/interviewers'
await app.register(interviewerRoutes, { prefix: '/v1' })
```

---

## Acceptance Criteria
- Password never returned in any response (use `select` to exclude it)
- Duplicate email → 409
- `suggest` excludes interviewers with time conflicts
- `suggest` excludes interviewers who previously interviewed the candidate
- `isAvailableAt` checks ALL overlapping sessions (not just `findFirst`)
- Availability query `from`/`to` validated as ISO datetime strings
