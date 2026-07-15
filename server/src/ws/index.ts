import { Server as IOServer, type Socket } from 'socket.io';
import type { Server as HTTPServer } from 'node:http';
import { connection } from '../queue/redis.js';
import { stepsKey } from '../queue/constants.js';
import { toStepStatusRecord, computeProgress } from '../queue/progress.js';
import { db } from '../db/index.js';
import { tasks } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { WsEvent } from '@shopai/shared';
import type {
  ProgressPayload,
  Material,
  GenerationStep,
  StepStatus,
} from '@shopai/shared';

let io: IOServer | null = null;

/**
 * 挂载 WebSocket（socket.io）。
 * - 客户端连接时携带 taskId（auth 或 query），加入 `task:{taskId}` 房间。
 * - 每次（含断线重连）连接都补发一次当前进度，实现「关闭页面再打开也能看到进度」。
 */
export function initWs(server: HTTPServer): void {
  io = new IOServer(server, {
    cors: { origin: '*', credentials: false },
    path: '/ws',
  });

  io.on('connection', (socket: Socket) => {
    const taskId =
      (socket.handshake.auth?.taskId as string | undefined) ||
      (socket.handshake.query?.taskId as string | undefined);
    if (taskId) {
      socket.join(room(taskId));
      void resendProgress(taskId);
    }
  });

  logger.info('[ws] socket.io 已挂载 (path=/ws)');
}

function room(taskId: string): string {
  return `task:${taskId}`;
}

/** 从 Redis stepStatus + DB 重建进度载荷 */
async function buildProgress(taskId: string): Promise<ProgressPayload | null> {
  try {
    const hash = await connection
      .hgetall(stepsKey(taskId))
      .catch(() => ({} as Record<string, string>));
    const stepStatus = toStepStatusRecord(hash);
    const progress = computeProgress(stepStatus);
    const [t] = await db
      .select({ currentStep: tasks.currentStep })
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .limit(1);
    return {
      taskId,
      progress,
      currentStep: (t?.currentStep as GenerationStep) ?? null,
      stepStatus,
    };
  } catch {
    return null;
  }
}

/** 重连/新连接时补发当前进度 */
async function resendProgress(taskId: string): Promise<void> {
  const payload = await buildProgress(taskId);
  if (payload && io) io.to(room(taskId)).emit(WsEvent.Progress, payload);
}

export function emitProgress(taskId: string, payload: ProgressPayload): void {
  io?.to(room(taskId)).emit(WsEvent.Progress, payload);
}

export function emitMaterialReady(taskId: string, material: Material): void {
  io?.to(room(taskId)).emit(WsEvent.MaterialReady, { taskId, material });
}

export function emitTaskCompleted(
  taskId: string,
  data: { taskId: string; progress: number }
): void {
  io?.to(room(taskId)).emit(WsEvent.TaskCompleted, data);
}

export function emitTaskFailed(
  taskId: string,
  data: { taskId: string; step: string; message: string }
): void {
  io?.to(room(taskId)).emit(WsEvent.TaskFailed, data);
}

export type { StepStatus };
