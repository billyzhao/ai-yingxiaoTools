import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import type { ShopAnalysis, MarketingDirection, MaterialType } from '@shopai/shared';
import { buildVideoPrompts } from './prompts/video.js';
import { buildCopywriting } from './prompts/copywriting.js';
import { generateVideo } from './providers/seedance.js';
import { synthToWav } from './providers/volcano-tts.js';
import {
  isFfmpegAvailable,
  renderPosterPng,
  makePlaceholderVideo,
  muxAudioIntoVideo,
} from '../ffmpeg.js';

export interface GeneratedMaterial {
  type: MaterialType;
  title: string;
  description: string;
  filePath: string;
  url: string;
  fileName: string;
  width: number;
  height: number;
  durationSec: number | null;
  content: string | null;
  mocked: boolean;
}

/**
 * 核心：根据分析结果生成「探店视频 + 促销短片」（Seedance + 火山 TTS 配音合成），
 * 以及 2 套朋友圈文案。
 * 不依赖数据库，便于在脚本 / 沙箱中自测。
 *
 * 兜底策略（与 I-2 海报一致）：
 * - 无 SEEDANCE_API_KEY → 用 ffmpeg 生成占位视频（保证可播放、时长正确）
 * - 无火山 TTS Key → 用纯 Node 生成占位 WAV 配音
 * - 任意一步失败 → 同步骤回退占位，保证整条链路不中断
 */
export async function generateVideos(
  analysis: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null,
  outputDir: string = config.storage.outputDir
): Promise<GeneratedMaterial[]> {
  if (!isFfmpegAvailable()) {
    // T3.8：无 FFmpeg 环境时返回友好错误，而非崩溃
    throw new Error(
      '当前环境未检测到 FFmpeg，无法生成或合成视频。请在本地安装 FFmpeg（或设置 FFMPEG_PATH 环境变量）后重试。'
    );
  }

  await fs.mkdir(outputDir, { recursive: true });

  const specs = buildVideoPrompts(analysis, intent, direction);
  const results: GeneratedMaterial[] = [];

  for (const spec of specs) {
    // 1) 生成视频本体（真实 Seedance 或 ffmpeg 占位）
    const video = await generateVideo({
      prompt: spec.prompt,
      durationSec: spec.durationSec,
      ratio: '9:16',
    });
    const rawName = `${randomUUID()}-${spec.kind}.mp4`;
    const rawPath = path.join(outputDir, rawName);

    if (video.buffer) {
      await fs.writeFile(rawPath, video.buffer);
    } else {
      const cover = await renderPosterPng({
        title: spec.title,
        subtitle: analysis.shop_name,
        palette: analysis.color_palette,
      });
      await makePlaceholderVideo({
        outputPath: rawPath,
        durationSec: spec.durationSec,
        coverPng: cover,
        width: 1080,
        height: 1920,
      });
    }

    // 2) 生成配音（真实火山 TTS 或占位 WAV）
    const tts = await synthToWav(spec.narration, { durationSec: spec.durationSec });
    const wavName = `${randomUUID()}-${spec.kind}.wav`;
    const wavPath = path.join(outputDir, wavName);
    await fs.writeFile(wavPath, tts.buffer);

    // 3) 合成：视频 + 配音 → 最终 MP4
    const finalName = `${randomUUID()}-${spec.kind}.final.mp4`;
    const finalPath = path.join(outputDir, finalName);
    await muxAudioIntoVideo({ videoPath: rawPath, audioPath: wavPath, outputPath: finalPath });

    // 清理中间文件
    await fs.unlink(rawPath).catch(() => {});
    await fs.unlink(wavPath).catch(() => {});

    const mocked = video.mocked || tts.mocked;
    results.push({
      type: spec.kind === 'explore' ? ('explore_video' as MaterialType) : ('promo_video' as MaterialType),
      title: spec.title,
      description: `${spec.kind === 'explore' ? '探店短视频' : '促销短片'} · 含 TTS 配音 · ${spec.durationSec}s`,
      filePath: finalPath,
      url: `${config.storage.assetBaseUrl}/${finalName}`,
      fileName: finalName,
      width: 1080,
      height: 1920,
      durationSec: spec.durationSec,
      content: null,
      mocked,
    });
    logger.info({ kind: spec.kind, finalName, mocked }, '视频已生成');
  }

  // 4) 朋友圈文案（2 套，确定性模板，无需 API）
  const copies = buildCopywriting(analysis, intent, direction);
  for (const c of copies) {
    results.push({
      type: 'copywriting' as MaterialType,
      title: `朋友圈文案 · ${c.tone}`,
      description: c.tone,
      filePath: '',
      url: '',
      fileName: '',
      width: 0,
      height: 0,
      durationSec: null,
      content: c.text,
      mocked: false,
    });
  }

  return results;
}
