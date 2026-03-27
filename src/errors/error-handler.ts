import { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { AppError } from './app-error'

export function errorHandler(
  error: FastifyError | AppError | Error,
  _req: FastifyRequest,
  reply: FastifyReply,
) {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      code: error.code,
      message: error.message,
      details: error.details ?? null,
    })
  }
  if ('statusCode' in error && error.statusCode === 400) {
    return reply.status(400).send({ code: 'VALIDATION_ERROR', message: error.message })
  }
  console.error(error)
  return reply.status(500).send({ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' })
}
