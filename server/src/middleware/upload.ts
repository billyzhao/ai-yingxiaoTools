import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { config } from '../config/index.js';

/**
 * 上传中间件（I-0 占位，I-1 正式使用）。
 *
 * 配置：仅接收图片、最多 8 张、单张 ≤ 20MB，落盘到 config.storage.uploadDir。
 * 目录在模块加载时确保存在。
 */
const uploadDir = config.storage.uploadDir;
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, name);
  },
});

export const upload = multer({
  storage,
  limits: { files: 8, fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    // 只接收图片类型；非图片由 multer 静默跳过（busboy 会 resume 流消费），
    // 路由 handler 再按「无文件」统一返回 400。避免文件落盘浪费。
    cb(null, file.mimetype.startsWith('image/'));
  },
});

/** 供路由使用的字段名：'photos' */
export const UPLOAD_FIELD = 'photos';
