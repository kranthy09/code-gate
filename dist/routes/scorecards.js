"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scorecardRoutes = scorecardRoutes;
const scorecard_service_1 = require("../services/scorecard.service");
async function scorecardRoutes(app) {
    const H = { preHandler: [app.authenticate] };
    // Read-only compute (does not persist aggregateScore)
    app.get('/applications/:applicationId/scorecard', H, async (req) => scorecard_service_1.scorecardService.compute(req.params.applicationId));
    // Compute + persist aggregateScore on application record
    app.post('/applications/:applicationId/scorecard', H, async (req) => scorecard_service_1.scorecardService.computeAndPersist(req.params.applicationId));
}
//# sourceMappingURL=scorecards.js.map