export declare const takeHomeService: {
    get(applicationId: string): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        stageId: string;
        applicationId: string;
        instructionsUrl: string;
        submittedUrl: string | null;
        deadline: Date;
        status: import(".prisma/client").TakeHomeStatus;
        submittedAt: Date | null;
    }, unknown> & {}) | null>;
    send(applicationId: string, data: {
        instructionsUrl: string;
        deadline: Date;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        stageId: string;
        applicationId: string;
        instructionsUrl: string;
        submittedUrl: string | null;
        deadline: Date;
        status: import(".prisma/client").TakeHomeStatus;
        submittedAt: Date | null;
    }, unknown> & {}>;
    submit(applicationId: string, submittedUrl: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        stageId: string;
        applicationId: string;
        instructionsUrl: string;
        submittedUrl: string | null;
        deadline: Date;
        status: import(".prisma/client").TakeHomeStatus;
        submittedAt: Date | null;
    }, unknown> & {}>;
    review(applicationId: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        stageId: string;
        applicationId: string;
        instructionsUrl: string;
        submittedUrl: string | null;
        deadline: Date;
        status: import(".prisma/client").TakeHomeStatus;
        submittedAt: Date | null;
    }, unknown> & {}>;
    expire(assignmentId: string): Promise<void>;
};
//# sourceMappingURL=takehome.service.d.ts.map