import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

/**
 * 文件存储层。
 *
 * - 上传原图落盘到 config.storage.uploadDir（即 /uploads 对外静态目录）
 * - 缩略图生成到 uploadDir/thumb（即 /uploads/thumb）
 * - 不依赖数据库，可独立自测
 */

const uploadDir = config.storage.uploadDir;
const thumbDir = path.join(uploadDir, 'thumb');
fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(thumbDir, { recursive: true });

export interface StoredUpload {
  fileName: string;
  /** 前端访问原图 */
  originalUrl: string;
  /** 前端访问缩略图 */
  thumbnailUrl: string;
  /** 后端分析读取原图用（绝对路径） */
  absolutePath: string;
  width: number | null;
  height: number | null;
}

const THUMB_SIZE = 400;

export async function saveUpload(file: Express.Multer.File): Promise<StoredUpload> {
  const fileName = file.filename;
  const absolutePath = path.join(uploadDir, fileName);
  const thumbName = `thumb-${fileName}`;
  const thumbPath = path.join(thumbDir, thumbName);

  let width: number | null = null;
  let height: number | null = null;

  try {
    const image = sharp(absolutePath);
    const meta = await image.metadata();
    width = meta.width ?? null;
    height = meta.height ?? null;
    await image.resize(THUMB_SIZE, THUMB_SIZE, { fit: 'cover' }).toFile(thumbPath);
  } catch (err) {
    logger.warn({ err }, '生成缩略图失败，回退使用原图作为缩略图');
  }

  const hasThumb = fs.existsSync(thumbPath);
  return {
    fileName,
    originalUrl: `/uploads/${fileName}`,
    thumbnailUrl: hasThumb ? `/uploads/thumb/${thumbName}` : `/uploads/${fileName}`,
    absolutePath,
    width,
    height,
  };
}

/** 读取本地图片为 base64 data URL，供 OpenAI vision 真调使用 */
export async function readImageAsDataUrl(filePath: string): Promise<string> {
  const ext = path.extname(filePath).slice(1).toLowerCase() || 'jpeg';
  const mime = ext === 'jpg' ? 'jpeg' : ext;
  const buf = await fs.promises.readFile(filePath);
  return `data:image/${mime};base64,${buf.toString('base64')}`;
}
