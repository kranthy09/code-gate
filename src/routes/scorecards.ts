import { FastifyInstance } from 'fastify'
import { scorecardService } from '../services/scorecard.service'

export async function scorecardRoutes(app: FastifyInstance) {
  const H = { preHandler: [app.authenticate] }

  // Read-only compute (does not persist aggregateScore)
  app.get('/applications/:applicationId/scorecard', H, async (req: any) =>
    scorecardService.compute(req.params.applicationId))

  // Compute + persist aggregateScore on application record
  app.post('/applications/:applicationId/scorecard', H, async (req: any) =>
    scorecardService.computeAndPersist(req.params.applicationId))
}
