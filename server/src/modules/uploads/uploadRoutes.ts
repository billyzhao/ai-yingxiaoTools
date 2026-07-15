import { Router } from 'express';
import fs from 'node:fs';
import { upload, UPLOAD_FIELD } from '../../middleware/upload.js';
import { saveUpload } from '../../storage/index.js';
import { sendError } from '../../middleware/errorHandler.js';
import { logger } from '../../utils/logger.js';

/**
 * 上传接口（纯文件系统，不依赖数据库，可独立自测）。
 * 前端也可直接走 POST /api/tasks 一步完成「上传 + 建任务」。
 */
const router = Router();

router.post('/', (req, res) => {
  upload.array(UPLOAD_FIELD, 8)(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return sendError(res, 400, '单张图片不能超过 20MB');
      if (err.code === 'LIMIT_FILE_COUNT') return sendError(res, 400, '最多上传 8 张图片');
      return sendError(res, 400, err.message || '上传失败');
    }

    const all = req.files as Express.Multer.File[] | undefined;
    if (!all || all.length === 0)
      return sendError(res, 400, '请上传图片文件（仅支持 JPG/PNG 等图片格式）');
    const files = all.filter((f) => f.mimetype.startsWith('image/'));
    if (files.length === 0)
      return sendError(res, 400, '请上传图片文件（仅支持 JPG/PNG 等图片格式）');
    for (const f of all) {
      if (!f.mimetype.startsWith('image/')) fs.promises.unlink(f.path).catch(() => {});
    }

    try {
      const stored = await Promise.all(files.map(saveUpload));
      res.json({
        code: 200,
        message: '上传成功',
        data: {
          uploads: stored.map((s) => ({
            fileName: s.fileName,
            originalUrl: s.originalUrl,
            thumbnailUrl: s.thumbnailUrl,
            width: s.width,
            height: s.height,
            absolutePath: s.absolutePath,
          })),
        },
      });
    } catch (e) {
      logger.error({ err: e }, '保存上传文件失败');
      sendError(res, 500, '文件保存失败');
    }
  });
});

export default router;
