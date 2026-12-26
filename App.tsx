import './global.css';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Linking, Pressable, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Text } from '@/components/ui/AppText';
import { AlertTriangle, Lock } from 'lucide-react-native';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { AppErrorBoundary } from '@/components/common/AppErrorBoundary';
import AppUpdateModal from '@/components/common/AppUpdateModal';
import { BiometricLockOverlay } from '@/components/common/BiometricLockOverlay';
import ToastBanner from '@/components/common/ToastBanner';
import DrawerWrapper from '@/components/common/drawer/DrawerWrapper';
import ModalWrapper from '@/components/common/modal/ModalWrapper';
import { BottomTabBar } from '@/components/navigation/BottomTabBar';
import ForgotPasswordScreen from '@/components/pages/auth/ForgotPasswordScreen';
import LoginScreen from '@/components/pages/auth/LoginScreen';
import RoleSelectScreen from '@/components/pages/auth/RoleSelectScreen';
import SchoolSelectScreen from '@/components/pages/auth/SchoolSelectScreen';
import WelcomeScreen from '@/components/pages/auth/WelcomeScreen';
import CommunicationCallOverlay from '@/components/pages/messages/CommunicationCallOverlay';
import CommunicationRuntime from '@/components/pages/messages/CommunicationRuntime';
import { AppCard } from '@/components/ui/AppCard';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { SystemNavigationBar } from '@/components/ui/SystemNavigationBar';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { initializeAppLanguage } from '@/i18n';
import { ensureFreshAccessToken } from '@/lib/apiClient';
import { extractSchoolFromDeepLink } from '@/lib/tenant-helpers';
import { ScreenRegistry } from '@/navigation/ScreenRegistry';
import { QueryProvider } from '@/providers/QueryProvider';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useBiometricLockStore } from '@/stores/useBiometricLockStore';
import {
  ACADEMIC_SUB_ROUTES,
  TEACHER_SUB_ROUTES,
  isSubRoute,
  useMobileNavigationStore,
  type AppRoute,
} from '@/stores/useMobileNavigationStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { AuthRole } from '@/types/auth';
import { useTranslation } from 'react-i18next';

type AuthFlow = 'welcome' | 'school-select' | 'role-select' | 'login' | 'forgot';
type SchoolSelectReturn = 'role-select' | 'login';
const ONBOARDING_KEY = 'educore-onboarding-complete';
const AUTH_ROLE_KEY = 'educore-auth-role';
const isAuthRole = (value: string | null): value is AuthRole =>
  value === 'STUDENT' || value === 'PARENT' || value === 'TEACHER' || value === 'ADMIN';

type SplashScreenModule = typeof import('expo-splash-screen');
let splashScreenModule: SplashScreenModule | null = null;
try {
  // Loaded dynamically so older runtimes without expo-splash-screen keep running.
  splashScreenModule = require('expo-splash-screen') as SplashScreenModule;
  void splashScreenModule.preventAutoHideAsync?.().catch(() => undefined);
} catch {
  splashScreenModule = null;
}

function RootShell({ fontsReady }: { fontsReady: boolean }) {
  const { t } = useTranslation();
  const { status, user, bootstrap } = useAuthStore();
  const hydrateTenant = useTenantStore((s) => s.hydrate);
  const { snapshot: entitlements, isTabEnabled } = useMobileEntitlements();
  const isDark = useThemeStore((s) => s.isDark);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const activeTab = useMobileNavigationStore((s) => s.activeTab);
  const isChatRoomOpen = useMobileNavigationStore((s) => s.isChatRoomOpen);
  const setActiveTab = useMobileNavigationStore((s) => s.setActiveTab);
  const goBack = useMobileNavigationStore((s) => s.goBack);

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
    void bootstrap().finally(() => {
      const authed = useAuthStore.getState().status === 'authenticated';
      void useBiometricLockStore
        .getState()
        .hydrate(authed)
        .catch(() => undefined);
    });
    void hydrateTheme();
    let cancelled = false;
    void Promise.all([
      hydrateTenant(),
      SecureStore.getItemAsync(ONBOARDING_KEY),
      SecureStore.getItemAsync(AUTH_ROLE_KEY),
      Linking.getInitialURL().catch(() => null),
    ])
      .then(async ([savedTenant, complete, savedRole, initialUrl]) => {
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
      })
      .catch(() => {
        if (!cancelled) setAuthFlow('welcome');
      })
      .finally(() => {
        if (!cancelled) setAuthFlowReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [bootstrap, hydrateTenant, hydrateTheme]);

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      const linkSchool = extractSchoolFromDeepLink(url);
      if (!linkSchool || useAuthStore.getState().status === 'authenticated') return;
      void useTenantStore
        .getState()
        .resolveSchool(linkSchool)
        .then(() => setAuthFlow('role-select'), () => undefined);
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
    const navState = useMobileNavigationStore.getState();
    if (navState.chatRoomClose) {
      navState.chatRoomClose();
      return true;
    }
    if (activeTab !== 'home') {
      goBack(user?.type);
      return true;
    }
    return false;
  }, [activeTab, authFlow, authFlowReady, goBack, schoolSelectReturn, status, user?.type]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', handleHardwareBack);
    return () => subscription.remove();
  }, [handleHardwareBack]);

  useEffect(() => {
    let lastState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (state) => {
      const authed = useAuthStore.getState().status === 'authenticated';
      if (state === 'active' && authed) {
        void ensureFreshAccessToken();
        if (lastState === 'background') {
          useBiometricLockStore.getState().lockIfEnabled();
        }
      }
      lastState = state;
    });
    return () => subscription.remove();
  }, []);

  const bottomActiveTab: AppRoute =
    activeTab === 'settings'
      ? 'profile'
      : activeTab === 'notifications'
        ? 'home'
        : TEACHER_SUB_ROUTES.has(activeTab)
          ? 'home'
          : ACADEMIC_SUB_ROUTES.has(activeTab)
            ? user?.type === 'TEACHER'
              ? 'home'
              : 'academic'
            : activeTab;

  const rootClass = isDark ? 'dark flex-1 bg-navy-dark' : 'flex-1 bg-white';
  const appReady = fontsReady && languageReady && status !== 'loading';

  useEffect(() => {
    if (!appReady) return;
    void splashScreenModule?.hideAsync?.().catch(() => undefined);
  }, [appReady]);

  if (!appReady) {
    return (
      <SafeAreaView className={rootClass} edges={['bottom']}>
        <View className="flex-1 items-center justify-center bg-white px-6 dark:bg-navy-dark">
          <BrandLogo size={156} />
          <ActivityIndicator size="small" color={PORTAL_COLORS.primary} className="mt-6" />
        </View>
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      className={rootClass}
      edges={status === 'authenticated' && user ? [] : ['bottom']}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ToastBanner />

      {status !== 'authenticated' || !user ? (
        authFlowReady ? (
          <Animated.View key={authFlow} entering={FadeInRight.duration(220)} className="flex-1">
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
                  ]).finally(() => setAuthFlow('login'));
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
        ) : (
          <View className="flex-1 items-center justify-center bg-white px-6 dark:bg-navy-dark">
            <BrandLogo size={156} />
            <ActivityIndicator size="small" color={PORTAL_COLORS.primary} className="mt-6" />
          </View>
        )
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
          <Animated.View
            key={activeTab}
            entering={isSubRoute(activeTab) ? FadeInRight.duration(200) : FadeIn.duration(170)}
            className="flex-1"
          >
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
              <ScreenRegistry
                activeTab={activeTab}
                userType={user.type}
                onNavigate={setActiveTab}
                onGoBack={() => goBack(user.type)}
              />
            )}
          </Animated.View>
          {!(activeTab === 'message' && isChatRoomOpen) ? (
            <BottomTabBar
              activeTab={bottomActiveTab}
              userType={user.type}
              entitlements={entitlements}
              onSelect={setActiveTab}
            />
          ) : null}
        </View>
      )}

      <ModalWrapper />
      <DrawerWrapper />
      <AppUpdateModal />
      {status === 'authenticated' && user ? <CommunicationCallOverlay /> : null}
      {status === 'authenticated' && user ? <BiometricLockOverlay /> : null}
    </SafeAreaView>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts([
    {
      fontFamily: 'Inter',
      fontDefinitions: [
        { path: require('./assets/fonts/Inter-Regular.ttf'), weight: 400 },
        { path: require('./assets/fonts/Inter-Medium.ttf'), weight: 500 },
        { path: require('./assets/fonts/Inter-SemiBold.ttf'), weight: 600 },
        { path: require('./assets/fonts/Inter-Bold.ttf'), weight: 700 },
      ],
    },
  ]);

  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <QueryProvider>
          <SystemNavigationBar />
          <RootShell fontsReady={fontsLoaded || Boolean(fontError)} />
        </QueryProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}
