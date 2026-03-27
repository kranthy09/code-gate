import { Verdict } from '@prisma/client';
export declare const decisionService: {
    list(sessionId: string): Promise<({
        interviewer: {
            id: string;
            name: string;
            role: import(".prisma/client").InterviewerRole;
        };
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        interviewerId: string;
        verdict: Verdict;
        overallNotes: string | null;
        isOverride: boolean;
        overrideReason: string | null;
        submittedAt: Date;
    }, unknown> & {})[]>;
    create(sessionId: string, interviewerId: string, data: {
        verdict: Verdict;
        overallNotes?: string;
    }): Promise<{
        decision: import("@prisma/client/runtime").GetResult<{
            id: string;
            sessionId: string;
            interviewerId: string;
            verdict: Verdict;
            overallNotes: string | null;
            isOverride: boolean;
            overrideReason: string | null;
            submittedAt: Date;
        }, unknown> & {};
        resolvedVerdict: Verdict | null;
    }>;
    override(decisionId: string, actorId: string, verdict: Verdict, overrideReason: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        interviewerId: string;
        verdict: Verdict;
        overallNotes: string | null;
        isOverride: boolean;
        overrideReason: string | null;
        submittedAt: Date;
    }, unknown> & {}>;
    resolve(sessionId: string): Promise<Verdict | null>;
};
//# sourceMappingURL=decision.service.d.ts.map