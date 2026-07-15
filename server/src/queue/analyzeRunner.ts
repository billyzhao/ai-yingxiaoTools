import { db } from '../db/index.js';
import { tasks, uploads } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { analyzeShop } from '../ai/analyze.js';
import { logger } from '../utils/logger.js';
import type { ShopAnalysis } from '@shopai/shared';

/**
 * 分析任务执行体（I-1）。
 *
 * 读取任务关联的上传原图路径 → 调用视觉分析 → 写回 tasks.analysis_result。
 * 分析完成后任务仍保持 analyzing 状态（等待商家在页面选择营销方向），
 * 真正的素材生成在 I-3 接入。
 */
export async function runAnalyzeJob(taskId: string): Promise<void> {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task) {
    logger.warn({ taskId }, '分析任务不存在，跳过');
    return;
  }

  const rows = await db.select().from(uploads).where(eq(uploads.taskId, taskId));
  const imagePaths = rows
    .map((r) => r.originalPath)
    .filter((p): p is string => Boolean(p));

  try {
    const analysis: ShopAnalysis = await analyzeShop(imagePaths, task.intent);
    await db
      .update(tasks)
      .set({
        analysisResult: analysis as unknown as Record<string, unknown>,
        currentStep: 'analyze',
        progress: 10,
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, taskId));
    logger.info({ taskId }, '风格分析完成');
  } catch (err) {
    logger.error({ err, taskId }, '风格分析失败');
    await db
      .update(tasks)
      .set({
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : String(err),
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, taskId));
  }
}
