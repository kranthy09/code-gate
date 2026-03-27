"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.whiteboardService = exports.codeEditorService = exports.testCaseService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
const config_1 = require("../config");
// Piston language name map (simpler than Judge0 IDs)
const PISTON_LANG = {
    PYTHON: 'python3',
    JAVASCRIPT: 'javascript',
    TYPESCRIPT: 'javascript', // TypeScript not directly supported, use JavaScript
    JAVA: 'java',
    GO: 'go',
    CPP: 'cpp',
    C: 'c',
    RUST: 'rust',
    KOTLIN: 'kotlin',
    SWIFT: 'swift',
};
// ── Test Cases ────────────────────────────────────────────────
exports.testCaseService = {
    async list(questionId, includeHidden = false) {
        return prisma_1.prisma.testCase.findMany({
            where: { questionId, ...(includeHidden ? {} : { isHidden: false }) },
            orderBy: { orderIndex: 'asc' },
        });
    },
    async create(questionId, data) {
        const q = await prisma_1.prisma.questionBank.findUnique({ where: { id: questionId } });
        if (!q)
            throw app_error_1.Errors.NOT_FOUND('Question not found');
        return prisma_1.prisma.testCase.create({ data: { questionId, ...data } });
    },
    async delete(id, questionId) {
        const tc = await prisma_1.prisma.testCase.findFirst({ where: { id, questionId } });
        if (!tc)
            throw app_error_1.Errors.NOT_FOUND('Test case not found');
        await prisma_1.prisma.testCase.delete({ where: { id } });
    },
};
// ── Code Execution ────────────────────────────────────────────
exports.codeEditorService = {
    async submit(sessionId, data) {
        const session = await prisma_1.prisma.interviewSession.findUnique({
            where: { id: sessionId },
            include: { application: true },
        });
        if (!session)
            throw app_error_1.Errors.NOT_FOUND('Session not found');
        if (session.status === 'COMPLETED') {
            throw app_error_1.Errors.UNPROCESSABLE('SESSION_CLOSED', 'Session is already completed');
        }
        // candidateId always comes from the application, never from req.actor
        const candidateId = session.application.candidateId;
        const submission = await prisma_1.prisma.codeSubmission.create({
            data: {
                sessionId,
                questionId: data.questionId,
                candidateId,
                language: data.language,
                code: data.code,
                status: 'PENDING',
            },
        });
        const testCases = await exports.testCaseService.list(data.questionId, true); // include hidden
        if (testCases.length === 0) {
            const result = await this.runOnPiston(data.code, data.language, '');
            return prisma_1.prisma.codeSubmission.update({
                where: { id: submission.id },
                data: {
                    status: this.mapStatus(result.status.id),
                    executionResult: result,
                    executedAt: new Date(),
                },
            });
        }
        const runs = [];
        let allPassed = true;
        for (const tc of testCases) {
            const result = await this.runOnPiston(data.code, data.language, tc.input);
            const passed = result.stdout?.trim() === tc.expectedOutput.trim();
            if (!passed)
                allPassed = false;
            const run = await prisma_1.prisma.testCaseRun.create({
                data: {
                    submissionId: submission.id,
                    testCaseId: tc.id,
                    actualOutput: result.stdout ?? result.stderr,
                    passed,
                    runtimeMs: result.time ? Math.round(result.time * 1000) : null,
                    memoryKb: result.memory ?? null,
                },
            });
            runs.push(run);
        }
        const passedCount = runs.filter((r) => r.passed).length;
        return prisma_1.prisma.codeSubmission.update({
            where: { id: submission.id },
            data: {
                status: allPassed ? 'ACCEPTED' : 'WRONG_ANSWER',
                executionResult: {
                    passed_cases: passedCount,
                    total_cases: testCases.length,
                    runtime_ms: Math.max(...runs.map((r) => r.runtimeMs ?? 0)),
                },
                executedAt: new Date(),
            },
        });
    },
    async listSubmissions(sessionId) {
        return prisma_1.prisma.codeSubmission.findMany({
            where: { sessionId },
            include: { testRuns: true },
            orderBy: { submittedAt: 'desc' },
        });
    },
    async getSubmission(id, sessionId) {
        const sub = await prisma_1.prisma.codeSubmission.findFirst({
            where: { id, sessionId },
            include: { testRuns: { include: { testCase: true } } },
        });
        if (!sub)
            throw app_error_1.Errors.NOT_FOUND('Submission not found');
        return sub;
    },
    async runOnPiston(code, lang, stdin) {
        const pistonLang = PISTON_LANG[lang];
        // Piston v3 API (v2 endpoint): single request, immediate execution
        const res = await fetch(`${config_1.config.pistonUrl}/api/v2/execute`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                language: pistonLang,
                version: '*', // Use latest version
                files: [{ name: 'main', content: code }],
                stdin: stdin,
                args: [],
            }),
        });
        if (!res.ok)
            throw app_error_1.Errors.UNPROCESSABLE('PISTON_ERROR', 'Code execution service unavailable');
        const result = await res.json();
        // Map Piston v2 response to internal format for compatibility
        return {
            stdout: result.run?.stdout ?? '',
            stderr: result.run?.stderr ?? '',
            time: result.run?.runtime ?? 0,
            memory: null,
            status: { id: result.run?.code === 0 ? 3 : 4 }, // 3 = accepted, 4 = wrong answer
            exit_code: result.run?.code ?? 1,
        };
    },
    mapStatus(id) {
        // Piston exit codes:
        // 0 = successful execution
        // 124 = timeout
        // non-0 = error
        if (id === 0)
            return 'ACCEPTED';
        if (id === 124)
            return 'TIME_LIMIT';
        if (id > 0)
            return 'RUNTIME_ERROR';
        return 'WRONG_ANSWER';
    },
};
// ── Whiteboard ────────────────────────────────────────────────
exports.whiteboardService = {
    async get(sessionId) {
        return prisma_1.prisma.whiteboardSnapshot.findUnique({ where: { sessionId } })
            ?? { sessionId, canvasData: {}, savedAt: null };
    },
    async save(sessionId, canvasData) {
        const session = await prisma_1.prisma.interviewSession.findUnique({ where: { id: sessionId } });
        if (!session)
            throw app_error_1.Errors.NOT_FOUND('Session not found');
        if (session.status === 'COMPLETED') {
            throw app_error_1.Errors.UNPROCESSABLE('SESSION_CLOSED', 'Cannot modify whiteboard after session is completed');
        }
        return prisma_1.prisma.whiteboardSnapshot.upsert({
            where: { sessionId },
            create: { sessionId, canvasData },
            update: { canvasData, savedAt: new Date() },
        });
    },
};
//# sourceMappingURL=code-editor.service.js.map