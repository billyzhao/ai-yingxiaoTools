import { loadTaskContext, buildVideoSpecs } from '../context.js';
import { renderVideoBody } from '../../ai/video.js';
import { saveMaterials, rawFromVideo, type JobResult } from './_utils.js';

/** 步骤 6：促销短片（无声本体，~15s）。配音由独立 tts Job 合成。 */
export async function runPromoVideoJob(taskId: string): Promise<JobResult> {
  const ctx = await loadTaskContext(taskId);
  const spec = buildVideoSpecs(ctx).find((s) => s.kind === 'promo');
  if (!spec) throw new Error('未找到促销短片分镜');
  const g = await renderVideoBody(spec, ctx.analysis, ctx.outputDir);
  const saved = await saveMaterials(taskId, [rawFromVideo(g)]);
  return { materials: saved };
}
