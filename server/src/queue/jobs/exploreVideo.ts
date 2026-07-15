import { loadTaskContext, buildVideoSpecs } from '../context.js';
import { renderVideoBody } from '../../ai/video.js';
import { saveMaterials, rawFromVideo, type JobResult } from './_utils.js';

/** 步骤 5：探店视频（无声本体，~30s）。配音由独立 tts Job 合成。 */
export async function runExploreVideoJob(taskId: string): Promise<JobResult> {
  const ctx = await loadTaskContext(taskId);
  const spec = buildVideoSpecs(ctx).find((s) => s.kind === 'explore');
  if (!spec) throw new Error('未找到探店视频分镜');
  const g = await renderVideoBody(spec, ctx.analysis, ctx.outputDir);
  const saved = await saveMaterials(taskId, [rawFromVideo(g)]);
  return { materials: saved };
}
