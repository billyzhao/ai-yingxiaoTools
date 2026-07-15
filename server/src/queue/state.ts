import { connection } from './redis.js';
import { stepsKey, REQUIRES } from './constants.js';
import { computeProgress, toStepStatusRecord } from './progress.js';
import { STEP_META } from '@shopai/shared';
import { db } from '../db/index.js';
import { tasks } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { emitProgress, emitMaterialReady, emitTaskFailed } from '../ws/index.js';
import { generationQueue } from './instance.js';
import type { GenerationStep, ProgressPayload, StepStatus, Material } from '@shopai/shared';

/** 写单个 step 在 Redis Hash 中的状态（断线恢复 / 进度计算用） */
export async function setStepState(taskId: string, step: string, state: string): Promise<void> {
  await connection.hset(stepsKey(taskId), step, state).catch(() => {});
}

async function readStepStatus(taskId: string): Promise<Record<string, StepStatus>> {
  const hash = await connection
    .hgetall(stepsKey(taskId))
    .catch(() => ({} as Record<string, string>));
  return toStepStatusRecord(hash);
}

/** 组装并向房间推送一次 progress 事件 */
async function pushProgress(taskId: string, currentStep: GenerationStep | null): Promise<void> {
  const status = await readStepStatus(taskId);
  const progress = computeProgress(status);
  const payload: ProgressPayload = { taskId, progress, currentStep, stepStatus: status };
  emitProgress(taskId, payload);
}

/** 某 step 开始：标记 running + 更新 DB currentStep + 推送进度 */
export async function markRunning(taskId: string, step: GenerationStep): Promise<void> {
  await setStepState(taskId, step, 'running');
  await db
    .update(tasks)
    .set({ currentStep: step, updatedAt: new Date() })
    .where(eq(tasks.id, taskId))
    .catch(() => {});
  await pushProgress(taskId, step);
}

/** 某 step 完成：标记 done + 推送每个素材 material_ready + 推送进度 */
export async function markDone(
  taskId: string,
  step: GenerationStep,
  materials: Material[]
): Promise<void> {
  await setStepState(taskId, step, 'done');
  for (const m of materials) emitMaterialReady(taskId, m);
  await db
    .update(tasks)
    .set({ currentStep: step, updatedAt: new Date() })
    .where(eq(tasks.id, taskId))
    .catch(() => {});
  await pushProgress(taskId, step);
}

/** 某 step 失败：标记 failed + 记录错误 + 推送 task_failed（不中断其他支线） */
export async function markFailed(
  taskId: string,
  step: GenerationStep,
  message: string
): Promise<void> {
  await setStepState(taskId, step, 'failed');
  await db
    .update(tasks)
    .set({ errorMessage: message, updatedAt: new Date() })
    .where(eq(tasks.id, taskId))
    .catch(() => {});
  emitTaskFailed(taskId, { taskId, step, message });
}

/**
 * 依赖编排：某 step 完成后调用，把「依赖已全部 done 且尚未入队」的下游 step 入队。
 * 幂等：已 enqueued/running/done 的 step 会被跳过。
 */
export async function advance(taskId: string): Promise<void> {
  const hash = await connection
    .hgetall(stepsKey(taskId))
    .catch(() => ({} as Record<string, string>));
  for (const meta of STEP_META) {
    const state = hash[meta.step];
    if (state === 'done' || state === 'enqueued' || state === 'running') continue;
    const deps = REQUIRES[meta.step];
    if (deps.every((d) => hash[d] === 'done')) {
      await connection.hset(stepsKey(taskId), meta.step, 'enqueued').catch(() => {});
      await generationQueue
        .add(
          meta.step,
          { taskId },
          {
            jobId: `${taskId}:${meta.step}`,
            attempts: 2,
            backoff: { type: 'exponential', delay: 2000 },
          }
        )
        .catch((e) => logger.error({ err: e, taskId, step: meta.step }, '入队失败'));
    }
  }
}
