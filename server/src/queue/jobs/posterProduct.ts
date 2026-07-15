import { loadTaskContext } from '../context.js';
import { generateOnePoster } from '../../ai/poster.js';
import { saveMaterials, rawFromPoster, type JobResult } from './_utils.js';

/** 步骤 4：单品特写海报（1080×1080） */
export async function runPosterProductJob(taskId: string): Promise<JobResult> {
  const ctx = await loadTaskContext(taskId);
  const g = await generateOnePoster('product', ctx.analysis, ctx.intent, ctx.direction, ctx.outputDir);
  const saved = await saveMaterials(taskId, [rawFromPoster(g)]);
  return { materials: saved };
}
