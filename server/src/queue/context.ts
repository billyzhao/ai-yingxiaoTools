import { db } from '../db/index.js';
import { tasks, uploads } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { config } from '../config/index.js';
import type { ShopAnalysis, MarketingDirection } from '@shopai/shared';
import { buildVideoPrompts, type VideoPromptSpec } from '../ai/prompts/video.js';

/**
 * 任务上下文：Job 运行所需的全部输入（分析结果 / 意图 / 方向 / 输出目录）。
 * 各 Job handler 通过它读取，避免重复查询。
 */
export interface TaskContext {
  taskId: string;
  task: typeof tasks.$inferSelect;
  analysis: ShopAnalysis;
  intent: string;
  direction: MarketingDirection | null;
  outputDir: string;
}

export async function loadTaskContext(taskId: string): Promise<TaskContext> {
  const [task] = await db
    .select()
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1);
  if (!task) throw new Error(`任务不存在: ${taskId}`);
  const analysis = (task.analysisResult as unknown as ShopAnalysis | null) ?? null;
  if (!analysis) throw new Error(`任务 ${taskId} 尚未完成风格分析`);
  return {
    taskId,
    task,
    analysis,
    intent: task.intent,
    direction: (task.direction as MarketingDirection | null) ?? null,
    outputDir: config.storage.outputDir,
  };
}

/** 取某任务的全部上传原图本地路径（analyze Job 用） */
export async function loadImagePaths(taskId: string): Promise<string[]> {
  const rows = await db.select().from(uploads).where(eq(uploads.taskId, taskId));
  return rows.map((r) => r.originalPath).filter((p): p is string => Boolean(p));
}

/** 构建视频分镜 spec（确定性，不依赖 API），供 explore/promo/tts Job 复用 */
export function buildVideoSpecs(ctx: TaskContext): VideoPromptSpec[] {
  return buildVideoPrompts(ctx.analysis, ctx.intent, ctx.direction);
}
