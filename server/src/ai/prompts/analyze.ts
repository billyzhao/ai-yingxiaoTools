/**
 * 视觉分析 Prompt 构造。
 *
 * 输入商家营销意图，要求多模态模型（vision）分析店铺照片后，
 * 严格输出 JSON 结构（与 shared.ShopAnalysis 对齐），用于后续素材生成。
 */
export function buildAnalyzePrompt(intent: string): string {
  return `你是一名资深的本地生活视觉营销分析师。请分析商家上传的店铺照片（门头、店内环境、菜品/产品、招牌等），结合商家给出的营销意图，输出该店铺的结构化画像，用于后续一键生成营销素材。

营销意图：${intent}

请严格只输出 JSON（不要任何解释文字、不要 markdown 代码块），字段如下：
{
  "shop_name": "识别或推断的店铺名称（照片中看不出则根据品类合理命名，如'XX火锅店'）",
  "category": "大类，如 餐饮美食 / 零售好物 / 生活服务",
  "sub_category": "细分品类，如 川渝火锅 / 烘焙甜品 / 美发造型",
  "price_range": "人均消费区间，如 60-80",
  "target_audience": "目标客群，如 年轻人、家庭聚餐",
  "style": "装修与视觉风格，如 工业风、暖色调",
  "color_palette": ["#主色1","#主色2","#辅助色3","#辅助色4","#辅助色5"],
  "features": ["主打产品/亮点1","主打产品/亮点2","主打产品/亮点3"],
  "atmosphere": "店铺氛围，如 热闹、烟火气、适合聚会",
  "confidence": 0.0
}

要求：
- color_palette 必须是 5 个合法的十六进制颜色字符串。
- features 列出 3 个最具卖点的产品/服务。
- confidence 为 0 到 1 之间的小数，表示你对该画像的把握。`;
}
