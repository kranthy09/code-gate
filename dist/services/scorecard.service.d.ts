type Recommendation = 'STRONG_HIRE' | 'HIRE' | 'NO_HIRE' | 'STRONG_NO_HIRE';
export declare const scorecardService: {
    compute(applicationId: string): Promise<{
        applicationId: string;
        overallScore: number;
        recommendation: Recommendation;
        stagesCompleted: number;
        stageScores: {
            stageId: string;
            stageName: string;
            stageType: import(".prisma/client").StageType;
            averageScore: number;
            passThreshold: number;
            passed: boolean;
            signalCoverage: number | null;
            missingSignals: string[];
            verdict: import(".prisma/client").Verdict;
        }[];
    }>;
    computeAndPersist(applicationId: string): Promise<{
        applicationId: string;
        overallScore: number;
        recommendation: Recommendation;
        stagesCompleted: number;
        stageScores: {
            stageId: string;
            stageName: string;
            stageType: import(".prisma/client").StageType;
            averageScore: number;
            passThreshold: number;
            passed: boolean;
            signalCoverage: number | null;
            missingSignals: string[];
            verdict: import(".prisma/client").Verdict;
        }[];
    }>;
};
export {};
//# sourceMappingURL=scorecard.service.d.ts.map