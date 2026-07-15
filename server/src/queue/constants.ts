import type { GenerationStep } from '@shopai/shared';

/** BullMQ 队列名 */
export const QUEUE_NAME = 'shopai-generation';

/** Job 名称，与 GenerationStep 一一对应（8 个独立 Job） */
export const JobName = {
  Analyze: 'analyze',
  Copywriting: 'copywriting',
  PosterMain: 'poster_main',
  PosterProduct: 'poster_product',
  ExploreVideo: 'explore_video',
  PromoVideo: 'promo_video',
  TTS: 'tts',
  Pack: 'pack',
} as const;
export type JobNameValue = (typeof JobName)[keyof typeof JobName];

/** 每个 step 的上游依赖：全部完成后才入队该 step */
export const REQUIRES: Record<GenerationStep, GenerationStep[]> = {
  analyze: [],
  copywriting: ['analyze'],
  poster_main: ['analyze'],
  poster_product: ['analyze'],
  explore_video: ['analyze'],
  promo_video: ['analyze'],
  tts: ['explore_video', 'promo_video'],
  pack: ['copywriting', 'poster_main', 'poster_product', 'tts'],
};

/** Redis 中记录每个 step 状态的 Hash key（用于进度计算与断线恢复） */
export function stepsKey(taskId: string): string {
  return `shopai:steps:${taskId}`;
}

/** stepStatus → Redis Hash field value 的取值 */
export type StepState = 'waiting' | 'enqueued' | 'running' | 'done' | 'failed';
