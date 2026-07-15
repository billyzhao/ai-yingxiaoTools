import type { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { logger } from '../utils/logger.js';

/** 统一错误响应结构 */
export function sendError(
  res: Response,
  status: number,
  message: string,
  detail?: unknown
) {
  if (!res.headersSent) {
    res.status(status).json({
      code: status,
      message,
      data: detail ?? null,
    });
  }
}

/** 404 处理 */
export function notFound(_req: Request, res: Response) {
  sendError(res, 404, '资源不存在');
}

/** 全局错误处理器（必须 4 个参数，express 才能识别为错误处理中间件） */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  logger.error({ err }, '未捕获的请求错误');
  const status = (err as { status?: number }).status ?? 500;
  const message =
    status === 500 ? '服务器内部错误' : (err as Error).message || '请求处理失败';
  sendError(res, status, message, process.env.NODE_ENV === 'development' ? String(err) : undefined);
};
