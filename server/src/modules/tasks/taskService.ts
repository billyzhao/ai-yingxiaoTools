import { db } from '../../db/index.js';
import { tasks, uploads, users, type TaskRow } from '../../db/schema.js';
import { eq, desc } from 'drizzle-orm';
import { saveUpload } from '../../storage/index.js';
import { triggerAnalyze, enqueueGenerate } from '../../queue/index.js';
import { logger } from '../../utils/logger.js';
import type { Task, MarketingDirection, ShopAnalysis, GenerationStep } from '@shopai/shared';

export interface CreateTaskInput {
  userId: string;
  intent: string;
  files: Express.Multer.File[];
}

async function ensureUser(userId: string): Promise<void> {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (existing.length === 0) {
    await db.insert(users).values({ id: userId, shopName: '我的店铺' });
  }
}

/** 数据库行（camelCase + Date）→ API DTO（camelCase + string 日期） */
function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    userId: row.userId,
    intent: row.intent,
    direction: row.direction,
    status: row.status,
    analysisResult: (row.analysisResult as unknown as ShopAnalysis | null) ?? null,
    progress: row.progress,
    currentStep: row.currentStep as GenerationStep | null,
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** 创建一次生成任务：确保用户 → 写 task → 存图 → 触发分析（后台） */
export async function createTask(input: CreateTaskInput): Promise<Task> {
  if (input.files.length < 3) {
    const e = new Error('至少需要上传 3 张图片') as Error & { status?: number };
    e.status = 400;
    throw e;
  }
  if (input.files.length > 8) {
    const e = new Error('最多上传 8 张图片') as Error & { status?: number };
    e.status = 400;
    throw e;
  }

  await ensureUser(input.userId);

  const [task] = await db
    .insert(tasks)
    .values({ userId: input.userId, intent: input.intent, status: 'analyzing' })
    .returning();

  const stored = await Promise.all(input.files.map(saveUpload));
  await db.insert(uploads).values(
    stored.map((s) => ({
      taskId: task.id,
      originalPath: s.absolutePath,
      thumbnailPath: s.thumbnailUrl,
      width: s.width,
      height: s.height,
    }))
  );

  // 后台执行分析，不阻塞响应
  void triggerAnalyze(task.id);

  return toTask(task);
}

export async function getTask(id: string): Promise<Task | null> {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  return task ? toTask(task) : null;
}

export async function listTasks(userId: string): Promise<Task[]> {
  const rows = await db
    .select()
    .from(tasks)
    .where(eq(tasks.userId, userId))
    .orderBy(desc(tasks.createdAt));
  return rows.map(toTask);
}

export async function setDirection(
  id: string,
  direction: MarketingDirection
): Promise<Task | null> {
  const [task] = await db
    .update(tasks)
    .set({ direction, status: 'generating', updatedAt: new Date() })
    .where(eq(tasks.id, id))
    .returning();
  // 确认方向后，入队后续 7 个生成 Job（analyze 已完成），由 BullMQ 异步推进
  if (task) {
    void enqueueGenerate(task.id).catch((e) =>
      logger.error({ err: e, id }, 'enqueueGenerate 失败')
    );
  }
  return task ? toTask(task) : null;
}
