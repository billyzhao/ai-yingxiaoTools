import { spawn } from 'node:child_process';
import fs from 'node:fs';
import ffmpegStatic from 'ffmpeg-static';
import sharp from 'sharp';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';

/**
 * FFmpeg 助手。
 *
 * - 优先使用 ffmpeg-static 预编译二进制（已加入依赖，跨平台随 npm install 获取）
 * - 其次读环境变量 FFMPEG_PATH
 * - 最后回退到 PATH 上的 ffmpeg
 *
 * 无 ffmpeg 时视频生成相关能力不可用，调用方应给出友好错误（见 T3.8）。
 */

export function getFfmpegPath(): string | null {
  if (ffmpegStatic && typeof ffmpegStatic === 'string' && fs.existsSync(ffmpegStatic)) {
    return ffmpegStatic;
  }
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  return null;
}

export function isFfmpegAvailable(): boolean {
  return getFfmpegPath() != null;
}

/** 运行 ffmpeg，返回 Promise。stdout/stderr 被忽略，失败抛出带错误信息的异常。 */
export function runFfmpeg(args: string[]): Promise<void> {
  const bin = getFfmpegPath() ?? 'ffmpeg';
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    p.stderr?.on('data', (d: Buffer) => (stderr += d.toString()));
    p.on('error', (e) => reject(e));
    p.on('close', (code) => {
      if (code === 0) return resolve();
      reject(new Error(`ffmpeg 退出码 ${code}：${stderr.slice(-600)}`));
    });
  });
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * 用 sharp 渲染一张「视频封面/占位」PNG（含标题 + 副标题 + 配色块）。
 * 复用与 gpt-image 占位图一致的视觉语言，避免 ffmpeg drawtext 的字体依赖。
 */
export async function renderPosterPng(opts: {
  title: string;
  subtitle: string;
  width?: number;
  height?: number;
  palette?: string[];
}): Promise<Buffer> {
  const w = opts.width ?? 1080;
  const h = opts.height ?? 1920;
  const palette = opts.palette?.length ? opts.palette : ['#C41E3A', '#FFD56B', '#1A1A1A', '#FFF5E6', '#8B0000'];
  const blocks = palette
    .map((c, i) => {
      const bw = w / palette.length;
      return `<rect x="${i * bw}" y="${h - 40}" width="${bw}" height="40" fill="${c}"/>`;
    })
    .join('');
  const title = opts.title.length > 40 ? opts.title.slice(0, 40) + '…' : opts.title;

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
      font-family="sans-serif" font-weight="bold" text-anchor="middle">${escapeXml(opts.subtitle)}</text>
    <text x="50%" y="${h * 0.45}" fill="#FFD56B" font-size="${Math.round(w * 0.055)}"
      font-family="sans-serif" font-weight="bold" text-anchor="middle">${escapeXml(title)}</text>
    <text x="50%" y="${h * 0.55}" fill="#CCCCCC" font-size="${Math.round(w * 0.028)}"
      font-family="sans-serif" font-weight="bold" text-anchor="middle">商拍AI · 视频预览（演示占位）</text>
    ${blocks}
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}

/**
 * 用一张静态封面图 + 静音轨道生成一段「占位视频」（无 AI key 时的兜底）。
 * 时长、分辨率可调，保证前端 <video> 可直接播放、时长正确。
 */
export async function makePlaceholderVideo(opts: {
  outputPath: string;
  durationSec: number;
  coverPng: Buffer;
  width?: number;
  height?: number;
}): Promise<void> {
  const w = opts.width ?? 1080;
  const h = opts.height ?? 1920;
  const coverPath = opts.outputPath + '.cover.png';
  await sharp(opts.coverPng).resize(w, h, { fit: 'cover' }).toFile(coverPath);

  await runFfmpeg([
    '-y',
    '-loop', '1',
    '-i', coverPath,
    '-f', 'lavfi',
    '-i', `anullsrc=r=24000:cl=mono`,
    '-t', String(opts.durationSec),
    '-r', '25',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-shortest',
    opts.outputPath,
  ]);
  fs.promises.unlink(coverPath).catch(() => {});
}

/**
 * 将视频文件与音频(WAV)合成为带配音的最终 MP4。
 * 音频编码为 aac；视频流直接 copy。
 */
export async function muxAudioIntoVideo(opts: {
  videoPath: string;
  audioPath: string;
  outputPath: string;
}): Promise<void> {
  await runFfmpeg([
    '-y',
    '-i', opts.videoPath,
    '-i', opts.audioPath,
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-shortest',
    opts.outputPath,
  ]);
}

export const ffmpegHelper = { getFfmpegPath, isFfmpegAvailable, runFfmpeg, renderPosterPng, makePlaceholderVideo, muxAudioIntoVideo };
export default ffmpegHelper;
