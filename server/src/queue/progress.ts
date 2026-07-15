import type { StepStatus } from '@shopai/shared';
import { STEP_META } from '@shopai/shared';

/**
 * 按权重把步骤状态折算为 0-100 的整体进度。
 *
 * - done    → 计全权重
 * - running → 计半权重（表示该步正在进行）
 * - 其余    → 不计
 *
 * 这样进度数字会随步骤推进「递增流动」，且各步权重来自 STEP_META（分析10、
 * 文案5、主视觉15、单品10、探店25、促销25、TTS5、打包5，合计 100）。
 */
export function computeProgress(stepStatus: Record<string, StepStatus>): number {
  let acc = 0;
  for (const m of STEP_META) {
    const s = stepStatus[m.step] ?? 'waiting';
    if (s === 'done') acc += m.weight;
    else if (s === 'running') acc += m.weight * 0.5;
  }
  return Math.min(100, Math.max(0, Math.round(acc)));
}

/** 把 Redis Hash 里的 step 状态映射成进度计算所需的 Record */
export function toStepStatusRecord(
  hash: Record<string, string>
): Record<string, StepStatus> {
  const out: Record<string, StepStatus> = {};
  for (const [k, v] of Object.entries(hash)) {
    if (v === 'running' || v === 'done' || v === 'failed' || v === 'waiting') {
      out[k] = v;
    }
  }
  return out;
}
