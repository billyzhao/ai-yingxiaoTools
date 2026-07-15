import { config } from '../../config/index.js';
import { logger } from '../../utils/logger.js';

/**
 * Seedance 视频生成 Provider
 *
 * 真实实现走「火山方舟 Ark」视觉生成异步任务接口（submit + poll）。
 * 当未配置 SEEDANCE_API_KEY 时，返回 mocked=true 且不产出视频 buffer，
 * 由编排层（ai/video.ts）用 ffmpeg 生成占位视频，保证链路不中断。
 *
 * ⚠️ 真实调用路径（含模型名 / 端点 / 轮询字段）需在你提供 API Key 后在
 *    本地联调验证，沙箱无 key 仅验证 mock 兜底路径。
 */

export type SeedanceRatio = '9:16' | '16:9' | '1:1';

export interface GenerateVideoOptions {
  /** 文生视频 prompt（即梦/Seedance 文本指令） */
  prompt: string;
  /** 图生视频参考图（base64 data URL，可选） */
  imageDataUrl?: string;
  /** 期望时长（秒）。真实 Seedance 单段通常 5/10s，长视频需多段拼接（后续迭代） */
  durationSec?: number;
  ratio?: SeedanceRatio;
  /** 失败时自动重试次数，默认 1 */
  retries?: number;
  /** 单次任务轮询总超时（毫秒），默认 180000 */
  timeoutMs?: number;
}

export interface GenerateVideoResult {
  /** 视频二进制（mock 时为 null，由编排层兜底） */
  buffer: Buffer | null;
  /** 是否走了本地 mock 兜底 */
  mocked: boolean;
  durationSec: number;
  width: number;
  height: number;
}

const DEFAULT_RATIO_DIM: Record<SeedanceRatio, { w: number; h: number }> = {
  '9:16': { w: 1080, h: 1920 },
  '16:9': { w: 1920, h: 1080 },
  '1:1': { w: 1080, h: 1080 },
};

function getClientConfig() {
  const apiKey = config.ai.seedanceApiKey;
  const baseUrl =
    config.ai.seedanceBaseUrl?.trim() ||
    'https://ark.cn-beijing.volces.com/api/v3/contents_generation';
  return { apiKey, baseUrl };
}

/** 提交异步任务，返回 task id */
async function submitTask(opts: GenerateVideoOptions, apiKey: string, baseUrl: string): Promise<string> {
  const ratio = opts.ratio ?? '9:16';
  const content: Array<Record<string, unknown>> = [{ type: 'text', text: opts.prompt }];
  if (opts.imageDataUrl) {
    content.push({ type: 'image_url', image_url: { url: opts.imageDataUrl } });
  }
  const resp = await fetch(`${baseUrl}/tasks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'seedance-1.0',
      content,
      // 真实 Seedance 支持 5/10，长视频需多段拼接，这里取上限
      duration: '10',
      ratio,
      resolution: '1080p',
    }),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Seedance 提交失败 ${resp.status}: ${txt.slice(0, 300)}`);
  }
  const json = (await resp.json()) as { id?: string };
  if (!json.id) throw new Error('Seedance 未返回任务 id');
  return json.id;
}

/** 轮询任务状态，成功返回视频 URL */
async function pollTask(taskId: string, apiKey: string, baseUrl: string, timeoutMs: number): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  // 火山方舟任务接口支持 ?wait 或轮询，这里用轮询
  while (Date.now() < deadline) {
    const resp = await fetch(`${baseUrl}/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`Seedance 查询失败 ${resp.status}: ${txt.slice(0, 300)}`);
    }
    const json = (await resp.json()) as {
      status?: string;
      content?: Array<{ type: string; url?: string }>;
    };
    if (json.status === 'succeeded') {
      const video = json.content?.find((c) => c.type === 'video' || c.url);
      if (!video?.url) throw new Error('Seedance 任务成功但未返回视频 URL');
      return video.url;
    }
    if (json.status === 'failed') throw new Error('Seedance 任务失败');
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error('Seedance 轮询超时');
}

async function downloadVideo(url: string): Promise<Buffer> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`下载 Seedance 视频失败 ${resp.status}`);
  const ab = await resp.arrayBuffer();
  return Buffer.from(ab);
}

/**
 * 生成一段视频。
 * 无 key / 调用失败时返回 mocked=true（buffer=null），交由编排层兜底。
 */
export async function generateVideo(opts: GenerateVideoOptions): Promise<GenerateVideoResult> {
  const ratio = opts.ratio ?? '9:16';
  const dims = DEFAULT_RATIO_DIM[ratio];
  const requested = opts.durationSec ?? 10;

  const { apiKey, baseUrl } = getClientConfig();
  if (!apiKey) {
    logger.info({ ratio }, '未配置 SEEDANCE_API_KEY，使用占位视频兜底');
    return { buffer: null, mocked: true, durationSec: requested, width: dims.w, height: dims.h };
  }

  const retries = opts.retries ?? 1;
  const timeoutMs = opts.timeoutMs ?? 180000;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      logger.info({ attempt, ratio }, '调用 Seedance 生成视频');
      const taskId = await submitTask(opts, apiKey, baseUrl);
      const url = await pollTask(taskId, apiKey, baseUrl, timeoutMs);
      const buffer = await downloadVideo(url);
      // 真实单段最长 10s，按请求时长裁剪/标注
      return { buffer, mocked: false, durationSec: Math.min(requested, 10), width: dims.w, height: dims.h };
    } catch (e) {
      lastErr = e;
      logger.warn({ attempt, err: (e as Error).message }, 'Seedance 调用失败，准备重试');
    }
  }
  logger.error({ err: (lastErr as Error)?.message }, 'Seedance 重试后仍失败，回退占位视频');
  return { buffer: null, mocked: true, durationSec: requested, width: dims.w, height: dims.h };
}
