import { startServer } from './app.js';
import { initQueue, closeQueue } from './queue/index.js';
import { logger } from './utils/logger.js';

// 启动 HTTP 服务（含 WebSocket）
startServer();

// 初始化 BullMQ 队列（Worker 启动）
initQueue();

// 优雅退出
async function shutdown(signal: string) {
  logger.info(`收到 ${signal}，正在关闭服务...`);
  await closeQueue().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
