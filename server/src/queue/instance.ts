import { Queue } from 'bullmq';
import { createConnection } from './redis.js';
import { QUEUE_NAME } from './constants.js';

/** 生成队列（生产者侧）。Worker 侧使用独立连接，避免相互阻塞。 */
export const generationQueue = new Queue(QUEUE_NAME, {
  // BullMQ 自带 ioredis 依赖（5.10.1）与本项目顶层 ioredis（5.11.1）存在双包类型冲突；
  // 运行时我们使用自己创建的实例，故在此桥接类型。
  connection: createConnection() as never,
});
