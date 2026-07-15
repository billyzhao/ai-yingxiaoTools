import type { Request, Response, NextFunction } from 'express';

/**
 * MVP 鉴权占位中间件。
 *
 * 当前阶段不接入真实账号体系，仅从请求头 `x-user-id` 取一个用户标识，
 * 没有则分配一个稳定的匿名 id（写入 res.locals），保证后续建表/建任务有 user_id。
 * 后续迭代接入真实登录后，这里替换为 JWT/Session 校验即可。
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

const ANON_PREFIX = 'anon_';

export function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  const headerId = req.header('x-user-id');
  // 优先使用前端持久化的稳定 userId；否则生成一个 uuid 格式的临时 id
  // （必须是 uuid 格式，因为 users.id 是 uuid 主键，匿名用户也需要能入库）
  req.userId =
    headerId && headerId.trim()
      ? headerId.trim()
      : `${ANON_PREFIX}${crypto.randomUUID()}`;
  next();
}
