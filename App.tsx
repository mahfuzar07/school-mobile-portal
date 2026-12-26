import './global.css';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, Linking, Pressable, Text, View } from 'react-native';
import { AlertTriangle, Lock } from 'lucide-react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import ToastBanner from '@/components/common/ToastBanner';
import AppUpdateModal from '@/components/common/AppUpdateModal';
import DrawerWrapper from '@/components/common/drawer/DrawerWrapper';
import ModalWrapper from '@/components/common/modal/ModalWrapper';
import {
  BottomTabBar,
} from '@/components/navigation/BottomTabBar';
import AcademicScreen from '@/components/pages/academic/AcademicScreen';
import AttendanceScreen from '@/components/pages/attendance/AttendanceScreen';
import CertificatesScreen from '@/components/pages/certificates/CertificatesScreen';
import CampusServicesScreen from '@/components/pages/campus/CampusServicesScreen';
import HomeworkScreen from '@/components/pages/homework/HomeworkScreen';
import LearningScreen from '@/components/pages/learning/LearningScreen';
import LeavesScreen from '@/components/pages/leaves/LeavesScreen';
import QuizzesScreen from '@/components/pages/quizzes/QuizzesScreen';
import ResultsScreen from '@/components/pages/results/ResultsScreen';
import TimetableScreen from '@/components/pages/timetable/TimetableScreen';
import LoginScreen from '@/components/pages/auth/LoginScreen';
import SchoolSelectScreen from '@/components/pages/auth/SchoolSelectScreen';
import WelcomeScreen from '@/components/pages/auth/WelcomeScreen';
import RoleSelectScreen from '@/components/pages/auth/RoleSelectScreen';
import ForgotPasswordScreen from '@/components/pages/auth/ForgotPasswordScreen';
import CalendarScreen from '@/components/pages/calendar/CalendarScreen';
import FeesScreen from '@/components/pages/fees/FeesScreen';
import HomeScreen from '@/components/pages/home/HomeScreen';
import MessagesScreen from '@/components/pages/messages/MessagesScreen';
import CommunicationCallOverlay from '@/components/pages/messages/CommunicationCallOverlay';
import CommunicationRuntime from '@/components/pages/messages/CommunicationRuntime';
import NoticesScreen from '@/components/pages/notices/NoticesScreen';
import NotificationsScreen from '@/components/pages/notices/NotificationsScreen';
import ProfileScreen from '@/components/pages/profile/ProfileScreen';
import SettingsScreen from '@/components/pages/profile/SettingsScreen';
import { AppCard } from '@/components/ui/AppCard';
import { ScreenSkeleton } from '@/components/ui/ScreenSkeleton';
import TeacherWorkspaceScreen from '@/components/pages/teacher/TeacherWorkspaceScreen';
import TeacherAttendanceScreen from '@/components/pages/teacher/TeacherAttendanceScreen';
import TeacherHomeworkScreen from '@/components/pages/teacher/TeacherHomeworkScreen';
import TeacherLeavesScreen from '@/components/pages/teacher/TeacherLeavesScreen';
import TeacherExamMarksScreen from '@/components/pages/teacher/TeacherExamMarksScreen';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { QueryProvider } from '@/providers/QueryProvider';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore, type AppRoute } from '@/stores/useMobileNavigationStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { extractSchoolFromDeepLink } from '@/lib/tenant-helpers';
import { ensureFreshAccessToken } from '@/lib/apiClient';
import type { AuthRole } from '@/types/auth';
import { initializeAppLanguage } from '@/i18n';
import { useTranslation } from 'react-i18next';

type AuthFlow = 'welcome' | 'school-select' | 'role-select' | 'login' | 'forgot';
type SchoolSelectReturn = 'role-select' | 'login';
const ONBOARDING_KEY = 'educore-onboarding-complete';
const AUTH_ROLE_KEY = 'educore-auth-role';
const isAuthRole = (value: string | null): value is AuthRole =>
  value === 'STUDENT' || value === 'PARENT' || value === 'TEACHER';

function RootShell() {
  const { t } = useTranslation();
  const { status, user, bootstrap } = useAuthStore();
  const hydrateTenant = useTenantStore((s) => s.hydrate);
  const { snapshot: entitlements, isTabEnabled } = useMobileEntitlements();
  const isDark = useThemeStore((s) => s.isDark);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const activeTab = useMobileNavigationStore((s) => s.activeTab);
  const setActiveTab = useMobileNavigationStore((s) => s.setActiveTab);
  const [authFlow, setAuthFlow] = useState<AuthFlow>('welcome');
  const [authRole, setAuthRole] = useState<AuthRole>('STUDENT');
  const [schoolSelectReturn, setSchoolSelectReturn] = useState<SchoolSelectReturn>('role-select');
  const [authFlowReady, setAuthFlowReady] = useState(false);
  const [languageReady, setLanguageReady] = useState(false);

  const openSchoolSelect = useCallback((returnTo: SchoolSelectReturn) => {
    setSchoolSelectReturn(returnTo);
    setAuthFlow('school-select');
  }, []);

  useEffect(() => {
    void initializeAppLanguage().finally(() => setLanguageReady(true));
    void bootstrap();
    void hydrateTheme();
    let cancelled = false;
    void Promise.all([
      hydrateTenant(),
      SecureStore.getItemAsync(ONBOARDING_KEY),
      SecureStore.getItemAsync(AUTH_ROLE_KEY),
      Linking.getInitialURL().catch(() => null),
    ]).then(async ([savedTenant, complete, savedRole, initialUrl]) => {
      let hasTenant = Boolean(savedTenant);
      const deepLinkSchool = extractSchoolFromDeepLink(initialUrl);
      if (deepLinkSchool && complete !== 'true') {
        const linked = await useTenantStore
          .getState()
          .resolveSchool(deepLinkSchool)
          .catch(() => null);
        if (linked) hasTenant = true;
      }
      if (cancelled) return;
      if (complete === 'true' && isAuthRole(savedRole)) {
        setAuthRole(savedRole);
        setAuthFlow('login');
      } else if (hasTenant || complete === 'true') {
        setAuthFlow('role-select');
      } else {
        setAuthFlow('welcome');
      }
    }).catch(() => {
      if (!cancelled) setAuthFlow('welcome');
    }).finally(() => {
      if (!cancelled) setAuthFlowReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [bootstrap, hydrateTenant, hydrateTheme]);

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      const linkSchool = extractSchoolFromDeepLink(url);
      if (!linkSchool) return;
      if (useAuthStore.getState().status === 'authenticated') return;
      void useTenantStore
        .getState()
        .resolveSchool(linkSchool)
        .then(
          () => setAuthFlow('role-select'),
          () => undefined,
        );
    });
    return () => subscription.remove();
  }, []);

  const handleHardwareBack = useCallback(() => {
    const layout = useLayoutStore.getState();
    if (layout.isModalOpen) {
      if (!layout.modalDismissible) return true;
      if (layout.modalHistory.length) layout.popModal();
      else layout.closeModal();
      return true;
    }
    if (layout.isDrawerOpen) {
      if (layout.drawerHistory.length) layout.popDrawer();
      else layout.closeDrawer();
      return true;
    }
    if (status !== 'authenticated' && authFlowReady) {
      if (authFlow === 'forgot') setAuthFlow('login');
      else if (authFlow === 'login') setAuthFlow('role-select');
      else if (authFlow === 'role-select') setAuthFlow('welcome');
      else if (authFlow === 'school-select') setAuthFlow(schoolSelectReturn);
      else return false;
      return true;
    }
    if (activeTab === 'settings') {
      setActiveTab('profile');
      return true;
    }
    if (activeTab !== 'home') {
      const isAcademicModule = [
        'attendance',
        'timetable',
        'results',
        'homework',
        'quizzes',
        'certificates',
        'learning',
        'leaves',
        'campus',
      ].includes(activeTab);
      setActiveTab(
        isAcademicModule && user?.type !== 'TEACHER' ? 'academic' : 'home',
      );
      return true;
    }
    return false;
  }, [activeTab, authFlow, authFlowReady, schoolSelectReturn, setActiveTab, status, user?.type]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', handleHardwareBack);
    return () => subscription.remove();
  }, [handleHardwareBack]);

  // Keep the long-lived mobile session warm whenever the app returns to the
  // foreground. A failed/offline refresh leaves stored tokens untouched.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (useAuthStore.getState().status === 'authenticated') {
        void ensureFreshAccessToken();
      }
    });
    return () => subscription.remove();
  }, []);

  const academicModuleTabs: AppRoute[] = [
    'attendance',
    'timetable',
    'results',
    'homework',
    'quizzes',
    'certificates',
    'learning',
    'leaves',
    'campus',
  ];
  const teacherSubTabs: AppRoute[] = ['teacher-leaves', 'teacher-exams'];
  const bottomActiveTab: AppRoute =
    activeTab === 'settings'
      ? 'profile'
      : activeTab === 'notifications'
        ? 'home'
        : teacherSubTabs.includes(activeTab)
          ? 'home'
          : academicModuleTabs.includes(activeTab)
            ? user?.type === 'TEACHER'
              ? 'home'
              : 'academic'
            : activeTab;

  const rootClass = isDark ? 'dark flex-1 bg-navy-dark' : 'flex-1 bg-canvas';

  if (status === 'loading') {
    return (
      <SafeAreaView className={rootClass} edges={['bottom']}>
        <ScreenSkeleton />
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </SafeAreaView>
    );
  }

  if (!languageReady) {
    return (
      <SafeAreaView className={rootClass} edges={['bottom']}>
        <ScreenSkeleton />
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className={rootClass} edges={['bottom']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ToastBanner />

      {status !== 'authenticated' || !user ? (
        authFlowReady ? (
          <Animated.View key={authFlow} entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(160)} className="flex-1">
            {authFlow === 'welcome' ? (
              <WelcomeScreen onContinue={() => setAuthFlow('role-select')} />
            ) : authFlow === 'school-select' ? (
              <SchoolSelectScreen
                onBack={() => setAuthFlow(schoolSelectReturn)}
                onContinue={() => setAuthFlow(schoolSelectReturn)}
              />
            ) : authFlow === 'role-select' ? (
              <RoleSelectScreen
                onBack={() => setAuthFlow('welcome')}
                onChangeSchool={() => openSchoolSelect('role-select')}
                onFindSchool={() => openSchoolSelect('role-select')}
                onContinue={(role) => {
                  setAuthRole(role);
                  void Promise.all([
                    SecureStore.setItemAsync(AUTH_ROLE_KEY, role),
                    SecureStore.setItemAsync(ONBOARDING_KEY, 'true'),
                  ]).then(
                    () => setAuthFlow('login'),
                    () => setAuthFlow('login'),
                  );
                }}
              />
            ) : authFlow === 'forgot' ? (
              <ForgotPasswordScreen role={authRole} onBack={() => setAuthFlow('login')} />
            ) : (
              <LoginScreen
                role={authRole}
                onBack={() => setAuthFlow('role-select')}
                onForgot={() => setAuthFlow('forgot')}
                onChangeSchool={() => openSchoolSelect('login')}
              />
            )}
          </Animated.View>
        ) : <ScreenSkeleton />
      ) : (
        <View className="flex-1">
          <CommunicationRuntime />
          {entitlements?.isReadOnly ? (
            <View className="flex-row items-center gap-2 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2">
              <AlertTriangle size={14} color="#d97706" />
              <Text className="flex-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                {t("Your school's subscription is in read-only mode. Contact your school administrator.")}
              </Text>
            </View>
          ) : null}
          <Animated.View key={activeTab} entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(160)} className="flex-1">
            {!isTabEnabled(activeTab) ? (
              <View className="flex-1 items-center justify-center bg-canvas px-6 dark:bg-navy-dark">
                <AppCard className="w-full items-center gap-3 p-6">
                  <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft dark:bg-white/10">
                    <Lock size={22} color={PORTAL_COLORS.primary} />
                  </View>
                  <Text className="text-center text-base font-bold text-navy dark:text-slate-100">
                    {t('Module unavailable')}
                  </Text>
                  <Text className="text-center text-xs leading-5 text-navy-muted dark:text-slate-400">
                    {t("This module is not included in your school's current subscription plan.")}
                  </Text>
                  <Pressable
                    onPress={() => setActiveTab('home')}
                    className="mt-2 rounded-xl bg-primary px-5 py-2.5 active:bg-primary-dark"
                  >
                    <Text className="text-xs font-semibold text-white">{t('Back to Home')}</Text>
                  </Pressable>
                </AppCard>
              </View>
            ) : (
              <>
                {activeTab === 'home' &&
                  (user.type === 'TEACHER' ? (
                    <TeacherWorkspaceScreen onNavigate={(tab) => setActiveTab(tab)} />
                  ) : (
                    <HomeScreen onNavigate={(tab) => setActiveTab(tab)} />
                  ))}
                {activeTab === 'message' && <MessagesScreen />}
                {activeTab === 'calendar' && <CalendarScreen />}
                {activeTab === 'academic' && (
                  <AcademicScreen onNavigate={(tab) => setActiveTab(tab)} />
                )}
                {activeTab === 'attendance' && <AttendanceScreen />}
                {activeTab === 'timetable' && <TimetableScreen />}
                {activeTab === 'results' && <ResultsScreen />}
                {activeTab === 'homework' && <HomeworkScreen />}
                {activeTab === 'quizzes' && <QuizzesScreen />}
                {activeTab === 'learning' && <LearningScreen />}
                {activeTab === 'leaves' && <LeavesScreen />}
                {activeTab === 'campus' && <CampusServicesScreen />}
                {activeTab === 'certificates' && <CertificatesScreen />}
                {activeTab === 'teacher-attendance' && <TeacherAttendanceScreen />}
                {activeTab === 'teacher-homework' && <TeacherHomeworkScreen />}
                {activeTab === 'teacher-leaves' && <TeacherLeavesScreen />}
                {activeTab === 'teacher-exams' && <TeacherExamMarksScreen />}
                {activeTab === 'fees' && <FeesScreen />}
                {activeTab === 'notices' && <NoticesScreen />}
                {activeTab === 'notifications' && <NotificationsScreen onBack={() => setActiveTab('home')} />}
                {activeTab === 'profile' && <ProfileScreen />}
                {activeTab === 'settings' && (
                  <SettingsScreen
                    onBack={() => setActiveTab('profile')}
                    onSwitchedSchool={() => openSchoolSelect('role-select')}
                  />
                )}
              </>
            )}
          </Animated.View>
          <BottomTabBar
            activeTab={bottomActiveTab}
            userType={user.type}
            entitlements={entitlements}
            onSelect={(tab) => setActiveTab(tab)}
          />
        </View>
      )}

      <ModalWrapper />
      <DrawerWrapper />
      <AppUpdateModal />
      {status === 'authenticated' && user ? (
        <CommunicationCallOverlay />
      ) : null}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryProvider>
        <RootShell />
      </QueryProvider>
    </SafeAreaProvider>
  );
}
