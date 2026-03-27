import { ProgrammingLanguage } from '@prisma/client'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { config } from '../config'

// Piston language name map (simpler than Judge0 IDs)
const PISTON_LANG: Record<ProgrammingLanguage, string> = {
  PYTHON:     'python3',
  JAVASCRIPT: 'javascript',
  TYPESCRIPT: 'javascript',  // TypeScript not directly supported, use JavaScript
  JAVA:       'java',
  GO:         'go',
  CPP:        'cpp',
  C:          'c',
  RUST:       'rust',
  KOTLIN:     'kotlin',
  SWIFT:      'swift',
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
    const pistonLang = PISTON_LANG[lang]

    // Piston API: single request, immediate execution (no polling needed)
    const res = await fetch(`${config.judge0Url}/api/v1/execute`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        language: pistonLang,
        source:   code,
        stdin:    stdin,
        args:     [],
      }),
    })

    if (!res.ok) throw Errors.UNPROCESSABLE('JUDGE0_ERROR', 'Code execution service unavailable')

    const result = await res.json() as any

    // Map Piston response to Judge0-like format for compatibility
    return {
      stdout:     result.run.stdout,
      stderr:     result.run.stderr,
      time:       result.run.runtime ?? 0,
      memory:     null,
      status:     { id: result.run.code === 0 ? 3 : 4 }, // 3 = accepted, 4 = wrong answer
      exit_code:  result.run.code,
    }
  },

  mapStatus(id: number): 'ACCEPTED' | 'WRONG_ANSWER' | 'RUNTIME_ERROR' | 'TIME_LIMIT' | 'COMPILE_ERROR' | 'PENDING' {
    // Piston exit codes:
    // 0 = successful execution
    // 124 = timeout
    // non-0 = error
    if (id === 0)   return 'ACCEPTED'
    if (id === 124) return 'TIME_LIMIT'
    if (id > 0)     return 'RUNTIME_ERROR'
    return 'WRONG_ANSWER'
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
