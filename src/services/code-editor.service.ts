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
      const result = await this.runOnPiston(data.code, data.language, '')
      return prisma.codeSubmission.update({
        where: { id: submission.id },
        data: {
          status:          result.is_compile_error ? 'COMPILE_ERROR' : this.mapStatus(result.exit_code),
          executionResult: result,
          executedAt:      new Date(),
        },
      })
    }

    const runs: { passed: boolean; runtimeMs: number | null }[] = []
    let allPassed = true
    let compileErrorStderr: string | null = null

    for (const tc of testCases) {
      const result = await this.runOnPiston(data.code, data.language, tc.input)

      if (result.is_compile_error) {
        compileErrorStderr = result.stderr
        allPassed = false
        await prisma.testCaseRun.create({
          data: {
            submissionId: submission.id,
            testCaseId:   tc.id,
            actualOutput: result.stderr,
            passed:       false,
            runtimeMs:    null,
            memoryKb:     null,
          },
        })
        runs.push({ passed: false, runtimeMs: null })
        break  // compile error is deterministic — no need to run remaining cases
      }

      const passed = result.stdout?.trim() === tc.expectedOutput.trim()
      if (!passed) allPassed = false

      const run = await prisma.testCaseRun.create({
        data: {
          submissionId: submission.id,
          testCaseId:   tc.id,
          actualOutput: result.stdout ?? result.stderr,
          passed,
          runtimeMs:    result.time > 0 ? Math.round(result.time) : null,
          memoryKb:     null,
        },
      })
      runs.push(run)
    }

    const passedCount = runs.filter((r) => r.passed).length
    return prisma.codeSubmission.update({
      where: { id: submission.id },
      data: {
        status: compileErrorStderr != null
          ? 'COMPILE_ERROR'
          : allPassed ? 'ACCEPTED' : 'WRONG_ANSWER',
        executionResult: compileErrorStderr != null
          ? { stderr: compileErrorStderr }
          : {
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

  async runOnPiston(code: string, lang: ProgrammingLanguage, stdin: string) {
    const pistonLang = PISTON_LANG[lang]

    const startMs = Date.now()
    const res = await fetch(`${config.pistonUrl}/api/v2/execute`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        language: pistonLang,
        version:  '*',
        files:    [{ name: 'main', content: code }],
        stdin:    stdin,
        args:     [],
      }),
    })
    const elapsedMs = Date.now() - startMs

    if (!res.ok) throw Errors.UNPROCESSABLE('PISTON_ERROR', 'Code execution service unavailable')

    const result = await res.json() as any

    // Compile stage failed (Java, Go, C/C++, Rust, Kotlin, Swift)
    if (result.compile != null && result.compile.code !== 0) {
      return {
        stdout:           '',
        stderr:           result.compile.stderr ?? result.compile.output ?? '',
        time:             elapsedMs,
        exit_code:        result.compile.code ?? 1,
        is_compile_error: true,
      }
    }

    return {
      stdout:           result.run?.stdout ?? '',
      stderr:           result.run?.stderr ?? '',
      time:             elapsedMs,
      exit_code:        result.run?.code ?? 1,
      is_compile_error: false,
    }
  },

  mapStatus(exitCode: number): 'ACCEPTED' | 'WRONG_ANSWER' | 'RUNTIME_ERROR' | 'TIME_LIMIT' | 'COMPILE_ERROR' | 'PENDING' {
    if (exitCode === 0)   return 'ACCEPTED'
    if (exitCode === 124) return 'TIME_LIMIT'
    if (exitCode > 0)     return 'RUNTIME_ERROR'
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
