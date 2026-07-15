import { Router } from 'express';
import fs from 'node:fs';
import { upload, UPLOAD_FIELD } from '../../middleware/upload.js';
import { createTask, getTask, listTasks, setDirection } from './taskService.js';
import { generatePosters } from '../../ai/poster.js';
import { generateVideos } from '../../ai/video.js';
import { insertMaterials } from '../materials/materialService.js';
import { sendError } from '../../middleware/errorHandler.js';
import type { MarketingDirection, ShopAnalysis } from '@shopai/shared';

const router = Router();

// 创建任务：multipart，files 字段为 photos，body 含 intent
router.post('/', (req, res) => {
  upload.array(UPLOAD_FIELD, 8)(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return sendError(res, 400, '单张图片不能超过 20MB');
      if (err.code === 'LIMIT_FILE_COUNT') return sendError(res, 400, '最多上传 8 张图片');
      return sendError(res, 400, err.message || '上传失败');
    }

    const all = req.files as Express.Multer.File[] | undefined;
    const intent = (req.body.intent as string)?.trim();

    if (!all || all.length === 0)
      return sendError(res, 400, '请上传图片文件（仅支持 JPG/PNG 等图片格式）');
    const files = all.filter((f) => f.mimetype.startsWith('image/'));
    if (files.length === 0)
      return sendError(res, 400, '请上传图片文件（仅支持 JPG/PNG 等图片格式）');
    // 清理被 multer 误接收的非图片临时文件
    for (const f of all) {
      if (!f.mimetype.startsWith('image/')) {
        fs.promises.unlink(f.path).catch(() => {});
      }
    }

    if (!intent) return sendError(res, 400, '请填写营销意图');

    try {
      const task = await createTask({ userId: req.userId!, intent, files });
      res.json({ code: 200, message: '任务已创建，正在分析', data: task });
    } catch (e) {
      const status = (e as { status?: number }).status ?? 500;
      sendError(res, status, (e as Error).message || '创建任务失败');
    }
  });
});

router.get('/', async (req, res) => {
  try {
    const list = await listTasks(req.userId!);
    res.json({ code: 200, message: 'ok', data: list });
  } catch (e) {
    sendError(res, 500, (e as Error).message || '查询失败');
  }
});

router.get('/:id', async (req, res) => {
  try {
    const task = await getTask(req.params.id);
    if (!task) return sendError(res, 404, '任务不存在');
    res.json({ code: 200, message: 'ok', data: task });
  } catch (e) {
    sendError(res, 500, (e as Error).message || '查询失败');
  }
});

router.patch('/:id/direction', async (req, res) => {
  try {
    const dir = (req.body.direction as string)?.trim() as MarketingDirection | undefined;
    if (!dir) return sendError(res, 400, '请选择营销方向');
    const task = await setDirection(req.params.id, dir);
    if (!task) return sendError(res, 404, '任务不存在');
    res.json({ code: 200, message: '已确认营销方向', data: task });
  } catch (e) {
    sendError(res, 500, (e as Error).message || '更新失败');
  }
});

// 触发生成海报（I-2）：读任务的分析结果 → 出图 → 写素材表
router.post('/:id/generate-posters', async (req, res) => {
  try {
    const task = await getTask(req.params.id);
    if (!task) return sendError(res, 404, '任务不存在');
    const analysis = task.analysisResult as ShopAnalysis | null;
    if (!analysis) return sendError(res, 400, '该任务尚未完成风格分析，无法生成海报');
    if (task.status !== 'analyzing' && task.status !== 'generating' && task.status !== 'completed')
      return sendError(res, 400, '任务状态不允许生成海报');

    const generated = await generatePosters(analysis, task.intent, task.direction);
    const anyMocked = generated.some((g) => g.mocked);
    const saved = await insertMaterials(
      generated.map((g) => ({
        taskId: task.id,
        type: g.type,
        title: g.title,
        description: g.description,
        filePath: g.filePath,
        url: g.url,
        width: g.width,
        height: g.height,
        mocked: g.mocked,
      }))
    );
    res.json({
      code: 200,
      message: anyMocked ? '海报已生成（演示占位模式）' : '海报已生成',
      data: saved,
    });
  } catch (e) {
    sendError(res, 500, (e as Error).message || '生成海报失败');
  }
});

// 触发生成视频 + 配音 + 文案（I-3）：读任务的分析结果 → Seedance/占位 + 火山TTS → 写素材表
router.post('/:id/generate-videos', async (req, res) => {
  try {
    const task = await getTask(req.params.id);
    if (!task) return sendError(res, 404, '任务不存在');
    const analysis = task.analysisResult as ShopAnalysis | null;
    if (!analysis) return sendError(res, 400, '该任务尚未完成风格分析，无法生成视频');
    if (
      task.status !== 'analyzing' &&
      task.status !== 'generating' &&
      task.status !== 'completed'
    )
      return sendError(res, 400, '任务状态不允许生成视频');

    const generated = await generateVideos(analysis, task.intent, task.direction);
    const anyMocked = generated.some((g) => g.mocked);
    const saved = await insertMaterials(
      generated.map((g) => ({
        taskId: task.id,
        type: g.type,
        title: g.title,
        description: g.description,
        filePath: g.filePath,
        url: g.url,
        width: g.width,
        height: g.height,
        durationSec: g.durationSec,
        content: g.content,
        mocked: g.mocked,
      }))
    );
    res.json({
      code: 200,
      message: anyMocked ? '视频已生成（演示占位模式）' : '视频已生成',
      data: saved,
    });
  } catch (e) {
    sendError(res, 500, (e as Error).message || '生成视频失败');
  }
});

export default router;
