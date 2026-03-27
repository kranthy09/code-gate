export declare const candidateService: {
    create(data: {
        fullName: string;
        email: string;
        resumeUrl?: string;
        profile?: object;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        fullName: string;
        email: string;
        resumeUrl: string | null;
        profile: import(".prisma/client").Prisma.JsonValue;
        createdAt: Date;
    }, unknown> & {}>;
    getById(id: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        fullName: string;
        email: string;
        resumeUrl: string | null;
        profile: import(".prisma/client").Prisma.JsonValue;
        createdAt: Date;
    }, unknown> & {}>;
    update(id: string, data: {
        fullName?: string;
        resumeUrl?: string;
        profile?: object;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        fullName: string;
        email: string;
        resumeUrl: string | null;
        profile: import(".prisma/client").Prisma.JsonValue;
        createdAt: Date;
    }, unknown> & {}>;
    listApplications(candidateId: string): Promise<({
        role: import("@prisma/client/runtime").GetResult<{
            id: string;
            templateId: string | null;
            title: string;
            department: string;
            level: import(".prisma/client").RoleLevel;
            status: import(".prisma/client").RoleStatus;
            createdAt: Date;
        }, unknown> & {};
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        candidateId: string;
        roleId: string;
        templateSnapshotId: string | null;
        status: import(".prisma/client").ApplicationStatus;
        currentStageIndex: number;
        aggregateScore: number | null;
        appliedAt: Date;
        closedAt: Date | null;
    }, unknown> & {})[]>;
    search(email?: string): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        fullName: string;
        email: string;
        resumeUrl: string | null;
        profile: import(".prisma/client").Prisma.JsonValue;
        createdAt: Date;
    }, unknown> & {})[]>;
};
//# sourceMappingURL=candidate.service.d.ts.map