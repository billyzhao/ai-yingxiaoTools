import { analyzeShop } from '../src/ai/analyze.js';

/** I-1 自测：无 OPENAI_API_KEY 时应返回确定性 mock 分析结果 */
(async () => {
  const r = await analyzeShop([], '周末新店开业，全场8折');
  console.log('[analyze mock] =>');
  console.log(JSON.stringify(r, null, 2));

  const required = [
    'shop_name',
    'category',
    'sub_category',
    'price_range',
    'target_audience',
    'style',
    'color_palette',
    'features',
    'atmosphere',
  ];
  const missing = required.filter((k) => !(k in r));
  if (missing.length) {
    console.error('FAIL: missing fields', missing);
    process.exit(1);
  }
  if (!Array.isArray(r.color_palette) || r.color_palette.length !== 5) {
    console.error('FAIL: color_palette 必须为 5 个元素');
    process.exit(1);
  }
  console.log('PASS: 分析输出结构完整');
})();
