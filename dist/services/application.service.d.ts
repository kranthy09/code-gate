import { ApplicationStatus } from '@prisma/client';
export declare const applicationService: {
    create(data: {
        candidateId: string;
        roleId: string;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        candidateId: string;
        roleId: string;
        templateSnapshotId: string | null;
        status: ApplicationStatus;
        currentStageIndex: number;
        aggregateScore: number | null;
        appliedAt: Date;
        closedAt: Date | null;
    }, unknown> & {}>;
    getById(id: string): Promise<{
        candidate: import("@prisma/client/runtime").GetResult<{
            id: string;
            fullName: string;
            email: string;
            resumeUrl: string | null;
            profile: import(".prisma/client").Prisma.JsonValue;
            createdAt: Date;
        }, unknown> & {};
        role: import("@prisma/client/runtime").GetResult<{
            id: string;
            templateId: string | null;
            title: string;
            department: string;
            level: import(".prisma/client").RoleLevel;
            status: import(".prisma/client").RoleStatus;
            createdAt: Date;
        }, unknown> & {};
        documents: (import("@prisma/client/runtime").GetResult<{
            id: string;
            applicationId: string;
            type: import(".prisma/client").DocumentType;
            fileUrl: string;
            uploadedAt: Date;
        }, unknown> & {})[];
        snapshotStages: ({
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
        } & import("@prisma/client/runtime").GetResult<{
            id: string;
            applicationId: string;
            stageId: string;
            orderIndex: number;
        }, unknown> & {})[];
        sessions: (import("@prisma/client/runtime").GetResult<{
            id: string;
            applicationId: string;
            stageId: string;
            status: import(".prisma/client").SessionStatus;
            scheduledAt: Date;
            startedAt: Date | null;
            completedAt: Date | null;
            recordingUrl: string | null;
            meetingUrl: string | null;
        }, unknown> & {})[];
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        candidateId: string;
        roleId: string;
        templateSnapshotId: string | null;
        status: ApplicationStatus;
        currentStageIndex: number;
        aggregateScore: number | null;
        appliedAt: Date;
        closedAt: Date | null;
    }, unknown> & {}>;
    advance(id: string, actorId: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        candidateId: string;
        roleId: string;
        templateSnapshotId: string | null;
        status: ApplicationStatus;
        currentStageIndex: number;
        aggregateScore: number | null;
        appliedAt: Date;
        closedAt: Date | null;
    }, unknown> & {}>;
    reject(id: string, actorId: string, reason: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        candidateId: string;
        roleId: string;
        templateSnapshotId: string | null;
        status: ApplicationStatus;
        currentStageIndex: number;
        aggregateScore: number | null;
        appliedAt: Date;
        closedAt: Date | null;
    }, unknown> & {}>;
    withdraw(id: string, actorId: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        candidateId: string;
        roleId: string;
        templateSnapshotId: string | null;
        status: ApplicationStatus;
        currentStageIndex: number;
        aggregateScore: number | null;
        appliedAt: Date;
        closedAt: Date | null;
    }, unknown> & {}>;
    getAudit(applicationId: string): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        applicationId: string;
        changedBy: string;
        field: string;
        oldValue: string | null;
        newValue: string;
        changedAt: Date;
    }, unknown> & {})[]>;
    addDocument(applicationId: string, data: {
        type: any;
        fileUrl: string;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        applicationId: string;
        type: import(".prisma/client").DocumentType;
        fileUrl: string;
        uploadedAt: Date;
    }, unknown> & {}>;
    listDocuments(applicationId: string): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        applicationId: string;
        type: import(".prisma/client").DocumentType;
        fileUrl: string;
        uploadedAt: Date;
    }, unknown> & {})[]>;
    removeDocument(id: string, applicationId: string): Promise<void>;
};
//# sourceMappingURL=application.service.d.ts.map