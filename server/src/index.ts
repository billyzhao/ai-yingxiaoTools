import { startServer } from './app.js';
import { logger } from './utils/logger.js';

// 启动 HTTP 服务
startServer();

// 优雅退出
function shutdown(signal: string) {
  logger.info(`收到 ${signal}，正在关闭服务...`);
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
