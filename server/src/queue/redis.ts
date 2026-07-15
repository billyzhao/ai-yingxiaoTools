import IORedis from 'ioredis';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

/**
 * 创建一条 BullMQ 兼容的 ioredis 连接。
 *
 * 关键配置：
 * - `maxRetriesPerRequest: null` 是 BullMQ 硬要求（阻塞命令需无限重试）。
 * - 显式监听 `error`，避免 Redis 不可达时因「未处理异常」导致进程退出。
 *   沙箱/本地未起 Redis 时，BullMQ 会在后台持续重连，server 仍可正常启动。
 *
 * BullMQ 建议 Queue / Worker 各自持有独立连接，因此提供工厂函数；
 * `connection` 作为通用共享连接（读 stepStatus、标记状态用）。
 */
function makeConnection(): IORedis {
  const c = new IORedis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password || undefined,
    maxRetriesPerRequest: null,
    lazyConnect: false,
    enableOfflineQueue: true,
  });
  c.on('error', (err: Error) => {
    logger.warn({ err: err.message }, '[redis] 连接异常（队列将自动重试）');
  });
  c.on('connect', () => {
    logger.info('[redis] 已连接');
  });
  return c;
}

/** 通用共享连接 */
export const connection = makeConnection();
export { IORedis };
export function createConnection(): IORedis {
  return makeConnection();
}
export default connection;
