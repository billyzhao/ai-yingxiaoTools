import { loadTaskContext } from '../context.js';
import { generateOnePoster } from '../../ai/poster.js';
import { saveMaterials, rawFromPoster, type JobResult } from './_utils.js';

/** 步骤 3：主视觉海报（1080×1920） */
export async function runPosterMainJob(taskId: string): Promise<JobResult> {
  const ctx = await loadTaskContext(taskId);
  const g = await generateOnePoster('main', ctx.analysis, ctx.intent, ctx.direction, ctx.outputDir);
  const saved = await saveMaterials(taskId, [rawFromPoster(g)]);
  return { materials: saved };
}
