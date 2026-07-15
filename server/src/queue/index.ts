import { logger } from '../utils/logger.js';
import { startWorker, closeWorker } from './worker.js';
import { connection } from './redis.js';
import { stepsKey } from './constants.js';
import { generationQueue } from './instance.js';
import { advance } from './state.js';

/**
 * 任务队列初始化（I-4）。
 *
 * 启动 BullMQ Worker；Queue 实例在 instance.ts 中创建。
 * 8 个独立 Job（analyze / copywriting / poster-main / poster-product /
 * explore-video / promo-video / tts / pack）由 Worker 调度，依赖编排见 state.advance。
 */
export function initQueue(): void {
  startWorker();
  logger.info('[queue] BullMQ 队列已初始化');
}

export async function closeQueue(): Promise<void> {
  await closeWorker()?.catch(() => {});
  await generationQueue.close().catch(() => {});
}

/** 任务创建后：入队分析 Job（不阻塞 HTTP 响应） */
export async function triggerAnalyze(taskId: string): Promise<void> {
  await connection.hset(stepsKey(taskId), 'analyze', 'enqueued').catch(() => {});
  try {
    await generationQueue.add(
      'analyze',
      { taskId },
      { jobId: `${taskId}:analyze`, attempts: 2, backoff: { type: 'exponential', delay: 2000 } }
    );
  } catch (e) {
    logger.error({ err: e, taskId }, '入队 analyze 失败');
  }
}

/** 商家确认营销方向后：启动后续 7 个生成 Job（analyze 已完成） */
export async function enqueueGenerate(taskId: string): Promise<void> {
  try {
    await advance(taskId);
  } catch (e) {
    logger.error({ err: e, taskId }, 'enqueueGenerate 失败');
  }
}
