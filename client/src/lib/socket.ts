import { io, type Socket } from 'socket.io-client';
import { WsEvent } from '@shopai/shared';
import type { ProgressPayload, Material } from '@shopai/shared';

/**
 * 任务进度 WebSocket 客户端封装。
 *
 * - 单例 socket，按 taskId 加入房间；socket.io-client 默认自动重连。
 * - 重连后服务端会在新连接时补发一次 progress（含 stepStatus），
 *   因此前端无需手动处理「重连后重新拉取」——它自动补齐。
 * - 冷启动（关闭页面再打开）时，进入页面先 GET /api/tasks/:id 恢复进度数字，
 *   再订阅 WS 实时细化步骤状态。
 */
let socket: Socket | null = null;

export interface TaskSocketHandlers {
  onProgress?: (p: ProgressPayload) => void;
  onMaterialReady?: (m: Material) => void;
  onCompleted?: (d: { taskId: string; progress: number }) => void;
  onFailed?: (d: { taskId: string; step: string; message: string }) => void;
}

export function connectTask(taskId: string, handlers: TaskSocketHandlers): Socket {
  disconnectTask();
  socket = io({
    path: '/ws',
    auth: { taskId },
    query: { taskId },
    transports: ['websocket', 'polling'],
  });

  socket.on(WsEvent.Progress, (p: ProgressPayload) => handlers.onProgress?.(p));
  socket.on(WsEvent.MaterialReady, (d: { taskId: string; material: Material }) =>
    handlers.onMaterialReady?.(d.material)
  );
  socket.on(WsEvent.TaskCompleted, (d: { taskId: string; progress: number }) =>
    handlers.onCompleted?.(d)
  );
  socket.on(WsEvent.TaskFailed, (d: { taskId: string; step: string; message: string }) =>
    handlers.onFailed?.(d)
  );

  return socket;
}

export function disconnectTask(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
