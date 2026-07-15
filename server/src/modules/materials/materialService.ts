import { db } from '../../db/index.js';
import { materials } from '../../db/schema.js';
import { eq, desc } from 'drizzle-orm';
import type { Material, MaterialType } from '@shopai/shared';

export interface NewMaterialInput {
  taskId: string;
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

function toMaterial(row: typeof materials.$inferSelect): Material {
  return {
    id: row.id,
    taskId: row.taskId,
    type: row.type as MaterialType,
    title: row.title,
    description: row.description,
    filePath: row.filePath,
    thumbnailPath: row.thumbnailPath,
    url: row.url,
    durationSec: row.durationSec,
    content: row.content,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}

export async function insertMaterials(
  inputs: NewMaterialInput[]
): Promise<Material[]> {
  if (inputs.length === 0) return [];
  const rows = await db
    .insert(materials)
    .values(
      inputs.map((m) => ({
        id: crypto.randomUUID(),
        taskId: m.taskId,
        type: m.type,
        title: m.title,
        description: m.description,
        filePath: m.filePath,
        thumbnailPath: null,
        url: m.url,
        durationSec: m.durationSec ?? null,
        content: m.content ?? null,
        createdAt: new Date(),
      }))
    )
    .returning();
  return rows.map(toMaterial);
}

export async function getMaterialsByTask(taskId: string): Promise<Material[]> {
  const rows = await db
    .select()
    .from(materials)
    .where(eq(materials.taskId, taskId))
    .orderBy(desc(materials.createdAt));
  return rows.map(toMaterial);
}

export async function getMaterialById(
  id: string
): Promise<Material | null> {
  const [row] = await db
    .select()
    .from(materials)
    .where(eq(materials.id, id))
    .limit(1);
  return row ? toMaterial(row) : null;
}
