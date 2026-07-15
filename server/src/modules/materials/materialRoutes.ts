import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { getMaterialsByTask, getMaterialById } from './materialService.js';
import { sendError } from '../../middleware/errorHandler.js';

const router = Router();

/** GET /api/materials?taskId=xxx —— 查询某任务下的全部素材 */
router.get('/', async (req, res) => {
  try {
    const taskId = req.query.taskId as string | undefined;
    if (!taskId) return sendError(res, 400, '缺少 taskId 参数');
    const list = await getMaterialsByTask(taskId);
    res.json({ code: 200, message: 'ok', data: list });
  } catch (e) {
    sendError(res, 500, (e as Error).message || '查询素材失败');
  }
});

/** GET /api/materials/:id/download —— 下载单个素材文件 */
router.get('/:id/download', async (req, res) => {
  try {
    const m = await getMaterialById(req.params.id);
    if (!m) return sendError(res, 404, '素材不存在');
    if (!m.filePath || !fs.existsSync(m.filePath))
      return sendError(res, 404, '素材文件缺失');
    const fileName = path.basename(m.filePath);
    const ext = path.extname(m.filePath).toLowerCase().slice(1);
    const contentType =
      ext === 'mp4' || ext === 'mov' || ext === 'webm'
        ? `video/${ext === 'mov' ? 'quicktime' : ext}`
        : ext === 'png'
        ? 'image/png'
        : ext === 'jpg' || ext === 'jpeg'
        ? 'image/jpeg'
        : 'application/octet-stream';
    // 视频用 inline 以便前端 <video> 直接播放；图片用 attachment 触发下载
    const disposition = ext === 'mp4' || ext === 'mov' || ext === 'webm' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${encodeURIComponent(fileName)}"`
    );
    fs.createReadStream(m.filePath).pipe(res);
  } catch (e) {
    sendError(res, 500, (e as Error).message || '下载失败');
  }
});

export default router;
