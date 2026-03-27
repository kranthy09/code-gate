import { PanelVerdictStrategy, StageType, StageTool } from '@prisma/client';
export declare const stageService: {
    list(templateId: string): Promise<({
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
        type: StageType;
        durationMins: number;
        focusArea: string | null;
        passScoreThreshold: number;
        minEvaluators: number;
        panelVerdictStrategy: PanelVerdictStrategy;
        stageTool: StageTool;
        scoringRubric: import(".prisma/client").Prisma.JsonValue;
    }, unknown> & {})[]>;
    create(templateId: string, data: {
        name: string;
        type: StageType;
        durationMins: number;
        focusArea?: string;
        passScoreThreshold?: number;
        minEvaluators?: number;
        panelVerdictStrategy?: PanelVerdictStrategy;
        stageTool?: StageTool;
        skills?: {
            skillId: string;
            weight?: number;
        }[];
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        templateId: string;
        orderIndex: number;
        name: string;
        type: StageType;
        durationMins: number;
        focusArea: string | null;
        passScoreThreshold: number;
        minEvaluators: number;
        panelVerdictStrategy: PanelVerdictStrategy;
        stageTool: StageTool;
        scoringRubric: import(".prisma/client").Prisma.JsonValue;
    }, unknown> & {}>;
    update(id: string, templateId: string, data: Partial<{
        name: string;
        durationMins: number;
        focusArea: string;
        passScoreThreshold: number;
        minEvaluators: number;
        panelVerdictStrategy: PanelVerdictStrategy;
        stageTool: StageTool;
    }>): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        templateId: string;
        orderIndex: number;
        name: string;
        type: StageType;
        durationMins: number;
        focusArea: string | null;
        passScoreThreshold: number;
        minEvaluators: number;
        panelVerdictStrategy: PanelVerdictStrategy;
        stageTool: StageTool;
        scoringRubric: import(".prisma/client").Prisma.JsonValue;
    }, unknown> & {}>;
    delete(id: string, templateId: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        templateId: string;
        orderIndex: number;
        name: string;
        type: StageType;
        durationMins: number;
        focusArea: string | null;
        passScoreThreshold: number;
        minEvaluators: number;
        panelVerdictStrategy: PanelVerdictStrategy;
        stageTool: StageTool;
        scoringRubric: import(".prisma/client").Prisma.JsonValue;
    }, unknown> & {}>;
    reorder(templateId: string, stageIds: string[]): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        templateId: string;
        orderIndex: number;
        name: string;
        type: StageType;
        durationMins: number;
        focusArea: string | null;
        passScoreThreshold: number;
        minEvaluators: number;
        panelVerdictStrategy: PanelVerdictStrategy;
        stageTool: StageTool;
        scoringRubric: import(".prisma/client").Prisma.JsonValue;
    }, unknown> & {})[]>;
};
//# sourceMappingURL=stage.service.d.ts.map