import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import type { ShopAnalysis, MarketingDirection, MaterialType } from '@shopai/shared';
import { buildVideoPrompts, type VideoPromptSpec } from './prompts/video.js';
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
 * I-4 拆分点：生成「单个无声视频本体」（探店 / 促销）。
 * 不在此合成配音——配音交由独立 tts Job 通过 muxNarration 完成，
 * 以便进度可拆为 探店视频(25%) / 促销短片(25%) / 配音合成(5%) 三段独立推进。
 */
export async function renderVideoBody(
  spec: VideoPromptSpec,
  analysis: ShopAnalysis,
  outputDir: string = config.storage.outputDir
): Promise<GeneratedMaterial> {
  if (!isFfmpegAvailable()) {
    throw new Error(
      '当前环境未检测到 FFmpeg，无法生成或合成视频。请在本地安装 FFmpeg（或设置 FFMPEG_PATH 环境变量）后重试。'
    );
  }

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

  const mocked = video.mocked;
  logger.info({ kind: spec.kind, rawName, mocked }, '无声视频本体已生成');
  return {
    type: spec.kind === 'explore' ? ('explore_video' as MaterialType) : ('promo_video' as MaterialType),
    title: spec.title,
    description: `${spec.kind === 'explore' ? '探店短视频' : '促销短片'} · 配音合成中 · ${spec.durationSec}s`,
    filePath: rawPath,
    url: `${config.storage.assetBaseUrl}/${rawName}`,
    fileName: rawName,
    width: 1080,
    height: 1920,
    durationSec: spec.durationSec,
    content: null,
    mocked,
  };
}

/**
 * 给已生成的无声视频合成配音（火山 TTS / 占位 WAV），覆盖更新 filePath/url。
 * 返回更新后的素材（type/title/description 不变，仅媒体文件换成最终带音轨版本）。
 */
export async function muxNarration(
  base: GeneratedMaterial,
  spec: VideoPromptSpec,
  outputDir: string = config.storage.outputDir
): Promise<GeneratedMaterial> {
  const tts = await synthToWav(spec.narration, { durationSec: spec.durationSec });
  const wavName = `${randomUUID()}-${spec.kind}.wav`;
  const wavPath = path.join(outputDir, wavName);
  await fs.writeFile(wavPath, tts.buffer);

  const finalName = `${randomUUID()}-${spec.kind}.final.mp4`;
  const finalPath = path.join(outputDir, finalName);
  await muxAudioIntoVideo({ videoPath: base.filePath, audioPath: wavPath, outputPath: finalPath });

  // 清理中间文件（无声本体 + 临时配音）
  await fs.unlink(base.filePath).catch(() => {});
  await fs.unlink(wavPath).catch(() => {});

  logger.info({ kind: spec.kind, finalName, mocked: base.mocked || tts.mocked }, '配音已合成');
  return {
    ...base,
    description: `${spec.kind === 'explore' ? '探店短视频' : '促销短片'} · 含 TTS 配音 · ${spec.durationSec}s`,
    filePath: finalPath,
    url: `${config.storage.assetBaseUrl}/${finalName}`,
    fileName: finalName,
    mocked: base.mocked || tts.mocked,
  };
}

/**
 * 兼容封装（I-3 端点 / 自测脚本使用）：= 对每个 spec 调
 * renderVideoBody + muxNarration，并追加 2 套朋友圈文案。
 */
export async function generateVideos(
  analysis: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null,
  outputDir: string = config.storage.outputDir
): Promise<GeneratedMaterial[]> {
  if (!isFfmpegAvailable()) {
    throw new Error(
      '当前环境未检测到 FFmpeg，无法生成或合成视频。请在本地安装 FFmpeg（或设置 FFMPEG_PATH 环境变量）后重试。'
    );
  }

  await fs.mkdir(outputDir, { recursive: true });

  const specs = buildVideoPrompts(analysis, intent, direction);
  const results: GeneratedMaterial[] = [];

  for (const spec of specs) {
    const body = await renderVideoBody(spec, analysis, outputDir);
    const withAudio = await muxNarration(body, spec, outputDir);
    results.push(withAudio);
  }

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
