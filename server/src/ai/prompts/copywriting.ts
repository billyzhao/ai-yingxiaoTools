import type { ShopAnalysis, MarketingDirection } from '@shopai/shared';

export interface CopywritingSet {
  tone: string;
  text: string;
}

const DIRECTION_LABEL: Record<MarketingDirection, string> = {
  recommend: '诚意推荐',
  plant: '种草安利',
  tasting: '品鉴体验',
};

/**
 * 生成 2 套不同语气的朋友圈推广文案（确定性模板，无需调用大模型，免费且稳定）。
 * 第 1 套：热闹促销风；第 2 套：走心种草风。
 */
export function buildCopywriting(
  a: ShopAnalysis,
  intent: string,
  direction: MarketingDirection | null
): CopywritingSet[] {
  const dirText = direction ? `（${DIRECTION_LABEL[direction]}）` : '';
  const features = a.features.slice(0, 3);
  const hero = features[0] ?? a.sub_category;
  const cityLine = a.city ? `📍${a.city}` : '📍到店地址详见门店';

  const promo = [
    `${dirText}🔥${a.shop_name} 来啦！`,
    intent,
    `${hero}${features.length > 1 ? '、' + features.slice(1).join('、') : ''}个个能打，一口入魂。`,
    `${a.atmosphere}，约上三五好友赶紧冲～`,
    `${cityLine} | 📞 电话咨询`,
  ].join('\n');

  const plant = [
    `最近挖到一家宝藏小店——${a.shop_name}。`,
    `主打${a.sub_category}，${a.style}，一进门就被${a.atmosphere}包围。`,
    `尤其推荐${hero}，那是真·惊艳。`,
    `${intent}，${a.target_audience ?? ' anyone'} 都值得来试试。`,
    `${cityLine}`,
  ].join('\n');

  return [
    { tone: '热闹促销风', text: promo },
    { tone: '走心种草风', text: plant },
  ];
}
