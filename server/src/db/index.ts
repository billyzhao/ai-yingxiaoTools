import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { config } from '../config/index.js';
import * as schema from './schema.js';

/**
 * postgres-js 是懒连接的：实例化时不建立真实连接，
 * 只有在执行第一条查询时才会连接。因此即使数据库当前未启动，
 * 导入本模块也不会报错，健康检查接口可以正常返回 disconnected。
 */
const client = postgres(config.db.url, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(client, { schema });

/** 检查数据库是否可达（供健康检查使用） */
export async function pingDb(): Promise<boolean> {
  try {
    await client`select 1`;
    return true;
  } catch {
    return false;
  }
}

export { schema };
export default db;
