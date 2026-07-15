import { loadTaskContext } from '../context.js';
import { buildCopywriting } from '../../ai/prompts/copywriting.js';
import { saveMaterials, type RawMaterial, type JobResult } from './_utils.js';

/** 步骤 2：朋友圈文案（2 套，确定性模板，无需 API） */
export async function runCopywritingJob(taskId: string): Promise<JobResult> {
  const ctx = await loadTaskContext(taskId);
  const copies = buildCopywriting(ctx.analysis, ctx.intent, ctx.direction);
  const items: RawMaterial[] = copies.map((c) => ({
    type: 'copywriting',
    title: `朋友圈文案 · ${c.tone}`,
    description: c.tone,
    filePath: '',
    url: '',
    width: 0,
    height: 0,
    durationSec: null,
    content: c.text,
    mocked: false,
  }));
  const saved = await saveMaterials(taskId, items);
  return { materials: saved };
}
