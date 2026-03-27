export declare const templateService: {
    list(): Promise<({
        stages: (import("@prisma/client/runtime").GetResult<{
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
        }, unknown> & {})[];
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        isActive: boolean;
        clonedFrom: string | null;
        createdAt: Date;
    }, unknown> & {})[]>;
    create(data: {
        name: string;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        isActive: boolean;
        clonedFrom: string | null;
        createdAt: Date;
    }, unknown> & {}>;
    getById(id: string): Promise<{
        stages: ({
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
        }, unknown> & {})[];
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        isActive: boolean;
        clonedFrom: string | null;
        createdAt: Date;
    }, unknown> & {}>;
    update(id: string, data: Partial<{
        name: string;
        isActive: boolean;
    }>): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        isActive: boolean;
        clonedFrom: string | null;
        createdAt: Date;
    }, unknown> & {}>;
    clone(id: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        isActive: boolean;
        clonedFrom: string | null;
        createdAt: Date;
    }, unknown> & {}>;
};
//# sourceMappingURL=template.service.d.ts.map