import { Router } from 'express';
import { pingDb } from '../db/index.js';
import { pingRedis } from '../redis/index.js';
import { logger } from '../utils/logger.js';

const router = Router();

/**
 * 健康检查。
 * 即使数据库 / Redis 当前未启动，也返回 200，并通过字段告知真实连接状态，
 * 方便在缺少 Docker 的本地环境也能验证服务已启动。
 */
router.get('/', async (_req, res) => {
  let dbOk = false;
  let redisOk = false;
  try {
    dbOk = await pingDb();
  } catch (err) {
    logger.warn({ err }, '健康检查 DB 探测异常');
  }
  try {
    redisOk = await pingRedis();
  } catch (err) {
    logger.warn({ err }, '健康检查 Redis 探测异常');
  }
  const allOk = dbOk && redisOk;
  res.status(200).json({
    code: 200,
    message: allOk ? 'ok' : 'degraded',
    data: {
      status: allOk ? 'ok' : 'degraded',
      db: dbOk ? 'connected' : 'disconnected',
      redis: redisOk ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;
