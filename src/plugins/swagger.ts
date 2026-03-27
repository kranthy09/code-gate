import fp from 'fastify-plugin'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'

export default fp(async (app) => {
  app.register(swagger, {
    openapi: {
      info: { title: 'CodeGate API', version: '1.0.0' },
      components: {
        securitySchemes: {
          BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
  })
  app.register(swaggerUi, { routePrefix: '/docs' })
})
