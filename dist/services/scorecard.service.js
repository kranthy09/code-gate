"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scorecardService = void 0;
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
function toRecommendation(score) {
    if (score >= 4.5)
        return 'STRONG_HIRE';
    if (score >= 3.5)
        return 'HIRE';
    if (score >= 2.5)
        return 'NO_HIRE';
    return 'STRONG_NO_HIRE';
}
exports.scorecardService = {
    // Pure compute — does not write to DB
    async compute(applicationId) {
        const app = await prisma_1.prisma.application.findUnique({
            where: { id: applicationId },
            include: {
                snapshotStages: {
                    include: { stage: { include: { skills: true } } },
                    orderBy: { orderIndex: 'asc' },
                },
                sessions: {
                    where: { status: 'COMPLETED' },
                    include: { evaluations: { include: { question: true } }, decisions: true },
                },
            },
        });
        if (!app)
            throw app_error_1.Errors.NOT_FOUND('Application not found');
        const stageScores = [];
        let weightedSum = 0;
        let totalWeight = 0;
        for (const snapshot of app.snapshotStages) {
            const session = app.sessions.find((s) => s.stageId === snapshot.stageId);
            if (!session)
                continue;
            const stage = snapshot.stage;
            const evals = session.evaluations;
            const avgScore = evals.length > 0 ? evals.reduce((sum, e) => sum + e.score, 0) / evals.length : 0;
            const stageWeight = stage.skills.length > 0
                ? stage.skills.reduce((sum, sk) => sum + sk.weight, 0)
                : 1;
            const allExpected = [...new Set(evals.flatMap((e) => e.question.expectedSignals))];
            const allObserved = [...new Set(evals.flatMap((e) => e.signalsObserved))];
            const observed = allExpected.filter((s) => allObserved.includes(s));
            const signalCoverage = allExpected.length > 0 ? observed.length / allExpected.length : null;
            const missingSignals = allExpected.filter((s) => !allObserved.includes(s));
            const lead = session.decisions.find((d) => !d.isOverride) ?? session.decisions[0] ?? null;
            weightedSum += avgScore * stageWeight;
            totalWeight += stageWeight;
            stageScores.push({
                stageId: stage.id,
                stageName: stage.name,
                stageType: stage.type,
                averageScore: Math.round(avgScore * 100) / 100,
                passThreshold: stage.passScoreThreshold,
                passed: avgScore >= stage.passScoreThreshold,
                signalCoverage, // null when no expected signals defined
                missingSignals,
                verdict: lead?.verdict ?? null,
            });
        }
        const overallScore = totalWeight > 0
            ? Math.round((weightedSum / totalWeight) * 100) / 100
            : 0;
        return {
            applicationId,
            overallScore,
            recommendation: toRecommendation(overallScore),
            stagesCompleted: stageScores.length,
            stageScores,
        };
    },
    // Explicit persist — called on POST
    async computeAndPersist(applicationId) {
        const result = await this.compute(applicationId);
        await prisma_1.prisma.application.update({
            where: { id: applicationId },
            data: { aggregateScore: result.overallScore },
        });
        return result;
    },
};
//# sourceMappingURL=scorecard.service.js.map