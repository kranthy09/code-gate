# Build Phase 01 — Project Scaffold

## Goal
Runnable Fastify server: config, error handling, health check, Swagger, folder structure.

---

## Step 1 — Init

```bash
mkdir codegate && cd codegate
npm init -y
npm install fastify @fastify/jwt @fastify/swagger @fastify/swagger-ui \
  @prisma/client bullmq ioredis zod pino pino-pretty bcrypt
npm install -D prisma typescript ts-node vitest supertest \
  @types/node @types/bcrypt zod-to-json-schema
npx tsc --init
npx prisma init
```

---

## Step 2 — Folder Structure

```
codegate/
├── prisma/schema.prisma
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config.ts
│   ├── plugins/
│   │   ├── auth.ts
│   │   └── swagger.ts
│   ├── routes/
│   │   ├── health.ts
│   │   ├── auth.ts
│   │   ├── skills.ts
│   │   ├── roles.ts
│   │   ├── templates.ts
│   │   ├── questions.ts
│   │   ├── interviewers.ts
│   │   ├── candidates.ts
│   │   ├── applications.ts
│   │   ├── sessions.ts
│   │   ├── takehome.ts
│   │   ├── scorecards.ts
│   │   ├── communications.ts
│   │   └── code-editor.ts
│   ├── services/
│   │   ├── skill.service.ts
│   │   ├── role.service.ts
│   │   ├── template.service.ts
│   │   ├── question.service.ts
│   │   ├── interviewer.service.ts
│   │   ├── candidate.service.ts
│   │   ├── application.service.ts
│   │   ├── session.service.ts
│   │   ├── evaluation.service.ts
│   │   ├── decision.service.ts
│   │   ├── takehome.service.ts
│   │   ├── scorecard.service.ts
│   │   ├── notification.service.ts
│   │   └── code-editor.service.ts
│   ├── repositories/
│   │   └── prisma.ts
│   ├── queues/
│   │   ├── notification.queue.ts
│   │   └── workers/
│   │       └── notification.worker.ts
│   └── errors/
│       ├── app-error.ts
│       └── error-handler.ts
└── tests/
    └── integration.test.ts
```

---

## Step 3 — Files to Write

### `.env`
```env
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/codegate
JWT_SECRET=change-this-to-a-random-256bit-secret-before-production
JWT_EXPIRES_IN=8h
REDIS_URL=redis://localhost:6379
JUDGE0_URL=http://localhost:2358
NODE_ENV=development
```

### `src/config.ts`
```ts
export const config = {
  port:        Number(process.env.PORT ?? 3000),
  jwtSecret:   process.env.JWT_SECRET!,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  databaseUrl: process.env.DATABASE_URL!,
  redisUrl:    process.env.REDIS_URL!,
  judge0Url:   process.env.JUDGE0_URL ?? 'http://localhost:2358',
  nodeEnv:     process.env.NODE_ENV ?? 'development',
}
```

### `src/errors/app-error.ts`
```ts
export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly message: string,
    public readonly statusCode: number = 400,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const Errors = {
  NOT_FOUND:    (msg = 'Resource not found') => new AppError('NOT_FOUND', msg, 404),
  CONFLICT:     (msg: string)                => new AppError('CONFLICT', msg, 409),
  FORBIDDEN:    (msg = 'Forbidden')          => new AppError('FORBIDDEN', msg, 403),
  UNAUTHORIZED: (msg = 'Unauthorized')       => new AppError('UNAUTHORIZED', msg, 401),
  UNPROCESSABLE:(code: string, msg: string)  => new AppError(code, msg, 422),
}
```

### `src/errors/error-handler.ts`
```ts
import { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { AppError } from './app-error'

export function errorHandler(
  error: FastifyError | AppError | Error,
  _req: FastifyRequest,
  reply: FastifyReply,
) {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      code: error.code,
      message: error.message,
      details: error.details ?? null,
    })
  }
  if ('statusCode' in error && error.statusCode === 400) {
    return reply.status(400).send({ code: 'VALIDATION_ERROR', message: error.message })
  }
  console.error(error)
  return reply.status(500).send({ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' })
}
```

### `src/repositories/prisma.ts`
```ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
```

### `src/plugins/auth.ts`
```ts
import fp from 'fastify-plugin'
import fastifyJwt from '@fastify/jwt'
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { config } from '../config'
import { Errors } from '../errors/app-error'

export interface JwtPayload {
  interviewerId: string
  role: 'INTERVIEWER' | 'HIRING_MANAGER' | 'RECRUITER' | 'BAR_RAISER'
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>
    requireRoles:  (...roles: JwtPayload['role'][]) => (req: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
  interface FastifyRequest {
    actor: JwtPayload
  }
}

export default fp(async (app: FastifyInstance) => {
  app.register(fastifyJwt, { secret: config.jwtSecret })

  app.decorate('authenticate', async (req: FastifyRequest, _reply: FastifyReply) => {
    try {
      await req.jwtVerify()
      req.actor = req.user as JwtPayload
    } catch {
      throw Errors.UNAUTHORIZED()
    }
  })

  app.decorate('requireRoles', (...roles: JwtPayload['role'][]) => {
    return async (req: FastifyRequest, _reply: FastifyReply) => {
      if (!req.actor) throw Errors.UNAUTHORIZED()
      if (!roles.includes(req.actor.role)) throw Errors.FORBIDDEN()
    }
  })
})
```

### `src/plugins/swagger.ts`
```ts
import fp from 'fastify-plugin'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'

export default fp(async (app) => {
  app.register(swagger, {
    openapi: {
      info: { title: 'CodeGate API', version: '1.0.0' },
      components: {
        securitySchemes: {
          BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
  })
  app.register(swaggerUi, { routePrefix: '/docs' })
})
```

### `src/routes/health.ts`
```ts
import { FastifyInstance } from 'fastify'

export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))
}
```

### `src/app.ts` (initial — routes added in later phases)
```ts
import Fastify from 'fastify'
import { errorHandler } from './errors/error-handler'
import authPlugin from './plugins/auth'
import swaggerPlugin from './plugins/swagger'
import { healthRoutes } from './routes/health'

export async function buildApp() {
  const app = Fastify({ logger: true })

  app.setErrorHandler(errorHandler)
  await app.register(authPlugin)
  await app.register(swaggerPlugin)
  await app.register(healthRoutes)

  // Routes added per phase:
  // await app.register(import('./routes/auth').then(m => m.authRoutes), { prefix: '/v1' })
  // ...

  return app
}
```

### `src/server.ts`
```ts
import { buildApp } from './app'
import { config } from './config'

async function start() {
  const app = await buildApp()
  await app.listen({ port: config.port, host: '0.0.0.0' })
}

start().catch((err) => { console.error(err); process.exit(1) })
```

### `package.json` scripts
```json
{
  "scripts": {
    "dev": "ts-node src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "test": "vitest run",
    "db:migrate": "prisma migrate dev",
    "db:generate": "prisma generate",
    "db:studio": "prisma studio"
  }
}
```

---

## Acceptance Criteria
- `npm run dev` starts without errors on port 3000
- `GET /health` → `{ status: 'ok', timestamp: "..." }`
- `GET /docs` renders Swagger UI
- Any request to a protected route without JWT → 401
