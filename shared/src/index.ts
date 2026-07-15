/**
 * 商拍AI - 前后端共享类型定义
 *
 * 本包只包含类型 / 枚举 / 常量，不含运行时逻辑。
 * 前后端均通过 `import type { ... } from '@shopai/shared'` 引用，
 * 因此在运行时不会产生对 shared 的依赖，TS 编译后会被擦除。
 */

// ============================================================
// 枚举 (运行时可用的值)
// ============================================================

/** 生成任务状态 */
export const TaskStatus = {
  Pending: 'pending',
  Analyzing: 'analyzing',
  Generating: 'generating',
  Completed: 'completed',
  Failed: 'failed',
} as const;
export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

/** 营销方向（AI 给商家提供的几个可选切入点） */
export const MarketingDirection = {
  Recommend: 'recommend', // 推荐
  Plant: 'plant', // 种草
  Tasting: 'tasting', // 品鉴
} as const;
export type MarketingDirection =
  (typeof MarketingDirection)[keyof typeof MarketingDirection];

/** 产出素材类型 */
export const MaterialType = {
  PosterMain: 'poster_main', // 主视觉海报
  PosterProduct: 'poster_product', // 单品特写海报
  ExploreVideo: 'explore_video', // 探店视频
  PromoVideo: 'promo_video', // 促销短片
  MomentsImage: 'moments_image', // 朋友圈图文配图
  Copywriting: 'copywriting', // 朋友圈文案
} as const;
export type MaterialType = (typeof MaterialType)[keyof typeof MaterialType];

/** 素材生成步骤（用于进度计算） */
export const GenerationStep = {
  Analyze: 'analyze', // 风格分析
  Copywriting: 'copywriting', // 文案生成
  PosterMain: 'poster_main', // 主视觉海报
  PosterProduct: 'poster_product', // 单品海报
  ExploreVideo: 'explore_video', // 探店视频
  PromoVideo: 'promo_video', // 促销短片
  TTS: 'tts', // 配音合成
  Pack: 'pack', // 打包输出
} as const;
export type GenerationStep = (typeof GenerationStep)[keyof typeof GenerationStep];

// ============================================================
// 业务实体
// ============================================================

/** AI 视觉分析后的店铺画像（存于 tasks.analysis_result） */
export interface ShopAnalysis {
  shop_name: string;
  category: string; // 大类，如 "餐饮美食"
  sub_category: string; // 细分，如 "川渝火锅"
  price_range: string; // 人均，如 "60-80"
  target_audience: string; // 目标客群
  style: string; // 装修/视觉风格
  color_palette: string[]; // 提取的配色板 (hex)
  features: string[]; // 主打产品/亮点
  atmosphere: string; // 店铺氛围
  city?: string; // 所在城市
  confidence?: number; // AI 置信度 0-1
}

/** 用户 / 商家 */
export interface User {
  id: string;
  shopName: string;
  category: string | null;
  subCategory: string | null;
  city: string | null;
  contactPhone: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 一次生成任务 */
export interface Task {
  id: string;
  userId: string;
  intent: string; // 商家输入的自然语言意图
  direction: MarketingDirection | null; // 选中的营销方向
  status: TaskStatus;
  analysisResult: ShopAnalysis | null;
  progress: number; // 0-100
  currentStep: GenerationStep | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 用户上传的原图 */
export interface Upload {
  id: string;
  taskId: string;
  originalPath: string;
  thumbnailPath: string | null;
  width: number | null;
  height: number | null;
  createdAt: string;
}

/** 生成的营销素材 */
export interface Material {
  id: string;
  taskId: string;
  type: MaterialType;
  title: string;
  description: string | null;
  filePath: string | null; // 本地/对象存储路径
  thumbnailPath: string | null;
  url: string | null; // 对外可访问 URL
  durationSec: number | null; // 视频时长
  content: string | null; // 文案类素材的正文
  createdAt: string;
}

// ============================================================
// API 通用结构
// ============================================================

/** 统一响应包装 */
export interface ApiResponse<T = unknown> {
  code: number;
  message: string;
  data: T;
}

/** 健康检查响应 */
export interface HealthStatus {
  status: 'ok' | 'degraded';
  db: 'connected' | 'disconnected';
  redis: 'connected' | 'disconnected';
  timestamp: string;
}

/** WebSocket 进度推送载荷 */
export interface ProgressPayload {
  taskId: string;
  progress: number;
  currentStep: GenerationStep | null;
  stepStatus: Record<string, 'waiting' | 'running' | 'done' | 'failed'>;
  materialReady?: Material;
}

/** 创建任务的请求体 */
export interface CreateTaskRequest {
  intent: string;
  // 上传文件通过 multipart/form-data 的 files 字段传入
}

export type { CreateTaskRequest as CreateTaskBody };
