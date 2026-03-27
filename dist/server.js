"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const app_1 = require("./app");
const config_1 = require("./config");
require("./queues/workers/notification.worker"); // start BullMQ worker
async function start() {
    const app = await (0, app_1.buildApp)();
    await app.listen({ port: config_1.config.port, host: '0.0.0.0' });
    console.log(`CodeGate running on :${config_1.config.port}`);
}
start().catch((err) => { console.error(err); process.exit(1); });
//# sourceMappingURL=server.js.map