import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { authMiddleware } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import apiRouter from './routes/index.js';
import { initWs } from './ws/index.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // 静态素材目录（生成的图片/视频后续从这里对外提供）
  app.use('/materials', express.static(config.storage.outputDir));
  // 用户上传原图目录（缩略图在 /uploads/thumb）
  app.use('/uploads', express.static(config.storage.uploadDir));

  // 全局鉴权占位（MVP 分配匿名 id）
  app.use(authMiddleware);

  // API 路由
  app.use('/api', apiRouter);

  // 404 + 全局错误处理
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export function startServer() {
  const app = createApp();
  const server = createServer(app);
  // 挂载 WebSocket（socket.io 在 HTTP 层，独立于 Express 路由）
  initWs(server);
  const port = config.port;
  server.listen(port, () => {
    logger.info(`商拍AI 服务已启动: http://localhost:${port}`);
    logger.info(`健康检查: http://localhost:${port}/api/health`);
  });
  return server;
}
