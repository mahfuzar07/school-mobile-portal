import { create } from 'zustand';

export type AppRoute =
  | 'home'
  | 'message'
  | 'calendar'
  | 'academic'
  | 'fees'
  | 'notices'
  | 'profile'
  | 'notifications'
  | 'settings'
  | 'attendance'
  | 'timetable'
  | 'results'
  | 'homework'
  | 'quizzes'
  | 'certificates';

interface MobileNavigationState {
  activeTab: AppRoute;
  setActiveTab: (route: AppRoute) => void;
}

export const useMobileNavigationStore = create<MobileNavigationState>((set) => ({
  activeTab: 'home',
  setActiveTab: (activeTab) => set({ activeTab }),
}));
