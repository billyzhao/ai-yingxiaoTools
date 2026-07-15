import type { Config } from 'drizzle-kit';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// 自包含读取 .env（位于 workspace 根目录：server/drizzle.config.ts -> ../.env）
// 避免 drizzle-kit 加载 server 配置模块时的 .js/.ts 解析问题
function loadEnv(): void {
  try {
    const raw = readFileSync(resolve(process.cwd(), '../.env'), 'utf-8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) {
        const key = m[1] as string;
        const val = m[2].replace(/^["']|["']$/g, '');
        if (process.env[key] === undefined) process.env[key] = val;
      }
    }
  } catch {
    // 忽略：交由显式环境变量兜底
  }
}

loadEnv();

const url =
  process.env.DATABASE_URL ??
  `postgresql://${process.env.DB_USER ?? 'shopai'}:${process.env.DB_PASSWORD ?? 'shopai123'}@${process.env.DB_HOST ?? 'localhost'}:${process.env.DB_PORT ?? '5432'}/${process.env.DB_NAME ?? 'shopai'}`;

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url,
  },
  verbose: false,
  strict: false,
} satisfies Config;
