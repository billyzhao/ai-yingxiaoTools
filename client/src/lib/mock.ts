import type { ShopAnalysis, Task, User, Material } from '@shopai/shared';
import { MaterialType } from '@shopai/shared';

/** 生成一张演示用的 SVG 占位海报（data URL），让前端 demo 无需后端即可看到海报样式 */
function posterDataUrl(title: string, subtitle: string, h = 1920): string {
  const w = 1080;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1A1A1A"/><stop offset="100%" stop-color="#3A0D0D"/>
    </linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <rect x="108" y="${h * 0.32}" width="${w - 216}" height="6" fill="#FFD56B"/>
    <text x="50%" y="${h * 0.2}" fill="#FFF" font-size="60" font-family="sans-serif" font-weight="bold" text-anchor="middle">商拍AI · 演示海报</text>
    <text x="50%" y="${h * 0.45}" fill="#FFD56B" font-size="72" font-family="sans-serif" font-weight="bold" text-anchor="middle">${title}</text>
    <text x="50%" y="${h * 0.55}" fill="#CCC" font-size="44" font-family="sans-serif" text-anchor="middle">${subtitle}</text>
    <g>
      <rect x="0" y="${h - 60}" width="${w / 5}" height="60" fill="#C41E3A"/>
      <rect x="${w / 5}" y="${h - 60}" width="${w / 5}" height="60" fill="#FFD56B"/>
      <rect x="${(2 * w) / 5}" y="${h - 60}" width="${w / 5}" height="60" fill="#1A1A1A"/>
      <rect x="${(3 * w) / 5}" y="${h - 60}" width="${w / 5}" height="60" fill="#FFF5E6"/>
      <rect x="${(4 * w) / 5}" y="${h - 60}" width="${w / 5}" height="60" fill="#8B0000"/>
    </g>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** 演示模式用的确定性 mock 数据（后端不可用时前端兜底，保证 UI 可走通） */

export function mockShopAnalysis(intent: string): ShopAnalysis {
  const discount = intent.match(/(\d+(?:\.\d+)?)\s*折/)?.[1];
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
      ? `热闹、烟火气，${discount}折促销氛围浓厚`
      : '热闹、烟火气、适合聚会',
    city: '深圳',
    confidence: 0.78,
  };
}

export function mockTask(intent: string): Task {
  return {
    id: 'demo-' + Math.random().toString(36).slice(2, 10),
    userId: 'demo-user',
    intent,
    direction: null,
    status: 'analyzing',
    analysisResult: mockShopAnalysis(intent),
    progress: 10,
    currentStep: 'analyze',
    errorMessage: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function mockUser(): User {
  return {
    id: 'demo-user',
    shopName: '我的店铺',
    category: null,
    subCategory: null,
    city: null,
    contactPhone: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function mockMaterials(): Material[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'm1',
      taskId: '',
      type: MaterialType.PosterMain,
      title: '主视觉海报 · 全场8折',
      description: '新店开业 · 主视觉竖版',
      filePath: null,
      thumbnailPath: null,
      url: posterDataUrl('全场8折', '老成都火锅 · 川渝火锅'),
      durationSec: null,
      content: null,
      createdAt: now,
    },
    {
      id: 'm2',
      taskId: '',
      type: MaterialType.PosterProduct,
      title: '招牌鲜切毛肚',
      description: '单品特写 · 方形主图',
      filePath: null,
      thumbnailPath: null,
      url: posterDataUrl('鲜切毛肚', '老成都火锅 · 招牌', 1080),
      durationSec: null,
      content: null,
      createdAt: now,
    },
    {
      id: 'm3',
      taskId: '',
      type: MaterialType.ExploreVideo,
      title: '探店短视频',
      description: '15 秒沉浸式探店',
      filePath: null,
      thumbnailPath: null,
      url: null,
      durationSec: 15,
      content: null,
      createdAt: now,
    },
    {
      id: 'm4',
      taskId: '',
      type: MaterialType.MomentsImage,
      title: '朋友圈九宫格配图',
      description: '可直接转发的种草图',
      filePath: null,
      thumbnailPath: null,
      url: null,
      durationSec: null,
      content: null,
      createdAt: now,
    },
    {
      id: 'm5',
      taskId: '',
      type: MaterialType.Copywriting,
      title: '朋友圈推广文案 · 热闹促销风',
      description: '配套推广文案',
      filePath: null,
      thumbnailPath: null,
      url: null,
      durationSec: null,
      content:
        '🔥新店开业｜巷子口火锅全场8折！\n鲜切毛肚、手打虾滑、秘制锅底，一口入魂。\n约上三五好友，热气腾腾涮起来～\n📍地址私信获取，周末不排队！',
      createdAt: now,
    },
    {
      id: 'm6',
      taskId: '',
      type: MaterialType.Copywriting,
      title: '朋友圈推广文案 · 走心种草风',
      description: '配套推广文案',
      filePath: null,
      thumbnailPath: null,
      url: null,
      durationSec: null,
      content:
        '最近挖到一家宝藏小店——老成都火锅。\n主打川渝火锅，工业风暖色调，一进门就被热闹烟火气包围。\n尤其推荐鲜切毛肚，那是真·惊艳。\n周末全场8折，爱吃辣的朋友都值得来试试。\n📍深圳',
      createdAt: now,
    },
  ];
}
