/**
 * I-3 自测脚本：视频 + TTS 配音链路
 *
 * 不依赖数据库 / API Key / Docker：
 * - 无 SEEDANCE_API_KEY → ffmpeg 占位视频
 * - 无火山 TTS Key → 纯 Node 占位 WAV
 * - 用 ffmpeg -i 校验产物：MP4 时长正确 + 含音轨
 *
 * 运行：npx tsx server/src/scripts/test-video.ts
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import ffmpegStatic from 'ffmpeg-static';
import { generateVideos } from '../ai/video.js';
import { isFfmpegAvailable, getFfmpegPath } from '../ffmpeg.js';
import type { ShopAnalysis, MaterialType } from '@shopai/shared';

const analysis: ShopAnalysis = {
  shop_name: '老成都火锅（龙华店）',
  category: '餐饮美食',
  sub_category: '川渝火锅',
  price_range: '60-80',
  target_audience: '年轻人、家庭聚餐',
  style: '工业风、暖色调',
  color_palette: ['#C41E3A', '#1A1A1A', '#FFF5E6', '#D4A574', '#8B0000'],
  features: ['鲜切毛肚', '手打虾滑', '秘制锅底'],
  atmosphere: '热闹、烟火气、适合聚会',
  city: '深圳',
  confidence: 0.78,
};

interface Probe {
  durationSec: number | null;
  hasVideo: boolean;
  hasAudio: boolean;
}

function probeWithFfmpeg(file: string, ffmpegBin: string): Promise<Probe> {
  return new Promise((resolve) => {
    const p = spawn(ffmpegBin, ['-i', file], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stderr?.on('data', (d: Buffer) => (out += d.toString()));
    p.on('close', () => {
      const durMatch = out.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      const durationSec = durMatch
        ? Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3])
        : null;
      const hasVideo = /Stream #\d+:\d+\(?[^)]*\)?:\s*Video/.test(out);
      const hasAudio = /Stream #\d+:\d+\(?[^)]*\)?:\s*Audio/.test(out);
      resolve({ durationSec, hasVideo, hasAudio });
    });
  });
}

async function main() {
  const failures: string[] = [];
  const ffmpegBin = getFfmpegPath() ?? 'ffmpeg';

  console.log('=== I-3 视频 + TTS 自测 ===');
  if (!isFfmpegAvailable()) {
    console.error('❌ 未检测到 FFmpeg，无法运行自测。');
    process.exit(1);
  }
  console.log('FFmpeg:', ffmpegBin);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shopai-video-'));
  console.log('临时输出目录:', tmpDir);

  const materials = await generateVideos(analysis, '周末全场8折', null, tmpDir);
  console.log(`生成素材数：${materials.length}`);

  const videos = materials.filter(
    (m) => m.type === ('explore_video' as MaterialType) || m.type === ('promo_video' as MaterialType)
  );
  const copies = materials.filter((m) => m.type === ('copywriting' as MaterialType));

  // T3.1 / T3.2：视频文件有效、时长正确、含音轨
  for (const v of videos) {
    const tag = v.type === ('explore_video' as MaterialType) ? '探店视频' : '促销短片';
    const exists = await fs.stat(v.filePath).then((s) => s.size > 0).catch(() => false);
    if (!exists) {
      failures.push(`${tag}：文件不存在或为空`);
      continue;
    }
    const probe = await probeWithFfmpeg(v.filePath, ffmpegBin);
    const want = v.durationSec ?? 0;
    const durOk = probe.durationSec != null && Math.abs(probe.durationSec - want) <= 2;
    const audioOk = probe.hasAudio;
    const videoOk = probe.hasVideo;
    console.log(
      `· ${tag}：${want}s → 实测 ${probe.durationSec?.toFixed(1)}s | 视频流:${videoOk} 音轨:${audioOk} | ${durOk && audioOk && videoOk ? 'PASS' : 'FAIL'}`
    );
    if (!durOk) failures.push(`${tag}：时长不符（期望~${want}s，实测${probe.durationSec}）`);
    if (!audioOk) failures.push(`${tag}：缺少音轨`);
    if (!videoOk) failures.push(`${tag}：缺少视频流`);
  }

  // T3.5：朋友圈文案 2 套
  if (copies.length < 2) failures.push(`朋友圈文案不足 2 套（实际 ${copies.length}）`);
  copies.forEach((c, i) =>
    console.log(`· 文案#${i + 1} [${c.title}]：${c.content ? '有内容 ' + c.content.length + '字' : 'EMPTY'}`)
  );
  if (copies.some((c) => !c.content)) failures.push('存在空文案');

  // 清理
  await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});

  console.log('\n=== 结果 ===');
  if (failures.length) {
    console.error('❌ 自测未通过：');
    failures.forEach((f) => console.error('  - ' + f));
    process.exit(1);
  }
  console.log('✅ 全部自测用例通过（mock 兜底模式）');
  console.log('   说明：未配置 SEEDANCE_API_KEY / 火山 TTS Key，视频与配音均为占位产物。');
  console.log('   配置真实 Key + 本地起 PG 后即可产出真实视频与自然人声。');
}

main().catch((e) => {
  console.error('自测异常:', e);
  process.exit(1);
});
