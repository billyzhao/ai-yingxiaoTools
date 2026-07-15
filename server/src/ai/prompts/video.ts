import type { ShopAnalysis, MarketingDirection } from '@shopai/shared';

export type VideoKind = 'explore' | 'promo';

export interface VideoPromptSpec {
  kind: VideoKind;
  durationSec: number;
  ratio: '9:16';
  /** 传给 Seedance 的文生/图生视频 prompt */
  prompt: string;
  /** 配音口播脚本（中文），用于火山 TTS 合成 */
  narration: string;
  title: string;
}

const DIRECTION_LABEL: Record<MarketingDirection, string> = {
  recommend: '诚意推荐',
  plant: '种草安利',
  tasting: '品鉴体验',
};

/** 按品类返回视频画面风格关键词 */
function visualStyle(sub: string): string {
  if (sub.includes('火锅') || sub.includes('川') || sub.includes('渝'))
    return '红火热烈的烟火气、热气腾腾、暖光特写、诱人食欲感';
  if (sub.includes('奶茶') || sub.includes('咖啡') || sub.includes('饮'))
    return '清新 ins 风、干净明亮、柔和自然光、治愈系';
  if (sub.includes('美') || sub.includes('美容') || sub.includes('理发') || sub.includes('健身'))
    return '高级简约、质感光影、干净留白';
  if (sub.includes('烘焙') || sub.includes('甜') || sub.includes('蛋糕'))
    return '温暖奶油色调、精致治愈、柔和光';
  return '明亮通透、干净专业、富有生活感';
}

/**
 * 构建探店视频 + 促销短片的 Seedance prompt 与配音脚本。
 * 探店 ~30s 沉浸式带店；促销 ~15s 节奏明快带优惠。
 */
export function buildVideoPrompts(
  a: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null
): VideoPromptSpec[] {
  const dirText = direction ? DIRECTION_LABEL[direction] : '';
  const features = a.features.slice(0, 3).join('、');
  const style = visualStyle(a.sub_category);
  const palette = a.color_palette.length ? a.color_palette.join('、') : '品牌主色';

  const exploreNarration = [
    `如果你在${a.city ?? '这座城市'}想找一家${a.sub_category}，`,
    `一定要来${a.shop_name}看看。`,
    `这里的${features}尤其出彩，整体${a.atmosphere}。`,
    dirText ? `今天用「${dirText}」的视角带大家逛一圈。` : `今天带大家沉浸式逛一圈。`,
    `地址和优惠信息都在屏幕下方，赶紧来打卡吧。`,
  ].join('');

  const promoNarration = [
    `${a.shop_name} 放大招啦！`,
    `${intent.replace(/[。.]$/, '')}，`,
    `招牌${a.features[0] ?? a.sub_category}不容错过。`,
    `活动限时，来店即享，赶紧约上朋友冲！`,
  ].join('');

  return [
    {
      kind: 'explore',
      durationSec: 30,
      ratio: '9:16',
      title: `探店视频 · ${a.shop_name}`,
      prompt: [
        `一段竖屏探店短视频（9:16），主题「${a.shop_name}」${dirText ? '·' + dirText : ''}。`,
        `店铺类型：${a.category} / ${a.sub_category}。`,
        `画面风格：${style}。配色参考：${palette}。氛围「${a.atmosphere}」。`,
        `镜头语言：店招推近 → 店内环境与客人互动 → 招牌产品${features}特写 → 快切蒙太奇 → 结尾活动信息与门店。`,
        `整体电影感、真实、有食欲/有生活气息，适合抖音/朋友圈本地引流，画面连贯无跳变。`,
      ].join(''),
      narration: exploreNarration,
    },
    {
      kind: 'promo',
      durationSec: 15,
      ratio: '9:16',
      title: `促销短片 · ${intent}`,
      prompt: [
        `一段竖屏促销短视频（9:16），主题「${a.shop_name} 促销活动」。`,
        `店铺类型：${a.category} / ${a.sub_category}。画面风格：${style}。`,
        `节奏明快、字幕醒目、优惠信息突出：${intent}。`,
        `镜头：醒目标题弹出 → 优惠亮点 + 招牌${a.features[0] ?? a.sub_category}诱惑特写 → 紧迫感倒计时 → 结尾 CTA 与门店信息。`,
        `色彩鲜明有冲击力，适合直接转发朋友圈/社群。`,
      ].join(''),
      narration: promoNarration,
    },
  ];
}
