import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function main() {
  const password = await bcrypt.hash('Admin@1234', 12)
  await prisma.interviewer.upsert({
    where: { email: 'admin@codegate.io' },
    update: {},
    create: {
      name:         'Admin',
      email:        'admin@codegate.io',
      password,
      role:         'HIRING_MANAGER',
      expertiseTags: [],
    },
  })
  console.log('Seed complete')
}

main().finally(() => prisma.$disconnect())
