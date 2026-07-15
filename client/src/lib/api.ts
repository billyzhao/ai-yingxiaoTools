import type { ApiResponse, HealthStatus, Task, User, Material } from '@shopai/shared';

const BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const body = (await res.json()) as ApiResponse<T>;
  if (!res.ok || body.code >= 400) {
    throw new Error(body.message || `请求失败 (${res.status})`);
  }
  return body.data;
}

/** 上传接口返回的文件元数据 */
export interface UploadedFile {
  fileName: string;
  originalUrl: string;
  thumbnailUrl: string;
  width: number | null;
  height: number | null;
  absolutePath?: string;
}

export const api = {
  health: () => request<HealthStatus>('/health'),

  /** 仅上传文件（纯文件存储，不建任务） */
  upload: async (files: File[]): Promise<UploadedFile[]> => {
    const fd = new FormData();
    files.forEach((f) => fd.append('photos', f));
    const res = await fetch(`${BASE}/upload`, { method: 'POST', body: fd });
    const body = (await res.json()) as ApiResponse<{ uploads: UploadedFile[] }>;
    if (!res.ok || body.code >= 400) throw new Error(body.message || '上传失败');
    return body.data.uploads;
  },

  /** 一步创建任务：上传图片 + 营销意图 */
  createTask: async (files: File[], intent: string): Promise<Task> => {
    const fd = new FormData();
    files.forEach((f) => fd.append('photos', f));
    fd.append('intent', intent);
    const res = await fetch(`${BASE}/tasks`, { method: 'POST', body: fd });
    const body = (await res.json()) as ApiResponse<Task>;
    if (!res.ok || body.code >= 400) throw new Error(body.message || '创建任务失败');
    return body.data;
  },

  getTask: (id: string) => request<Task>(`/tasks/${id}`),
  listTasks: () => request<Task[]>('/tasks'),
  setDirection: (id: string, direction: string) =>
    request<Task>(`/tasks/${id}/direction`, {
      method: 'PATCH',
      body: JSON.stringify({ direction }),
    }),

  getUser: () => request<User>('/users/me'),
  updateUser: (patch: Partial<User>) =>
    request<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  /** 拉取某任务的全部素材 */
  getMaterials: (taskId: string) =>
    request<Material[]>(`/materials?taskId=${encodeURIComponent(taskId)}`),

  /** 触发后端生成海报（I-2），返回写库的素材列表 */
  generatePosters: (taskId: string) =>
    request<Material[]>(`/tasks/${taskId}/generate-posters`, {
      method: 'POST',
    }),

  /** 触发后端生成视频 + 配音 + 文案（I-3），返回写库的素材列表 */
  generateVideos: (taskId: string) =>
    request<Material[]>(`/tasks/${taskId}/generate-videos`, {
      method: 'POST',
    }),
};
