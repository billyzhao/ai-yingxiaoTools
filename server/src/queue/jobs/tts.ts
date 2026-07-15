import { loadTaskContext, buildVideoSpecs } from '../context.js';
import { muxNarration, useVideoPlaceholder } from '../../ai/video.js';
import { getMaterialsByTask, updateMaterial } from '../../modules/materials/materialService.js';
import { logger } from '../../utils/logger.js';
import type { Material, MaterialType } from '@shopai/shared';
import type { GeneratedMaterial } from '../../ai/video.js';
import type { JobResult } from './_utils.js';

/**
 * 步骤 7：配音合成。
 * 依赖 explore_video / promo_video 两个无声视频已生成。
 * 读取它们 → 合成 TTS 配音 → 更新素材 filePath/url 为最终带音轨版本。
 */
export async function runTtsJob(taskId: string): Promise<JobResult> {
  // 视频走占位（无声封面）时，配音合成无意义，直接完成以保证整条链路跑通
  if (useVideoPlaceholder()) {
    return { materials: [] };
  }
  const ctx = await loadTaskContext(taskId);
  const specs = buildVideoSpecs(ctx);
  const existing = await getMaterialsByTask(taskId);
  const updated: Material[] = [];

  for (const spec of specs) {
    const type: MaterialType = spec.kind === 'explore' ? 'explore_video' : 'promo_video';
    const target = existing.find((m) => m.type === type);
    if (!target || !target.filePath) {
      logger.warn({ taskId, type }, 'tts: 未找到对应无声视频，跳过');
      continue;
    }
    const base: GeneratedMaterial = {
      type,
      title: target.title,
      description: target.description ?? '',
      filePath: target.filePath,
      url: target.url ?? '',
      fileName: '',
      width: 1080,
      height: 1920,
      durationSec: target.durationSec,
      content: target.content,
      mocked: false,
    };
    const withAudio = await muxNarration(base, spec, ctx.outputDir);
    const saved = await updateMaterial(target.id, {
      filePath: withAudio.filePath,
      url: withAudio.url,
      description: withAudio.description,
      mocked: withAudio.mocked,
    });
    if (saved) updated.push(saved);
  }

  return { materials: updated };
}
