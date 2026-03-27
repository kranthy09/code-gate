"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationQueue = exports.connection = void 0;
const bullmq_1 = require("bullmq");
const ioredis_1 = __importDefault(require("ioredis"));
const config_1 = require("../config");
exports.connection = new ioredis_1.default(config_1.config.redisUrl, { maxRetriesPerRequest: null });
exports.notificationQueue = new bullmq_1.Queue('codegate:notifications', {
    connection: exports.connection,
    defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
    },
});
//# sourceMappingURL=notification.queue.js.map