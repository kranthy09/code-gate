import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import bcrypt from 'bcrypt'
import { prisma } from '../repositories/prisma'
import { Errors } from '../errors/app-error'
import { config } from '../config'

const LoginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
})

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/login', async (req) => {
    const { email, password } = LoginSchema.parse(req.body)

    const interviewer = await prisma.interviewer.findUnique({ where: { email } })
    if (!interviewer || !interviewer.isActive) throw Errors.UNAUTHORIZED('Invalid credentials')

    const valid = await bcrypt.compare(password, interviewer.password)
    if (!valid) throw Errors.UNAUTHORIZED('Invalid credentials')

    const token = app.jwt.sign(
      { interviewerId: interviewer.id, role: interviewer.role },
      { expiresIn: config.jwtExpiresIn },
    )

    return { token, interviewer: { id: interviewer.id, name: interviewer.name, role: interviewer.role } }
  })
}
