import { logger } from '../utils/logger.js';
import { runAnalyzeJob } from './analyzeRunner.js';

/**
 * 任务队列初始化（I-1 占位）。
 *
 * I-1 阶段分析任务直接执行（fire-and-forget），不阻塞任务创建响应。
 * I-4 迭代将在此接入 BullMQ + Redis，实现重试、进度回调与并行调度。
 */
export async function initQueue(): Promise<void> {
  logger.info('[queue] I-1 阶段：分析任务直接执行（I-4 接入 BullMQ + Redis）');
}

/** 触发一次风格分析（异步，不阻塞调用方） */
export async function triggerAnalyze(taskId: string): Promise<void> {
  runAnalyzeJob(taskId).catch((err) =>
    logger.error({ err, taskId }, '分析任务执行失败')
  );
}
