import { create } from 'zustand';
import type { User } from '@shopai/shared';

interface UserState {
  user: User | null;
  setUser: (u: User | null) => void;
}

/** 商家用户信息（I-0 占位，后续迭代接入登录/店铺资料） */
export const useUserStore = create<UserState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
}));
