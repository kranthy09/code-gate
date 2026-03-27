import Fastify from 'fastify'
import { errorHandler } from './errors/error-handler'
import authPlugin from './plugins/auth'
import swaggerPlugin from './plugins/swagger'
import { healthRoutes } from './routes/health'
import { authRoutes } from './routes/auth'
import { skillRoutes } from './routes/skills'
import { roleRoutes } from './routes/roles'
import { templateRoutes } from './routes/templates'
import { interviewerRoutes } from './routes/interviewers'
import { candidateRoutes } from './routes/candidates'
import { applicationRoutes } from './routes/applications'
import { sessionRoutes } from './routes/sessions'
import { takeHomeRoutes } from './routes/takehome'
import { scorecardRoutes } from './routes/scorecards'
import { communicationRoutes } from './routes/communications'
import { codeEditorRoutes } from './routes/code-editor'

export async function buildApp() {
  const app = Fastify({ logger: true })

  app.setErrorHandler(errorHandler)
  await app.register(authPlugin)
  await app.register(swaggerPlugin)
  await app.register(healthRoutes)
  await app.register(authRoutes, { prefix: '/v1' })
  await app.register(skillRoutes, { prefix: '/v1' })
  await app.register(roleRoutes, { prefix: '/v1' })
  await app.register(templateRoutes, { prefix: '/v1' })
  await app.register(interviewerRoutes, { prefix: '/v1' })
  await app.register(candidateRoutes, { prefix: '/v1' })
  await app.register(applicationRoutes, { prefix: '/v1' })
  await app.register(sessionRoutes, { prefix: '/v1' })
  await app.register(takeHomeRoutes, { prefix: '/v1' })
  await app.register(scorecardRoutes, { prefix: '/v1' })
  await app.register(communicationRoutes, { prefix: '/v1' })
  await app.register(codeEditorRoutes, { prefix: '/v1' })

  return app
}
