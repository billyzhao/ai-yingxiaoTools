import { db } from '../../db/index.js';
import { tasks } from '../../db/schema.js';
import { eq } from 'drizzle-orm';
import { analyzeShop } from '../../ai/analyze.js';
import { logger } from '../../utils/logger.js';
import { loadImagePaths } from '../context.js';
import type { JobResult } from './_utils.js';

/**
 * 步骤 1：风格分析。
 * 读取上传原图 → 视觉分析 → 写回 analysis_result。
 * 不写素材，只产出分析结果；任务仍保持 analyzing 等待商家选方向。
 */
export async function runAnalyzeJob(taskId: string): Promise<JobResult> {
  const [task] = await db
    .select()
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1);
  if (!task) {
    logger.warn({ taskId }, '分析任务不存在，跳过');
    return { materials: [] };
  }

  const imagePaths = await loadImagePaths(taskId);
  const analysis = await analyzeShop(imagePaths, task.intent);

  await db
    .update(tasks)
    .set({
      analysisResult: analysis as unknown as Record<string, unknown>,
      currentStep: 'analyze',
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId));

  logger.info({ taskId }, '风格分析完成');
  return { materials: [] };
}
