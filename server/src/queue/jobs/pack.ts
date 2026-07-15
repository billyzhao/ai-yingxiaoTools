import { db } from '../../db/index.js';
import { tasks } from '../../db/schema.js';
import { eq } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import type { JobResult } from './_utils.js';

/**
 * 步骤 8：打包输出。
 * 所有素材已入库，置任务为 completed。缩略图生成等可在此扩展。
 */
export async function runPackJob(taskId: string): Promise<JobResult> {
  await db
    .update(tasks)
    .set({
      status: 'completed',
      progress: 100,
      currentStep: 'pack',
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId));
  logger.info({ taskId }, '打包完成，任务结束');
  return { materials: [] };
}
