import { create } from 'zustand';
import type { MobileTabKey } from '@/components/navigation/BottomTabBar';

export type AppRoute = MobileTabKey | 'settings';

interface MobileNavigationState {
  activeTab: AppRoute;
  setActiveTab: (route: AppRoute) => void;
}

export const useMobileNavigationStore = create<MobileNavigationState>((set) => ({
  activeTab: 'home',
  setActiveTab: (activeTab) => set({ activeTab }),
}));
