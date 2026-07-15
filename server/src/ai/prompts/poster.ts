import type { ShopAnalysis, MarketingDirection } from '@shopai/shared';

export type PosterKind = 'main' | 'product';

export interface PosterPrompt {
  kind: PosterKind;
  size: '1024x1536' | '1024x1024';
  /** 传给 GPT Image 的完整文生图 prompt */
  prompt: string;
  /** 海报上的主标题（中文，需清晰可读） */
  title: string;
  subtitle: string;
  cta: string;
}

const DIRECTION_LABEL: Record<MarketingDirection, string> = {
  recommend: '诚意推荐',
  plant: '种草安利',
  tasting: '品鉴体验',
};

/** 按品类返回合适的视觉风格关键词 */
function styleKeyword(sub: string): string {
  if (sub.includes('火锅') || sub.includes('川') || sub.includes('渝'))
    return '川渝烟火气、红火热烈、热气腾腾';
  if (sub.includes('奶茶') || sub.includes('咖啡') || sub.includes('饮'))
    return '清新 ins 风、干净明亮、小清新';
  if (sub.includes('美') || sub.includes('美容') || sub.includes('理发') || sub.includes('健身'))
    return '高级简约、留白、质感光影';
  if (sub.includes('烘焙') || sub.includes('甜') || sub.includes('蛋糕'))
    return '温暖奶油色调、治愈系、精致';
  return '明亮通透、干净专业、富有食欲感';
}

function hexList(palette: string[]): string {
  return palette.length ? palette.join(', ') : '#C41E3A, #FFD56B, #1A1A1A';
}

/** 构建主视觉海报 prompt */
export function buildMainPosterPrompt(
  a: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null
): PosterPrompt {
  const dirText = direction ? DIRECTION_LABEL[direction] : '';
  const title = `${intent}`.trim();
  const subtitle = `${a.shop_name} · ${a.sub_category}`;
  const cta = '📍 到店地址详见门店 | 📞 电话咨询';
  const features = a.features.slice(0, 3).join('、');

  const prompt = [
    `一张竖版商业营销海报，尺寸 1080x1920，主题「${a.shop_name}」${dirText ? '·' + dirText : ''}。`,
    `店铺类型：${a.category} / ${a.sub_category}。`,
    `视觉风格：${styleKeyword(a.sub_category)}，整体氛围「${a.atmosphere}」。`,
    `配色严格使用以下色板：${hexList(a.color_palette)}，保持品牌视觉统一。`,
    `画面主体：${features ? '突出' + features + '等招牌元素，' : ''}呈现诱人、真实的店铺/产品质感，构图有层次、留白合理。`,
    `海报必须在醒目位置用清晰、无错别字的简体中文呈现以下文案：`,
    `主标题「${title}」，副标题「${subtitle}」，底部行动号召「${cta}」。`,
    `文字必须是规整的中文字体，清晰可读、不可变形或乱码，不要出现任何英文单词。`,
    `整体专业、有高级感，适合直接发到朋友圈 / 小红书 / 抖音做本地门店引流。`,
  ].join('');

  return { kind: 'main', size: '1024x1536', prompt, title, subtitle, cta };
}

/** 构建单品特写海报 prompt */
export function buildProductPosterPrompt(
  a: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null
): PosterPrompt {
  const dirText = direction ? DIRECTION_LABEL[direction] : '';
  const hero = a.features[0] ?? a.sub_category;
  const title = `${hero}`;
  const subtitle = `${a.shop_name}`;
  const cta = intent.trim();

  const prompt = [
    `一张方形商业单品海报，尺寸 1080x1080，聚焦展示「${hero}」这一招牌产品/菜品。`,
    `店铺类型：${a.category} / ${a.sub_category}，品牌：${a.shop_name}。`,
    `视觉风格：${styleKeyword(a.sub_category)}，氛围「${a.atmosphere}」。`,
    `配色使用品牌色板：${hexList(a.color_palette)}。`,
    `画面以产品特写为主，质感真实、色泽诱人、背景干净不杂乱，可带轻微景深。`,
    `在合适位置用清晰简体中文呈现文案：主标题「${title}」，${dirText ? '标签「' + dirText + '」' : ''}副标题「${subtitle}」，促销信息「${cta}」。`,
    `中文文字清晰可读、无错字变形、无英文。整体适合做商品主图 / 朋友圈配图。`,
  ].join('');

  return { kind: 'product', size: '1024x1024', prompt, title, subtitle, cta };
}
