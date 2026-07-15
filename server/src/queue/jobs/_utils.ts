import type { Material, MaterialType } from '@shopai/shared';
import { insertMaterials, type NewMaterialInput } from '../../modules/materials/materialService.js';
import type { GeneratedMaterial as PosterGen } from '../../ai/poster.js';
import type { GeneratedMaterial as VideoGen } from '../../ai/video.js';

/** 每个 Job handler 的返回：已写库的素材列表（用于 WS material_ready 推送） */
export interface JobResult {
  materials: Material[];
}

/** 产物 → 入库输入的中间结构 */
export interface RawMaterial {
  type: MaterialType;
  title: string;
  description: string | null;
  filePath: string;
  url: string;
  width: number;
  height: number;
  durationSec?: number | null;
  content?: string | null;
  mocked: boolean;
}

export async function saveMaterials(
  taskId: string,
  items: RawMaterial[]
): Promise<Material[]> {
  if (items.length === 0) return [];
  const inputs: NewMaterialInput[] = items.map((m) => ({
    taskId,
    type: m.type,
    title: m.title,
    description: m.description,
    filePath: m.filePath,
    url: m.url,
    width: m.width,
    height: m.height,
    durationSec: m.durationSec ?? null,
    content: m.content ?? null,
    mocked: m.mocked,
  }));
  return insertMaterials(inputs);
}

export function rawFromPoster(g: PosterGen): RawMaterial {
  return {
    type: g.type,
    title: g.title,
    description: g.description,
    filePath: g.filePath,
    url: g.url,
    width: g.width,
    height: g.height,
    mocked: g.mocked,
  };
}

export function rawFromVideo(g: VideoGen): RawMaterial {
  return {
    type: g.type,
    title: g.title,
    description: g.description,
    filePath: g.filePath,
    url: g.url,
    width: g.width,
    height: g.height,
    durationSec: g.durationSec,
    mocked: g.mocked,
  };
}
