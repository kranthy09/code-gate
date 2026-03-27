# Build Phase 10 — Code Editor Module

## Goal
Live code execution (Monaco + Judge0) and collaborative whiteboard (Excalidraw)
integrated into interview sessions via `stageId`/`sessionId`.

## Integration Points
- `Stage.stageTool = CODE_EDITOR`  → DSA / TECHNICAL_PHONE stages
- `Stage.stageTool = WHITEBOARD`   → SYSTEM_DESIGN stages
- `Stage.stageTool = NONE`         → BEHAVIORAL, SCREENING, etc.

---

## `src/services/code-editor.service.ts`

```ts
import { ProgrammingLanguage } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { config } from '../config'

// Judge0 language ID map
const JUDGE0_LANG: Record<ProgrammingLanguage, number> = {
  PYTHON:     71,
  JAVASCRIPT: 63,
  TYPESCRIPT: 74,
  JAVA:       62,
  GO:         60,
  CPP:        54,
  C:          50,
  RUST:       73,
  KOTLIN:     78,
  SWIFT:      83,
}

// ── Test Cases ────────────────────────────────────────────────

export const testCaseService = {
  async list(questionId: string, includeHidden = false) {
    return prisma.testCase.findMany({
      where: { questionId, ...(includeHidden ? {} : { isHidden: false }) },
      orderBy: { orderIndex: 'asc' },
    })
  },

  async create(questionId: string, data: {
    input: string; expectedOutput: string; isHidden?: boolean; orderIndex: number
  }) {
    const q = await prisma.questionBank.findUnique({ where: { id: questionId } })
    if (!q) throw Errors.NOT_FOUND('Question not found')
    return prisma.testCase.create({ data: { questionId, ...data } })
  },

  async delete(id: string, questionId: string) {
    const tc = await prisma.testCase.findFirst({ where: { id, questionId } })
    if (!tc) throw Errors.NOT_FOUND('Test case not found')
    await prisma.testCase.delete({ where: { id } })
  },
}

// ── Code Execution ────────────────────────────────────────────

export const codeEditorService = {
  async submit(sessionId: string, data: {
    questionId: string
    language:   ProgrammingLanguage
    code:       string
    // candidateId derived from session → application → candidateId (not from actor)
  }) {
    const session = await prisma.interviewSession.findUnique({
      where:   { id: sessionId },
      include: { application: true },
    })
    if (!session) throw Errors.NOT_FOUND('Session not found')
    if (session.status === 'COMPLETED') {
      throw Errors.UNPROCESSABLE('SESSION_CLOSED', 'Session is already completed')
    }

    // candidateId always comes from the application, never from req.actor
    const candidateId = session.application.candidateId

    const submission = await prisma.codeSubmission.create({
      data: {
        sessionId,
        questionId:  data.questionId,
        candidateId,
        language:    data.language,
        code:        data.code,
        status:      'PENDING',
      },
    })

    const testCases = await testCaseService.list(data.questionId, true) // include hidden

    if (testCases.length === 0) {
      const result = await this.runOnJudge0(data.code, data.language, '')
      return prisma.codeSubmission.update({
        where: { id: submission.id },
        data: {
          status:          this.mapStatus(result.status.id),
          executionResult: result,
          executedAt:      new Date(),
        },
      })
    }

    const runs: { passed: boolean; runtimeMs: number | null }[] = []
    let allPassed = true

    for (const tc of testCases) {
      const result = await this.runOnJudge0(data.code, data.language, tc.input)
      const passed = result.stdout?.trim() === tc.expectedOutput.trim()
      if (!passed) allPassed = false

      const run = await prisma.testCaseRun.create({
        data: {
          submissionId: submission.id,
          testCaseId:   tc.id,
          actualOutput: result.stdout ?? result.stderr,
          passed,
          runtimeMs:    result.time ? Math.round(result.time * 1000) : null,
          memoryKb:     result.memory ?? null,
        },
      })
      runs.push(run)
    }

    const passedCount = runs.filter((r) => r.passed).length
    return prisma.codeSubmission.update({
      where: { id: submission.id },
      data: {
        status:          allPassed ? 'ACCEPTED' : 'WRONG_ANSWER',
        executionResult: {
          passed_cases: passedCount,
          total_cases:  testCases.length,
          runtime_ms:   Math.max(...runs.map((r) => r.runtimeMs ?? 0)),
        },
        executedAt: new Date(),
      },
    })
  },

  async listSubmissions(sessionId: string) {
    return prisma.codeSubmission.findMany({
      where:   { sessionId },
      include: { testRuns: true },
      orderBy: { submittedAt: 'desc' },
    })
  },

  async getSubmission(id: string, sessionId: string) {
    const sub = await prisma.codeSubmission.findFirst({
      where:   { id, sessionId },
      include: { testRuns: { include: { testCase: true } } },
    })
    if (!sub) throw Errors.NOT_FOUND('Submission not found')
    return sub
  },

  async runOnJudge0(code: string, lang: ProgrammingLanguage, stdin: string) {
    const languageId = JUDGE0_LANG[lang]

    const submitRes = await fetch(`${config.judge0Url}/submissions?base64_encoded=false&wait=false`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ source_code: code, language_id: languageId, stdin }),
    })
    if (!submitRes.ok) throw Errors.UNPROCESSABLE('JUDGE0_ERROR', 'Code execution service unavailable')
    const { token } = await submitRes.json() as { token: string }

    // Poll for result (max 10s)
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 500))
      const res    = await fetch(`${config.judge0Url}/submissions/${token}?base64_encoded=false`)
      const result = await res.json() as any
      if (result.status.id > 2) return result // > 2 = not PENDING/PROCESSING
    }
    throw Errors.UNPROCESSABLE('TIMEOUT', 'Code execution timed out after 10s')
  },

  mapStatus(id: number): 'ACCEPTED' | 'WRONG_ANSWER' | 'RUNTIME_ERROR' | 'TIME_LIMIT' | 'COMPILE_ERROR' | 'PENDING' {
    if (id === 3)  return 'ACCEPTED'
    if (id === 4)  return 'WRONG_ANSWER'
    if (id === 5)  return 'TIME_LIMIT'
    if (id === 6)  return 'COMPILE_ERROR'
    if (id >= 7)   return 'RUNTIME_ERROR'
    return 'PENDING'
  },
}

// ── Whiteboard ────────────────────────────────────────────────

export const whiteboardService = {
  async get(sessionId: string) {
    return prisma.whiteboardSnapshot.findUnique({ where: { sessionId } })
      ?? { sessionId, canvasData: {}, savedAt: null }
  },

  async save(sessionId: string, canvasData: object) {
    const session = await prisma.interviewSession.findUnique({ where: { id: sessionId } })
    if (!session) throw Errors.NOT_FOUND('Session not found')
    if (session.status === 'COMPLETED') {
      throw Errors.UNPROCESSABLE('SESSION_CLOSED', 'Cannot modify whiteboard after session is completed')
    }
    return prisma.whiteboardSnapshot.upsert({
      where:  { sessionId },
      create: { sessionId, canvasData },
      update: { canvasData, savedAt: new Date() },
    })
  },
}
```

---

## `src/routes/code-editor.ts`

```ts
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { ProgrammingLanguage } from '@prisma/client'
import { codeEditorService, testCaseService, whiteboardService } from '../services/code-editor.service'

export async function codeEditorRoutes(app: FastifyInstance) {
  const H  = { preHandler: [app.authenticate] }
  const HM = { preHandler: [app.authenticate, app.requireRoles('HIRING_MANAGER', 'BAR_RAISER')] }

  // Test cases (hidden visible only to HM/BR)
  app.get('/stages/:stageId/questions/:questionId/test-cases', H, async (req: any) => {
    const includeHidden = ['HIRING_MANAGER', 'BAR_RAISER'].includes(req.actor.role)
    return testCaseService.list(req.params.questionId, includeHidden)
  })

  app.post('/stages/:stageId/questions/:questionId/test-cases', HM, async (req: any, reply) => {
    const body = z.object({
      input:          z.string(),
      expectedOutput: z.string(),
      isHidden:       z.boolean().default(false),
      orderIndex:     z.number().int().min(0),
    }).parse(req.body)
    return reply.status(201).send(await testCaseService.create(req.params.questionId, body))
  })

  app.delete('/stages/:stageId/questions/:questionId/test-cases/:testCaseId', HM, async (req: any, reply) => {
    await testCaseService.delete(req.params.testCaseId, req.params.questionId)
    return reply.status(204).send()
  })

  // Code submissions
  app.post('/sessions/:sessionId/code-submissions', H, async (req: any, reply) => {
    const body = z.object({
      questionId: z.string().uuid(),
      language:   z.nativeEnum(ProgrammingLanguage),
      code:       z.string().min(1),
    }).parse(req.body)
    return reply.status(201).send(await codeEditorService.submit(req.params.sessionId, body))
  })

  app.get('/sessions/:sessionId/code-submissions', H, async (req: any) =>
    codeEditorService.listSubmissions(req.params.sessionId))

  app.get('/sessions/:sessionId/code-submissions/:submissionId', H, async (req: any) =>
    codeEditorService.getSubmission(req.params.submissionId, req.params.sessionId))

  // Whiteboard
  app.get('/sessions/:sessionId/whiteboard', H, async (req: any) =>
    whiteboardService.get(req.params.sessionId))

  app.put('/sessions/:sessionId/whiteboard', H, async (req: any) => {
    const { canvas_data } = z.object({ canvas_data: z.record(z.unknown()) }).parse(req.body)
    return whiteboardService.save(req.params.sessionId, canvas_data)
  })
}
```

---

## Register in `src/app.ts`
```ts
import { codeEditorRoutes } from './routes/code-editor'
await app.register(codeEditorRoutes, { prefix: '/v1' })
```

---

## Judge0 Local Setup
```yaml
# docker-compose.judge0.yml
services:
  judge0-server:
    image: judge0/judge0:1.13.1
    ports: ["2358:2358"]
    environment:
      REDIS_URL: redis://redis:6379
      DATABASE_URL: postgres://judge0:judge0@db:5432/judge0
  judge0-workers:
    image: judge0/judge0:1.13.1
    command: ["./scripts/workers"]
    environment:
      REDIS_URL: redis://redis:6379
      DATABASE_URL: postgres://judge0:judge0@db:5432/judge0
```

## Frontend Integration Notes

### Stage-to-tool routing
```ts
const TOOL_MAP: Record<string, string> = {
  DSA:             'CODE_EDITOR',
  TECHNICAL_PHONE: 'CODE_EDITOR',
  SYSTEM_DESIGN:   'WHITEBOARD',
  TAKE_HOME:       'TAKE_HOME_UPLOAD',
  // rest → NONE
}
const tool = stage.stageTool !== 'NONE' ? stage.stageTool : (TOOL_MAP[stage.type] ?? 'NONE')
```

### Monaco Editor (CODE_EDITOR stages)
```tsx
import Editor from '@monaco-editor/react'
<Editor height="500px" language={lang.toLowerCase()} value={code} onChange={setCode}
  options={{ minimap: { enabled: false }, fontSize: 14 }} />
```
- Language selector maps to `ProgrammingLanguage` enum
- Run button calls `POST /sessions/:id/code-submissions`
- Poll result; show per-test-case pass/fail table

### Excalidraw (WHITEBOARD stages)
```tsx
import { Excalidraw } from '@excalidraw/excalidraw'
<Excalidraw
  initialData={{ elements: snapshot.canvasData?.elements ?? [] }}
  onChange={(elements) => debounce(() => putWhiteboard(elements), 2000)()}
/>
```
- Autosave debounced 2s → `PUT /sessions/:id/whiteboard`
- On session complete, whiteboard is frozen (PUT will return 422)

---

## Acceptance Criteria
- `CodeSubmission.candidateId` is derived from `session.application.candidateId`, never from `req.actor`
- Hidden test cases not returned to INTERVIEWER/RECRUITER roles
- Only HM/BR can create or delete test cases
- ACCEPTED only when all test cases pass
- Submit after session COMPLETED → 422 SESSION_CLOSED
- Whiteboard PUT after session COMPLETED → 422 SESSION_CLOSED
- Whiteboard upsert — multiple saves don't create duplicate rows
