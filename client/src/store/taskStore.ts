import { create } from 'zustand';
import type { Task, Material, StepStatus } from '@shopai/shared';

interface TaskState {
  currentTask: Task | null;
  materials: Material[];
  /** 当前是否在演示模式（后端不可用，前端 mock 兜底） */
  demo: boolean;

  /** 实时进度（0-100），由 WebSocket progress 事件驱动 */
  progress: number;
  /** 各步骤状态，由 WebSocket progress 事件驱动 */
  stepStatus: Record<string, StepStatus>;
  /** 失败的步骤（若有），用于展示失败提示 */
  failedStep: string | null;
  failedMessage: string | null;

  setTask: (task: Task | null) => void;
  setMaterials: (m: Material[]) => void;
  setDemo: (d: boolean) => void;
  setProgress: (p: number) => void;
  setStepStatus: (s: Record<string, StepStatus>) => void;
  upsertMaterial: (m: Material) => void;
  setFailed: (step: string | null, message: string | null) => void;
  reset: () => void;
}

/** 当前进行中任务的状态（I-4 接入 WebSocket 实时更新） */
export const useTaskStore = create<TaskState>((set) => ({
  currentTask: null,
  materials: [],
  demo: false,
  progress: 0,
  stepStatus: {},
  failedStep: null,
  failedMessage: null,

  setTask: (task) => set({ currentTask: task }),
  setMaterials: (materials) => set({ materials }),
  setDemo: (demo) => set({ demo }),
  setProgress: (progress) => set({ progress }),
  setStepStatus: (stepStatus) => set({ stepStatus }),
  upsertMaterial: (m) =>
    set((state) => {
      const idx = state.materials.findIndex((x) => x.id === m.id);
      if (idx >= 0) {
        const next = state.materials.slice();
        next[idx] = m;
        return { materials: next };
      }
      return { materials: [...state.materials, m] };
    }),
  setFailed: (failedStep, failedMessage) => set({ failedStep, failedMessage }),
  reset: () =>
    set({
      currentTask: null,
      materials: [],
      demo: false,
      progress: 0,
      stepStatus: {},
      failedStep: null,
      failedMessage: null,
    }),
}));
