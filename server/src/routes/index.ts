import { Router } from 'express';
import healthRouter from './health.js';
import uploadRouter from '../modules/uploads/uploadRoutes.js';
import taskRouter from '../modules/tasks/taskRoutes.js';
import userRouter from '../modules/users/userRoutes.js';
import materialRouter from '../modules/materials/materialRoutes.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    code: 200,
    message: '商拍AI API',
    data: { version: '0.1.0', docs: '/api/health' },
  });
});

router.use('/health', healthRouter);
router.use('/upload', uploadRouter);
router.use('/tasks', taskRouter);
router.use('/users', userRouter);
router.use('/materials', materialRouter);

// 后续迭代挂载：/ws

export default router;
