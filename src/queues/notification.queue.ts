import { Queue } from 'bullmq'
import IORedis from 'ioredis'
import { config } from '../config'

export const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null })

export const notificationQueue = new Queue('codegate-notifications', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
  },
})
