/**
 * 生成 I-3 验收样片到 server/outputs（即后端 /materials 静态目录），便于直接播放验收。
 * 运行：npx tsx server/src/scripts/gen-samples.ts
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import { generateVideos } from '../ai/video.js';
import type { ShopAnalysis, MaterialType } from '@shopai/shared';
import type { GeneratedMaterial } from '../ai/video.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..', '..');
const outDir = path.join(serverRoot, 'outputs');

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

type M = GeneratedMaterial & { fileName: string };

function esc(s: string | null | undefined): string {
  return (s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string)
  );
}

async function writeDemoHtml(outDir: string, mats: M[]) {
  const videos = mats.filter(
    (m) => m.type === ('explore_video' as MaterialType) || m.type === ('promo_video' as MaterialType)
  );
  const copies = mats.filter((m) => m.type === ('copywriting' as MaterialType));

  const videoCards = videos
    .map((v) => {
      const label = v.type === ('explore_video' as MaterialType) ? '探店视频' : '促销短片';
      return `
      <section class="card">
        <div class="badge">${label} · ${v.durationSec}s · 9:16</div>
        <video src="./${esc(v.fileName)}" controls playsinline preload="metadata"></video>
        ${v.mocked ? '<div class="mock">演示占位模式（未配置 Seedance / 火山 TTS Key）</div>' : ''}
      </section>`;
    })
    .join('');

  const copyCards = copies
    .map(
      (c) => `
      <section class="card copy">
        <div class="badge">${esc(c.title)}</div>
        <pre>${esc(c.content)}</pre>
      </section>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>商拍AI · I-3 视频+TTS 验收样片</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: #0f1115; color: #e6e6e6;
    font-family: -apple-system, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
    padding: 32px 16px 64px;
  }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .sub { color: #9aa0a6; font-size: 13px; margin-bottom: 24px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; max-width: 1000px; margin: 0 auto; }
  .card { background: #181b21; border: 1px solid #2a2f37; border-radius: 14px; padding: 14px; }
  .badge { display: inline-block; font-size: 12px; color: #ffd479; background: #2a2410; border: 1px solid #4a3f15; padding: 3px 8px; border-radius: 999px; margin-bottom: 10px; }
  video { width: 100%; aspect-ratio: 9 / 16; background: #000; border-radius: 10px; display: block; }
  .mock { margin-top: 8px; font-size: 12px; color: #ffb454; }
  .copy pre { white-space: pre-wrap; word-break: break-word; font-size: 13px; line-height: 1.7; color: #d7dde3; margin: 0; }
</style>
</head>
<body>
  <h1>商拍AI · I-3 视频 + TTS 验收样片</h1>
  <div class="sub">店铺：老成都火锅（龙华店） · 意图：周末全场8折 · 生成于沙箱（占位兜底）</div>
  <div class="grid">
    ${videoCards}
    ${copyCards}
  </div>
</body>
</html>`;

  await writeFile(path.join(outDir, 'demo.html'), html, 'utf8');
  console.log('· 验收页 -> http://localhost:3000/materials/demo.html');
}

async function main() {
  console.log('生成样片到:', outDir);
  const mats = (await generateVideos(
    analysis,
    '周末全场8折',
    null,
    outDir
  )) as M[];
  for (const m of mats) {
    const tag =
      m.type === ('explore_video' as MaterialType)
        ? '探店视频'
        : m.type === ('promo_video' as MaterialType)
        ? '促销短片'
        : m.type === ('copywriting' as MaterialType)
        ? '文案'
        : '?';
    if (m.type === ('explore_video' as MaterialType) || m.type === ('promo_video' as MaterialType)) {
      console.log(`· ${tag} (${m.durationSec}s) -> http://localhost:3000/materials/${m.fileName}`);
    } else if (m.type === ('copywriting' as MaterialType)) {
      console.log(`· ${tag} [${m.title}] -> ${m.content?.slice(0, 30)}...`);
    }
  }
  await writeDemoHtml(outDir, mats);
  console.log('\n样片已落盘，可经后端 /materials 直接播放验收。');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
