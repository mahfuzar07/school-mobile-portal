import { create } from 'zustand';
import type { PortalUserType } from '@/types/portal';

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
  | 'teacher-exams'
  | 'teacher-learning'
  | 'teacher-quizzes'
  | 'teacher-lesson-plans'
  | 'ptm'
  | 'teacher-ptm'
  | 'driver-gps'
  | 'ai-assistant'
  | 'admin-home';

const ROOT_TABS = new Set<AppRoute>([
  'home',
  'academic',
  'fees',
  'message',
  'profile',
  'teacher-attendance',
  'teacher-homework',
]);

export const ACADEMIC_SUB_ROUTES = new Set<AppRoute>([
  'attendance',
  'timetable',
  'results',
  'homework',
  'quizzes',
  'certificates',
  'learning',
  'leaves',
  'campus',
  'ptm',
]);

export const TEACHER_SUB_ROUTES = new Set<AppRoute>([
  'teacher-leaves',
  'teacher-exams',
  'teacher-learning',
  'teacher-quizzes',
  'teacher-lesson-plans',
  'teacher-ptm',
  'driver-gps',
  'ai-assistant',
]);

export function isSubRoute(route: AppRoute): boolean {
  return !ROOT_TABS.has(route);
}

export type CampusServiceTab = 'library' | 'transport' | 'hostel';

interface MobileNavigationState {
  activeTab: AppRoute;
  campusInitialTab: CampusServiceTab;
  history: AppRoute[];
  isChatRoomOpen: boolean;
  chatRoomClose: (() => void) | null;
  setActiveTab: (route: AppRoute, options?: { push?: boolean }) => void;
  openScreen: (route: AppRoute) => void;
  openCampusTab: (tab: CampusServiceTab) => void;
  goBack: (userType?: PortalUserType | null) => AppRoute;
  setChatRoomHandler: (close: (() => void) | null) => void;
  reset: () => void;
}

export const useMobileNavigationStore = create<MobileNavigationState>((set, get) => ({
  activeTab: 'home',
  campusInitialTab: 'library',
  history: [],
  isChatRoomOpen: false,
  chatRoomClose: null,

  setActiveTab: (route, options) => {
    const { activeTab, history } = get();
    if (route === activeTab) return;

    const shouldPush =
      options?.push === true ||
      (options?.push !== false && ROOT_TABS.has(activeTab) && !ROOT_TABS.has(route));

    if (shouldPush) {
      const nextHistory = [...history, activeTab].slice(-10);
      set({ activeTab: route, history: nextHistory });
      return;
    }

    if (ROOT_TABS.has(route)) {
      set({ activeTab: route, history: [] });
      return;
    }

    set({ activeTab: route });
  },

  openScreen: (route) => {
    const { activeTab, history } = get();
    if (route === activeTab) return;
    set({
      activeTab: route,
      history: [...history, activeTab].slice(-10),
    });
  },

  openCampusTab: (tab) => {
    const { activeTab, history } = get();
    if (activeTab === 'campus') {
      set({ campusInitialTab: tab });
      return;
    }
    set({
      campusInitialTab: tab,
      activeTab: 'campus',
      history: [...history, activeTab].slice(-10),
    });
  },

  goBack: (userType) => {
    const { activeTab, history } = get();
    if (history.length > 0) {
      const next = history[history.length - 1];
      set({
        activeTab: next,
        history: history.slice(0, -1),
      });
      return next;
    }
    let fallback: AppRoute = 'home';
    if (activeTab === 'settings') {
      fallback = 'profile';
    } else if (ACADEMIC_SUB_ROUTES.has(activeTab) && userType !== 'TEACHER') {
      fallback = 'academic';
    } else if (TEACHER_SUB_ROUTES.has(activeTab)) {
      fallback = 'home';
    }
    set({ activeTab: fallback, history: [] });
    return fallback;
  },

  setChatRoomHandler: (close) =>
    set({
      isChatRoomOpen: Boolean(close),
      chatRoomClose: close,
    }),

  reset: () =>
    set({
      activeTab: 'home',
      campusInitialTab: 'library',
      history: [],
      isChatRoomOpen: false,
      chatRoomClose: null,
    }),
}));
