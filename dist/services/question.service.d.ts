import { Difficulty } from '@prisma/client';
export declare const questionService: {
    list(stageId: string, includeInactive?: boolean): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        stageId: string;
        question: string;
        difficulty: Difficulty;
        category: string;
        expectedSignals: string[];
        isActive: boolean;
    }, unknown> & {})[]>;
    create(stageId: string, data: {
        question: string;
        difficulty: Difficulty;
        category: string;
        expectedSignals: string[];
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        stageId: string;
        question: string;
        difficulty: Difficulty;
        category: string;
        expectedSignals: string[];
        isActive: boolean;
    }, unknown> & {}>;
    softDelete(id: string, stageId: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        stageId: string;
        question: string;
        difficulty: Difficulty;
        category: string;
        expectedSignals: string[];
        isActive: boolean;
    }, unknown> & {}>;
    selectForSession(stageId: string, candidateId: string, distribution?: {
        EASY?: number;
        MEDIUM?: number;
        HARD?: number;
    }): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        stageId: string;
        question: string;
        difficulty: Difficulty;
        category: string;
        expectedSignals: string[];
        isActive: boolean;
    }, unknown> & {})[]>;
};
//# sourceMappingURL=question.service.d.ts.map