import { create } from 'zustand';
import type { Task, Material } from '@shopai/shared';

interface TaskState {
  currentTask: Task | null;
  materials: Material[];
  /** 当前是否在演示模式（后端不可用，前端 mock 兜底） */
  demo: boolean;
  setTask: (task: Task | null) => void;
  setMaterials: (m: Material[]) => void;
  setDemo: (d: boolean) => void;
  reset: () => void;
}

/** 当前进行中任务的状态（I-4 后将接入 WebSocket 实时更新） */
export const useTaskStore = create<TaskState>((set) => ({
  currentTask: null,
  materials: [],
  demo: false,
  setTask: (task) => set({ currentTask: task }),
  setMaterials: (materials) => set({ materials }),
  setDemo: (demo) => set({ demo }),
  reset: () => set({ currentTask: null, materials: [], demo: false }),
}));
