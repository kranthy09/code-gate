# Build Phase 02 — Authentication

## Goal
Password-based login, JWT issuance (8h expiry), role guards.
Depends on: Phase 01 scaffold + Phase DB (Interviewer with `password` column).

---

## `src/routes/auth.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import bcrypt from 'bcrypt'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { config } from '../config'

const LoginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
})

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/login', async (req) => {
    const { email, password } = LoginSchema.parse(req.body)

    const interviewer = await prisma.interviewer.findUnique({ where: { email } })
    if (!interviewer || !interviewer.isActive) throw Errors.UNAUTHORIZED('Invalid credentials')

    const valid = await bcrypt.compare(password, interviewer.password)
    if (!valid) throw Errors.UNAUTHORIZED('Invalid credentials')

    const token = app.jwt.sign(
      { interviewerId: interviewer.id, role: interviewer.role },
      { expiresIn: config.jwtExpiresIn },
    )

    return { token, interviewer: { id: interviewer.id, name: interviewer.name, role: interviewer.role } }
  })
}
```

---

## Seed helper — `src/seed.ts`
Run once to create the first admin interviewer:

```ts
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function main() {
  const password = await bcrypt.hash('Admin@1234', 12)
  await prisma.interviewer.upsert({
    where: { email: 'admin@codegate.io' },
    update: {},
    create: {
      name:         'Admin',
      email:        'admin@codegate.io',
      password,
      role:         'HIRING_MANAGER',
      expertiseTags: [],
    },
  })
  console.log('Seed complete')
}

main().finally(() => prisma.$disconnect())
```

```bash
npx ts-node src/seed.ts
```

---

## Register in `src/app.ts`

```ts
import { authRoutes } from './routes/auth'
await app.register(authRoutes, { prefix: '/v1' })
```

---

## Role guard usage (in routes that need it)

```ts
// HIRING_MANAGER or BAR_RAISER only
const HM = { preHandler: [app.authenticate, app.requireRoles('HIRING_MANAGER', 'BAR_RAISER')] }

app.post('/applications/:id/reject', HM, async (req: any) => { ... })
```

---

## Acceptance Criteria
- `POST /v1/auth/login` with valid email + password returns JWT
- `POST /v1/auth/login` with wrong password → 401
- Decoded JWT contains `interviewerId`, `role`, and `exp` (8h from issue)
- Protected route without token → 401
- Protected route with expired token → 401
- Route with RECRUITER token calling HM-only endpoint → 403
