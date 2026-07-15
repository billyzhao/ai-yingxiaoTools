import OpenAI from 'openai';
import sharp from 'sharp';
import { config } from '../../config/index.js';
import { logger } from '../../utils/logger.js';

/**
 * GPT Image V2 Provider
 *
 * 封装文生图 / 图生图能力（以 OpenAI gpt-image-1 为默认实现）。
 * 当未配置 OPENAI_API_KEY 时，自动回退到本地 sharp 生成的「占位海报」，
 * 保证无密钥环境也能跑通整条链路（下载 / 预览 / 前端演示）。
 */

export type GptImageSize = '1024x1536' | '1024x1024' | '1536x1024' | 'auto';

export interface GenerateImageOptions {
  prompt: string;
  size?: GptImageSize;
  /** 图生图参考图，base64 字符串（不带 data: 前缀） */
  referenceImages?: string[];
  quality?: 'low' | 'medium' | 'high';
  /** 失败时自动重试次数，默认 1 */
  retries?: number;
}

export interface GenerateImageResult {
  /** 图片二进制 */
  buffer: Buffer;
  /** 是否走了本地 mock（无 API key 或调用失败兜底） */
  mocked: boolean;
}

function getClient(): OpenAI | null {
  if (!config.ai.openaiApiKey) return null;
  return new OpenAI({
    apiKey: config.ai.openaiApiKey,
    baseURL: config.ai.openaiBaseUrl || undefined,
  });
}

/**
 * 生成一张图片，返回 PNG 二进制。
 * 真实调用失败时（key 无效 / 超时）自动回退到占位图，保证链路不中断。
 */
export async function generateImage(
  opts: GenerateImageOptions
): Promise<GenerateImageResult> {
  const size = opts.size ?? '1024x1536';
  const retries = opts.retries ?? 1;

  const client = getClient();
  if (client) {
    try {
      const params: OpenAI.ImageGenerateParams = {
        model: config.ai.gptImageModel,
        prompt: opts.prompt,
        size: size as OpenAI.ImageGenerateParams['size'],
        n: 1,
        quality: (opts.quality ?? 'high') as OpenAI.ImageGenerateParams['quality'],
      };
      if (opts.referenceImages && opts.referenceImages.length > 0) {
        // gpt-image-1 支持以 image 传入参考图做图生图
        (params as unknown as Record<string, unknown>).image = opts.referenceImages;
      }

      let lastErr: unknown;
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          logger.info(
            { model: params.model, size, attempt },
            '调用 GPT Image 生成图片'
          );
          const resp = await client.images.generate(params);
          const b64 = resp.data?.[0]?.b64_json;
          if (!b64) throw new Error('API 未返回图片数据');
          return { buffer: Buffer.from(b64, 'base64'), mocked: false };
        } catch (e) {
          lastErr = e;
          logger.warn({ attempt, err: (e as Error).message }, 'GPT Image 调用失败，准备重试');
        }
      }
      logger.error({ err: (lastErr as Error)?.message }, 'GPT Image 重试后仍失败，回退占位图');
      return { buffer: await buildPlaceholder(opts.prompt, size), mocked: true };
    } catch (e) {
      logger.error({ err: (e as Error).message }, 'GPT Image 异常，回退占位图');
      return { buffer: await buildPlaceholder(opts.prompt, size), mocked: true };
    }
  }

  // 无 key：直接本地占位图
  logger.info({ size }, '未配置 OPENAI_API_KEY，使用占位海报');
  return { buffer: await buildPlaceholder(opts.prompt, size), mocked: true };
}

/**
 * 用 sharp 渲染一张 SVG 占位海报（含标题文字 + 配色块），输出 PNG。
 * 仅用于无密钥 / 失败兜底的演示场景。
 */
async function buildPlaceholder(prompt: string, size: GptImageSize): Promise<Buffer> {
  const [wStr, hStr] = size === 'auto' ? ['1024', '1024'] : size.split('x');
  const w = Number(wStr);
  const h = Number(hStr);

  const palette = ['#C41E3A', '#FFD56B', '#1A1A1A', '#FFF5E6', '#8B0000'];
  const blocks = palette
    .map((c, i) => {
      const bw = w / palette.length;
      return `<rect x="${i * bw}" y="${h - 40}" width="${bw}" height="40" fill="${c}"/>`;
    })
    .join('');

  const title = prompt.length > 60 ? prompt.slice(0, 60) + '…' : prompt;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1A1A1A"/>
        <stop offset="100%" stop-color="#3A0D0D"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect x="${w * 0.1}" y="${h * 0.32}" width="${w * 0.8}" height="4" fill="#FFD56B"/>
    <text x="50%" y="${h * 0.2}" fill="#FFFFFF" font-size="${Math.round(w * 0.05)}"
      font-family="sans-serif" font-weight="bold" text-anchor="middle">${escapeXml('商拍AI · 海报预览')}</text>
    <text x="50%" y="${h * 0.45}" fill="#FFD56B" font-size="${Math.round(w * 0.045)}"
      font-family="sans-serif" font-weight="bold" text-anchor="middle">${escapeXml(title)}</text>
    <text x="50%" y="${h * 0.55}" fill="#CCCCCC" font-size="${Math.round(w * 0.03)}"
      font-family="sans-serif" text-anchor="middle">（演示占位图 · 配置 OPENAI_API_KEY 后生成真实海报）</text>
    ${blocks}
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
