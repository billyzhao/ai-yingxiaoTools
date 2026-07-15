import { Worker, type Job } from 'bullmq';
import { createConnection } from './redis.js';
import { QUEUE_NAME } from './constants.js';
import { logger } from '../utils/logger.js';
import { markRunning, markDone, markFailed, advance } from './state.js';
import { emitTaskCompleted } from '../ws/index.js';
import { runAnalyzeJob } from './jobs/analyze.js';
import { runCopywritingJob } from './jobs/copywriting.js';
import { runPosterMainJob } from './jobs/posterMain.js';
import { runPosterProductJob } from './jobs/posterProduct.js';
import { runExploreVideoJob } from './jobs/exploreVideo.js';
import { runPromoVideoJob } from './jobs/promoVideo.js';
import { runTtsJob } from './jobs/tts.js';
import { runPackJob } from './jobs/pack.js';
import type { JobResult } from './jobs/_utils.js';
import type { GenerationStep } from '@shopai/shared';

const HANDLERS: Record<string, (taskId: string) => Promise<JobResult>> = {
  analyze: runAnalyzeJob,
  copywriting: runCopywritingJob,
  poster_main: runPosterMainJob,
  poster_product: runPosterProductJob,
  explore_video: runExploreVideoJob,
  promo_video: runPromoVideoJob,
  tts: runTtsJob,
  pack: runPackJob,
};

let worker: Worker | null = null;

/** 启动 BullMQ Worker，按 Job 名分发到对应 handler，并统一处理状态/进度/编排 */
export function startWorker(): Worker {
  worker = new Worker(
    QUEUE_NAME,
    async (job: Job) => {
      const taskId = (job.data as { taskId: string }).taskId;
      const step = job.name as GenerationStep;
      const handler = HANDLERS[step];
      if (!handler) {
        logger.error({ step }, '未知 Job 类型');
        return;
      }
      try {
        await markRunning(taskId, step);
        const result = await handler(taskId);
        await markDone(taskId, step, result.materials);
        await advance(taskId);
        if (step === 'pack') {
          emitTaskCompleted(taskId, { taskId, progress: 100 });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        logger.error({ err, taskId, step }, 'Job 执行失败');
        await markFailed(taskId, step, message);
      }
    },
    {
      // 同 instance.ts：桥接 ioredis 双包类型冲突
      connection: createConnection() as never,
      // 并发 2：避免视频编码（ffmpeg CPU 密集）在多核弱的机器上相互争抢导致整体变慢
      concurrency: 2,
    }
  );

  worker.on('failed', (job, err) => {
    logger.error({ err, name: job?.name }, 'Worker Job 失败');
  });
  worker.on('error', (err: Error) => {
    logger.warn({ err: err.message }, '[queue] Worker 连接错误（将自动重连）');
  });

  logger.info('[queue] Worker 已启动');
  return worker;
}

export function closeWorker(): Promise<void> | undefined {
  return worker?.close();
}
