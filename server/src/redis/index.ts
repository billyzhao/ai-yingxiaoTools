import Redis from 'ioredis';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

/**
 * ioredis 默认懒连接（enableOfflineQueue + lazyConnect 控制）。
 * 这里配置 lazyConnect: true，实例化时不主动连接，
 * 健康检查或队列首次使用时才建连，因此数据库/Redis 未启动也不影响服务启动。
 */
export const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password || undefined,
  lazyConnect: true,
  maxRetriesPerRequest: 2,
  connectTimeout: 8000,
  retryStrategy: (times) => Math.min(times * 500, 3000),
});

// 连接失败（如 Redis 未启动）时 ioredis 会触发 error 事件，
// 若不监听会导致 Node 进程因未处理异常而退出。
// ECONNREFUSED（Redis 未启动）属开发/单机常见情况，健康检查已标记 disconnected，静默处理避免刷屏；
// 其他错误仍告警，便于排查。
redis.on('error', (err: Error) => {
  if ((err as NodeJS.ErrnoException).code === 'ECONNREFUSED') return;
  logger.warn({ err }, 'Redis 连接异常');
});

/** 检查 Redis 是否可达 */
export async function pingRedis(): Promise<boolean> {
  try {
    await redis.connect();
    const pong = await redis.ping();
    return pong === 'PONG';
  } catch {
    return false;
  }
}

export default redis;
