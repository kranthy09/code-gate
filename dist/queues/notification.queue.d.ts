import { Queue } from 'bullmq';
import IORedis from 'ioredis';
export declare const connection: IORedis;
export declare const notificationQueue: Queue<any, any, string, any, any, string>;
//# sourceMappingURL=notification.queue.d.ts.map