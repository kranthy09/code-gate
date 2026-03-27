export declare const evaluationService: {
    list(sessionId: string): Promise<({
        question: import("@prisma/client/runtime").GetResult<{
            id: string;
            stageId: string;
            question: string;
            difficulty: import(".prisma/client").Difficulty;
            category: string;
            expectedSignals: string[];
            isActive: boolean;
        }, unknown> & {};
        interviewer: {
            id: string;
            name: string;
        };
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        questionId: string;
        interviewerId: string;
        score: number;
        notes: string | null;
        signalsObserved: string[];
        createdAt: Date;
    }, unknown> & {})[]>;
    create(sessionId: string, interviewerId: string, data: {
        questionId: string;
        score: number;
        notes?: string;
        signalsObserved?: string[];
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        questionId: string;
        interviewerId: string;
        score: number;
        notes: string | null;
        signalsObserved: string[];
        createdAt: Date;
    }, unknown> & {}>;
    update(id: string, sessionId: string, data: Partial<{
        score: number;
        notes: string;
        signalsObserved: string[];
    }>): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        questionId: string;
        interviewerId: string;
        score: number;
        notes: string | null;
        signalsObserved: string[];
        createdAt: Date;
    }, unknown> & {}>;
    maybeMarkSubmitted(sessionId: string, interviewerId: string): Promise<void>;
};
//# sourceMappingURL=evaluation.service.d.ts.map