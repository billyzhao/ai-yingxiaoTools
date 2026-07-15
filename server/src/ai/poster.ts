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

/**
 * 核心：根据分析结果生成主视觉 + 单品两张海报。
 * 不依赖数据库，便于在脚本 / 沙箱中自测。
 */
export async function generatePosters(
  analysis: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null,
  outputDir: string = config.storage.outputDir
): Promise<GeneratedMaterial[]> {
  await fs.mkdir(outputDir, { recursive: true });

  const specs = [
    { kind: 'main' as const, build: buildMainPosterPrompt },
    { kind: 'product' as const, build: buildProductPosterPrompt },
  ];

  const results: GeneratedMaterial[] = [];
  for (const spec of specs) {
    const p = spec.build(analysis, intent, direction);
    const { buffer, mocked } = await generateImage({
      prompt: p.prompt,
      size: p.size,
    });
    const fileName = `${randomUUID()}-${spec.kind}.png`;
    const filePath = path.join(outputDir, fileName);
    await fs.writeFile(filePath, buffer);
    const { w, h } = SIZE_PX[spec.kind];
    results.push({
      type:
        spec.kind === 'main'
          ? ('poster_main' as MaterialType)
          : ('poster_product' as MaterialType),
      title: p.title,
      description: `${spec.kind === 'main' ? '主视觉海报' : '单品特写海报'} · ${p.subtitle}`,
      filePath,
      url: `${config.storage.assetBaseUrl}/${fileName}`,
      fileName,
      width: w,
      height: h,
      mocked,
    });
    logger.info(
      { kind: spec.kind, fileName, mocked },
      '海报已生成'
    );
  }
  return results;
}
