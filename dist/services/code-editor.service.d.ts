import { ProgrammingLanguage } from '@prisma/client';
export declare const testCaseService: {
    list(questionId: string, includeHidden?: boolean): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        questionId: string;
        input: string;
        expectedOutput: string;
        isHidden: boolean;
        orderIndex: number;
    }, unknown> & {})[]>;
    create(questionId: string, data: {
        input: string;
        expectedOutput: string;
        isHidden?: boolean;
        orderIndex: number;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        questionId: string;
        input: string;
        expectedOutput: string;
        isHidden: boolean;
        orderIndex: number;
    }, unknown> & {}>;
    delete(id: string, questionId: string): Promise<void>;
};
export declare const codeEditorService: {
    submit(sessionId: string, data: {
        questionId: string;
        language: ProgrammingLanguage;
        code: string;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        questionId: string;
        candidateId: string;
        language: ProgrammingLanguage;
        code: string;
        status: import(".prisma/client").CodeSubmissionStatus;
        executionResult: import(".prisma/client").Prisma.JsonValue | null;
        submittedAt: Date;
        executedAt: Date | null;
    }, unknown> & {}>;
    listSubmissions(sessionId: string): Promise<({
        testRuns: (import("@prisma/client/runtime").GetResult<{
            id: string;
            submissionId: string;
            testCaseId: string;
            actualOutput: string | null;
            passed: boolean;
            runtimeMs: number | null;
            memoryKb: number | null;
        }, unknown> & {})[];
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        questionId: string;
        candidateId: string;
        language: ProgrammingLanguage;
        code: string;
        status: import(".prisma/client").CodeSubmissionStatus;
        executionResult: import(".prisma/client").Prisma.JsonValue | null;
        submittedAt: Date;
        executedAt: Date | null;
    }, unknown> & {})[]>;
    getSubmission(id: string, sessionId: string): Promise<{
        testRuns: ({
            testCase: import("@prisma/client/runtime").GetResult<{
                id: string;
                questionId: string;
                input: string;
                expectedOutput: string;
                isHidden: boolean;
                orderIndex: number;
            }, unknown> & {};
        } & import("@prisma/client/runtime").GetResult<{
            id: string;
            submissionId: string;
            testCaseId: string;
            actualOutput: string | null;
            passed: boolean;
            runtimeMs: number | null;
            memoryKb: number | null;
        }, unknown> & {})[];
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        questionId: string;
        candidateId: string;
        language: ProgrammingLanguage;
        code: string;
        status: import(".prisma/client").CodeSubmissionStatus;
        executionResult: import(".prisma/client").Prisma.JsonValue | null;
        submittedAt: Date;
        executedAt: Date | null;
    }, unknown> & {}>;
    runOnJudge0(code: string, lang: ProgrammingLanguage, stdin: string): Promise<{
        stdout: any;
        stderr: any;
        time: any;
        memory: null;
        status: {
            id: number;
        };
        exit_code: any;
    }>;
    mapStatus(id: number): "ACCEPTED" | "WRONG_ANSWER" | "RUNTIME_ERROR" | "TIME_LIMIT" | "COMPILE_ERROR" | "PENDING";
};
export declare const whiteboardService: {
    get(sessionId: string): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        canvasData: import(".prisma/client").Prisma.JsonValue;
        savedAt: Date;
    }, unknown> & {}) | null>;
    save(sessionId: string, canvasData: object): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        canvasData: import(".prisma/client").Prisma.JsonValue;
        savedAt: Date;
    }, unknown> & {}>;
};
//# sourceMappingURL=code-editor.service.d.ts.map