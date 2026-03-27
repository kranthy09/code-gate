import fp from 'fastify-plugin'
import fastifyJwt from '@fastify/jwt'
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { config } from '../config'
import { Errors } from '../errors/app-error'

export interface JwtPayload {
  interviewerId: string
  role: 'INTERVIEWER' | 'HIRING_MANAGER' | 'RECRUITER' | 'BAR_RAISER'
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>
    requireRoles:  (...roles: JwtPayload['role'][]) => (req: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
  interface FastifyRequest {
    actor: JwtPayload
  }
}

export default fp(async (app: FastifyInstance) => {
  app.register(fastifyJwt, { secret: config.jwtSecret })

  app.decorate('authenticate', async (req: FastifyRequest, _reply: FastifyReply) => {
    try {
      await req.jwtVerify()
      req.actor = req.user as JwtPayload
    } catch {
      throw Errors.UNAUTHORIZED()
    }
  })

  app.decorate('requireRoles', (...roles: JwtPayload['role'][]) => {
    return async (req: FastifyRequest, _reply: FastifyReply) => {
      if (!req.actor) throw Errors.UNAUTHORIZED()
      if (!roles.includes(req.actor.role)) throw Errors.FORBIDDEN()
    }
  })
})
