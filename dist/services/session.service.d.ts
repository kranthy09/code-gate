import { PanelRole, SessionStatus } from '@prisma/client';
export declare const sessionService: {
    listForApplication(applicationId: string): Promise<({
        stage: import("@prisma/client/runtime").GetResult<{
            id: string;
            templateId: string;
            orderIndex: number;
            name: string;
            type: import(".prisma/client").StageType;
            durationMins: number;
            focusArea: string | null;
            passScoreThreshold: number;
            minEvaluators: number;
            panelVerdictStrategy: import(".prisma/client").PanelVerdictStrategy;
            stageTool: import(".prisma/client").StageTool;
            scoringRubric: import(".prisma/client").Prisma.JsonValue;
        }, unknown> & {};
        panel: ({
            interviewer: {
                id: string;
                name: string;
                role: import(".prisma/client").InterviewerRole;
            };
        } & import("@prisma/client/runtime").GetResult<{
            id: string;
            sessionId: string;
            interviewerId: string;
            role: PanelRole;
            hasSubmitted: boolean;
        }, unknown> & {})[];
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        applicationId: string;
        stageId: string;
        status: SessionStatus;
        scheduledAt: Date;
        startedAt: Date | null;
        completedAt: Date | null;
        recordingUrl: string | null;
        meetingUrl: string | null;
    }, unknown> & {})[]>;
    getById(id: string): Promise<{
        stage: {
            skills: ({
                skill: import("@prisma/client/runtime").GetResult<{
                    id: string;
                    name: string;
                    domain: import(".prisma/client").SkillDomain;
                }, unknown> & {};
            } & import("@prisma/client/runtime").GetResult<{
                stageId: string;
                skillId: string;
                weight: number;
            }, unknown> & {})[];
        } & import("@prisma/client/runtime").GetResult<{
            id: string;
            templateId: string;
            orderIndex: number;
            name: string;
            type: import(".prisma/client").StageType;
            durationMins: number;
            focusArea: string | null;
            passScoreThreshold: number;
            minEvaluators: number;
            panelVerdictStrategy: import(".prisma/client").PanelVerdictStrategy;
            stageTool: import(".prisma/client").StageTool;
            scoringRubric: import(".prisma/client").Prisma.JsonValue;
        }, unknown> & {};
        panel: ({
            interviewer: {
                id: string;
                name: string;
                role: import(".prisma/client").InterviewerRole;
            };
        } & import("@prisma/client/runtime").GetResult<{
            id: string;
            sessionId: string;
            interviewerId: string;
            role: PanelRole;
            hasSubmitted: boolean;
        }, unknown> & {})[];
        evaluations: (import("@prisma/client/runtime").GetResult<{
            id: string;
            sessionId: string;
            questionId: string;
            interviewerId: string;
            score: number;
            notes: string | null;
            signalsObserved: string[];
            createdAt: Date;
        }, unknown> & {})[];
        decisions: (import("@prisma/client/runtime").GetResult<{
            id: string;
            sessionId: string;
            interviewerId: string;
            verdict: import(".prisma/client").Verdict;
            overallNotes: string | null;
            isOverride: boolean;
            overrideReason: string | null;
            submittedAt: Date;
        }, unknown> & {})[];
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        applicationId: string;
        stageId: string;
        status: SessionStatus;
        scheduledAt: Date;
        startedAt: Date | null;
        completedAt: Date | null;
        recordingUrl: string | null;
        meetingUrl: string | null;
    }, unknown> & {}>;
    create(applicationId: string, data: {
        scheduledAt: Date;
        meetingUrl?: string;
        panel: {
            interviewerId: string;
            role: PanelRole;
        }[];
    }): Promise<{
        assignedQuestions: (import("@prisma/client/runtime").GetResult<{
            id: string;
            stageId: string;
            question: string;
            difficulty: import(".prisma/client").Difficulty;
            category: string;
            expectedSignals: string[];
            isActive: boolean;
        }, unknown> & {})[];
        status: SessionStatus;
        id: string;
        stageId: string;
        applicationId: string;
        scheduledAt: Date;
        startedAt: Date | null;
        completedAt: Date | null;
        recordingUrl: string | null;
        meetingUrl: string | null;
    }>;
    transition(id: string, status: "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "NO_SHOW", extra?: {
        recordingUrl?: string;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        applicationId: string;
        stageId: string;
        status: SessionStatus;
        scheduledAt: Date;
        startedAt: Date | null;
        completedAt: Date | null;
        recordingUrl: string | null;
        meetingUrl: string | null;
    }, unknown> & {}>;
    reschedule(id: string, scheduledAt: Date): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        applicationId: string;
        stageId: string;
        status: SessionStatus;
        scheduledAt: Date;
        startedAt: Date | null;
        completedAt: Date | null;
        recordingUrl: string | null;
        meetingUrl: string | null;
    }, unknown> & {}>;
    addPanelMember(sessionId: string, data: {
        interviewerId: string;
        role: PanelRole;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        sessionId: string;
        interviewerId: string;
        role: PanelRole;
        hasSubmitted: boolean;
    }, unknown> & {}>;
    removePanelMember(sessionId: string, interviewerId: string): Promise<void>;
};
//# sourceMappingURL=session.service.d.ts.map