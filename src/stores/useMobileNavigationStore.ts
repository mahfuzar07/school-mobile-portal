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
  | 'certificates'
  | 'learning'
  | 'leaves'
  | 'campus'
  | 'teacher-attendance'
  | 'teacher-homework'
  | 'teacher-leaves'
  | 'teacher-exams';

interface MobileNavigationState {
  activeTab: AppRoute;
  setActiveTab: (route: AppRoute) => void;
}

export const useMobileNavigationStore = create<MobileNavigationState>((set) => ({
  activeTab: 'home',
  setActiveTab: (activeTab) => set({ activeTab }),
}));
