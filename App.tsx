import './global.css';
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import ToastBanner from '@/components/common/ToastBanner';
import DrawerWrapper from '@/components/common/drawer/DrawerWrapper';
import ModalWrapper from '@/components/common/modal/ModalWrapper';
import {
  BottomTabBar,
} from '@/components/navigation/BottomTabBar';
import AcademicScreen from '@/components/pages/academic/AcademicScreen';
import LoginScreen from '@/components/pages/auth/LoginScreen';
import WelcomeScreen from '@/components/pages/auth/WelcomeScreen';
import RoleSelectScreen from '@/components/pages/auth/RoleSelectScreen';
import ForgotPasswordScreen from '@/components/pages/auth/ForgotPasswordScreen';
import CalendarScreen from '@/components/pages/calendar/CalendarScreen';
import FeesScreen from '@/components/pages/fees/FeesScreen';
import HomeScreen from '@/components/pages/home/HomeScreen';
import MessagesScreen from '@/components/pages/messages/MessagesScreen';
import NoticesScreen from '@/components/pages/notices/NoticesScreen';
import NotificationsScreen from '@/components/pages/notices/NotificationsScreen';
import ProfileScreen from '@/components/pages/profile/ProfileScreen';
import SettingsScreen from '@/components/pages/profile/SettingsScreen';
import { ScreenSkeleton } from '@/components/ui/ScreenSkeleton';
import TeacherWorkspaceScreen from '@/components/pages/teacher/TeacherWorkspaceScreen';
import { QueryProvider } from '@/providers/QueryProvider';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import type { AuthRole } from '@/types/auth';
import { initializeAppLanguage } from '@/i18n';

type AuthFlow = 'welcome' | 'role-select' | 'login' | 'forgot';
const ONBOARDING_KEY = 'educore-onboarding-complete';
const AUTH_ROLE_KEY = 'educore-auth-role';
const isAuthRole = (value: string | null): value is AuthRole =>
  value === 'STUDENT' || value === 'PARENT' || value === 'TEACHER';

function RootShell() {
  const { status, user, bootstrap } = useAuthStore();
  const isDark = useThemeStore((s) => s.isDark);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const activeTab = useMobileNavigationStore((s) => s.activeTab);
  const setActiveTab = useMobileNavigationStore((s) => s.setActiveTab);
  const [authFlow, setAuthFlow] = useState<AuthFlow>('welcome');
  const [authRole, setAuthRole] = useState<AuthRole>('STUDENT');
  const [authFlowReady, setAuthFlowReady] = useState(false);
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    void initializeAppLanguage().finally(() => setLanguageReady(true));
    void bootstrap();
    void hydrateTheme();
    void Promise.all([
      SecureStore.getItemAsync(ONBOARDING_KEY),
      SecureStore.getItemAsync(AUTH_ROLE_KEY),
    ]).then(([complete, savedRole]) => {
      if (complete === 'true' && isAuthRole(savedRole)) {
        setAuthRole(savedRole);
        setAuthFlow('login');
      }
    }).catch(() => {
      setAuthFlow('welcome');
    }).finally(() => setAuthFlowReady(true));
  }, [bootstrap, hydrateTheme]);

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
      else return false;
      return true;
    }
    if (activeTab === 'settings') {
      setActiveTab('profile');
      return true;
    }
    if (activeTab !== 'home') {
      setActiveTab('home');
      return true;
    }
    return false;
  }, [activeTab, authFlow, authFlowReady, status]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', handleHardwareBack);
    return () => subscription.remove();
  }, [handleHardwareBack]);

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
            ) : authFlow === 'role-select' ? (
              <RoleSelectScreen
                onBack={() => setAuthFlow('welcome')}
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
              <LoginScreen role={authRole} onBack={() => setAuthFlow('role-select')} onForgot={() => setAuthFlow('forgot')} />
            )}
          </Animated.View>
        ) : <ScreenSkeleton />
      ) : (
        <View className="flex-1">
          <Animated.View key={activeTab} entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(160)} className="flex-1">
            {activeTab === 'home' &&
              (user.type === 'TEACHER' ? (
                <TeacherWorkspaceScreen />
              ) : (
                <HomeScreen onNavigate={(tab) => setActiveTab(tab)} />
              ))}
            {activeTab === 'message' && <MessagesScreen />}
            {activeTab === 'calendar' && <CalendarScreen />}
            {activeTab === 'academic' && <AcademicScreen />}
            {activeTab === 'fees' && <FeesScreen />}
            {activeTab === 'notices' && <NoticesScreen />}
            {activeTab === 'notifications' && <NotificationsScreen onBack={() => setActiveTab('home')} />}
            {activeTab === 'profile' && <ProfileScreen />}
            {activeTab === 'settings' && <SettingsScreen onBack={() => setActiveTab('profile')} />}
          </Animated.View>
          <BottomTabBar
            activeTab={activeTab === 'settings' ? 'profile' : activeTab === 'notifications' ? 'home' : activeTab}
            userType={user.type}
            onSelect={(tab) => setActiveTab(tab)}
          />
        </View>
      )}

      <ModalWrapper />
      <DrawerWrapper />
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
