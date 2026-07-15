import OpenAI from 'openai';
import { z } from 'zod';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { buildAnalyzePrompt } from './prompts/analyze.js';
import { readImageAsDataUrl } from '../storage/index.js';
import type { ShopAnalysis } from '@shopai/shared';

const ShopAnalysisSchema = z.object({
  shop_name: z.string(),
  category: z.string(),
  sub_category: z.string(),
  price_range: z.string(),
  target_audience: z.string(),
  style: z.string(),
  color_palette: z.array(z.string()).min(1).max(8),
  features: z.array(z.string()).min(1).max(8),
  atmosphere: z.string(),
  city: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

const HAS_KEY = Boolean(config.ai.openaiApiKey);

/**
 * 视觉分析：识别商家上传照片的店铺画像。
 *
 * - 配置了 OPENAI_API_KEY：调用 gpt-4o-mini vision 多图理解，返回结构化 JSON
 * - 未配置 key（如本地/MVP 演示）：返回确定性 mock，融合 intent 中的折扣/开业信息
 *
 * @param imagePaths 后端本地的原图绝对路径
 * @param intent 商家营销意图
 */
export async function analyzeShop(
  imagePaths: string[],
  intent: string
): Promise<ShopAnalysis> {
  if (!HAS_KEY) {
    logger.info('[analyze] 未配置 OPENAI_API_KEY，返回 mock 分析结果（演示模式）');
    return mockAnalysis(intent, imagePaths.length);
  }

  try {
    const client = new OpenAI({
      apiKey: config.ai.openaiApiKey,
      baseURL: config.ai.openaiBaseUrl || undefined,
    });
    const images = await Promise.all(imagePaths.map(readImageAsDataUrl));
    const content: OpenAI.Chat.ChatCompletionContentPart[] = [
      { type: 'text', text: buildAnalyzePrompt(intent) },
      ...images.map(
        (url): OpenAI.Chat.ChatCompletionContentPart => ({
          type: 'image_url',
          image_url: { url, detail: 'low' },
        })
      ),
    ];
    const resp = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content }],
      response_format: { type: 'json_object' },
      temperature: 0.4,
    });
    const raw = resp.choices[0]?.message?.content ?? '{}';
    const parsed = ShopAnalysisSchema.parse(JSON.parse(raw));
    return parsed as ShopAnalysis;
  } catch (err) {
    logger.error({ err }, '[analyze] 视觉分析调用失败');
    throw err;
  }
}

/** 演示用确定性 mock：让无 key 环境也能跑通完整链路 */
function mockAnalysis(intent: string, _photoCount: number): ShopAnalysis {
  const discountMatch = intent.match(/(\d+(?:\.\d+)?)\s*折/);
  const discount = discountMatch ? `${discountMatch[1]}折` : '';
  const isOpening = /开业|新店/.test(intent);
  return {
    shop_name: isOpening ? '巷子口火锅（新店）' : '老成都火锅（龙华店）',
    category: '餐饮美食',
    sub_category: '川渝火锅',
    price_range: '60-80',
    target_audience: '年轻人、家庭聚餐',
    style: '工业风、暖色调',
    color_palette: ['#C41E3A', '#1A1A1A', '#FFF5E6', '#D4A574', '#8B0000'],
    features: ['鲜切毛肚', '手打虾滑', '秘制锅底'],
    atmosphere: discount
      ? `热闹、烟火气，${discount}促销氛围浓厚`
      : '热闹、烟火气、适合聚会',
    city: '深圳',
    confidence: 0.78,
  };
}
