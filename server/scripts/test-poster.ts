import path from 'node:path';
import fs from 'node:fs/promises';
import { generatePosters } from '../src/ai/poster.js';
import { config } from '../src/config/index.js';
import type { ShopAnalysis, MarketingDirection } from '@shopai/shared';

/** I-2 自检：在无 OPENAI_API_KEY 的环境跑通「分析结果 → 出图 → 落盘」整条链路 */
async function main() {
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
  };
  const intent = '周末全场8折';
  const direction = 'recommend' as MarketingDirection;

  const outDir = path.join(config.storage.outputDir, 'selftest');
  const result = await generatePosters(analysis, intent, direction, outDir);

  console.log('=== I-2 海报生成自检 ===');
  console.log('产出素材数:', result.length);
  let ok = true;
  for (const m of result) {
    const stat = await fs.stat(m.filePath);
    const isPng = stat.size > 100;
    console.log(
      `- [${m.type}] ${m.title} | ${(stat.size / 1024).toFixed(1)}KB | ${m.width}x${m.height} | mocked=${m.mocked} | png=${isPng}`
    );
    if (!isPng) ok = false;
  }
  console.log(ok ? 'RESULT: PASS' : 'RESULT: FAIL');
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error('自检异常:', e);
  process.exit(1);
});
