import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { ProgrammingLanguage } from '@prisma/client'
import { codeEditorService, testCaseService, whiteboardService } from '../services/code-editor.service'

export async function codeEditorRoutes(app: FastifyInstance) {
  const H  = { preHandler: [app.authenticate] }
  const HM = { preHandler: [app.authenticate, app.requireRoles('HIRING_MANAGER', 'BAR_RAISER')] }

  // Test cases (hidden visible only to HM/BR)
  app.get('/stages/:stageId/questions/:questionId/test-cases', H, async (req: any) => {
    const includeHidden = ['HIRING_MANAGER', 'BAR_RAISER'].includes(req.actor.role)
    return testCaseService.list(req.params.questionId, includeHidden)
  })

  app.post('/stages/:stageId/questions/:questionId/test-cases', HM, async (req: any, reply) => {
    const body = z.object({
      input:          z.string(),
      expectedOutput: z.string(),
      isHidden:       z.boolean().default(false),
      orderIndex:     z.number().int().min(0),
    }).parse(req.body)
    return reply.status(201).send(await testCaseService.create(req.params.questionId, body))
  })

  app.delete('/stages/:stageId/questions/:questionId/test-cases/:testCaseId', HM, async (req: any, reply) => {
    await testCaseService.delete(req.params.testCaseId, req.params.questionId)
    return reply.status(204).send()
  })

  // Code submissions
  app.post('/sessions/:sessionId/code-submissions', H, async (req: any, reply) => {
    const body = z.object({
      questionId: z.string().uuid(),
      language:   z.nativeEnum(ProgrammingLanguage),
      code:       z.string().min(1),
    }).parse(req.body)
    return reply.status(201).send(await codeEditorService.submit(req.params.sessionId, body))
  })

  app.get('/sessions/:sessionId/code-submissions', H, async (req: any) =>
    codeEditorService.listSubmissions(req.params.sessionId))

  app.get('/sessions/:sessionId/code-submissions/:submissionId', H, async (req: any) =>
    codeEditorService.getSubmission(req.params.submissionId, req.params.sessionId))

  // Whiteboard
  app.get('/sessions/:sessionId/whiteboard', H, async (req: any) =>
    whiteboardService.get(req.params.sessionId))

  app.put('/sessions/:sessionId/whiteboard', H, async (req: any) => {
    const { canvas_data } = z.object({ canvas_data: z.any() }).parse(req.body)
    return whiteboardService.save(req.params.sessionId, canvas_data)
  })
}
