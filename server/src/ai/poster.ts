import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import type { ShopAnalysis, MarketingDirection, MaterialType } from '@shopai/shared';
import {
  buildMainPosterPrompt,
  buildProductPosterPrompt,
  type PosterKind,
} from './prompts/poster.js';
import { generateImage } from './providers/gpt-image.js';

export interface GeneratedMaterial {
  type: MaterialType;
  title: string;
  description: string;
  filePath: string;
  url: string;
  fileName: string;
  width: number;
  height: number;
  mocked: boolean;
}

const SIZE_PX: Record<PosterKind, { w: number; h: number }> = {
  main: { w: 1080, h: 1920 },
  product: { w: 1080, h: 1080 },
};

const BUILDERS: Record<
  PosterKind,
  (a: ShopAnalysis, intent: string, d: MarketingDirection | null) => ReturnType<typeof buildMainPosterPrompt>
> = {
  main: buildMainPosterPrompt,
  product: buildProductPosterPrompt,
};

/**
 * 生成单张海报（主视觉 / 单品），供 I-4 的独立 Job 调用。
 * 不依赖数据库，便于脚本 / 沙箱自测。
 */
export async function generateOnePoster(
  kind: PosterKind,
  analysis: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null,
  outputDir: string = config.storage.outputDir
): Promise<GeneratedMaterial> {
  await fs.mkdir(outputDir, { recursive: true });
  const p = BUILDERS[kind](analysis, intent, direction);
  const { buffer, mocked } = await generateImage({ prompt: p.prompt, size: p.size });
  const fileName = `${randomUUID()}-${kind}.png`;
  const filePath = path.join(outputDir, fileName);
  await fs.writeFile(filePath, buffer);
  const { w, h } = SIZE_PX[kind];
  logger.info({ kind, fileName, mocked }, '海报已生成');
  return {
    type: kind === 'main' ? ('poster_main' as MaterialType) : ('poster_product' as MaterialType),
    title: p.title,
    description: `${kind === 'main' ? '主视觉海报' : '单品特写海报'} · ${p.subtitle}`,
    filePath,
    url: `${config.storage.assetBaseUrl}/${fileName}`,
    fileName,
    width: w,
    height: h,
    mocked,
  };
}

/** 兼容封装：一次生成主视觉 + 单品两张（I-3 端点 / 自测脚本） */
export async function generatePosters(
  analysis: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null,
  outputDir: string = config.storage.outputDir
): Promise<GeneratedMaterial[]> {
  const kinds: PosterKind[] = ['main', 'product'];
  const out: GeneratedMaterial[] = [];
  for (const k of kinds) {
    out.push(await generateOnePoster(k, analysis, intent, direction, outputDir));
  }
  return out;
}
