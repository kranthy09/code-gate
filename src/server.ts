import 'dotenv/config'
import { buildApp } from './app'
import { config } from './config'
import './queues/workers/notification.worker'  // start BullMQ worker

async function start() {
  const app = await buildApp()
  await app.listen({ port: config.port, host: '0.0.0.0' })
  console.log(`CodeGate running on :${config.port}`)
}

start().catch((err) => { console.error(err); process.exit(1) })
