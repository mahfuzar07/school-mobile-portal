import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Constants from 'expo-constants';
import { ArrowLeft, Bell, Building2, DownloadCloud, Fingerprint, KeyRound, LogOut, MoonStar, RefreshCw, ShieldCheck } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import {
  getPushPermissionStatus,
  registerPushToken,
  type PushPermissionStatus,
} from '@/lib/pushRegistration';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useBiometricLockStore } from '@/stores/useBiometricLockStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { getInstalledAppVersion, useAppUpdateStore } from '@/stores/useAppUpdateStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { Switch } from '@/components/ui/switch';
import { changeAppLanguage, getAppLocale, type AppLanguage } from '@/i18n';
import { useSessionInfo } from '@/hooks/use-session-info';

export default function SettingsScreen({
  onBack,
}: {
  onBack: () => void;
}) {
  const { t, i18n } = useTranslation();
  const isDark = useThemeStore((state) => state.isDark);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const signOut = useAuthStore((state) => state.signOut);
  const tenant = useTenantStore((state) => state.tenant);
  const { planName, subscriptionStatus } = useMobileEntitlements();
  const { openModal, showToast } = useLayoutStore();
  const session = useSessionInfo();
  const checkingUpdates = useAppUpdateStore((s) => s.checking);
  const otaReady = useAppUpdateStore((s) => s.otaReady);
  const releaseUpdate = useAppUpdateStore((s) => s.releaseUpdate);
  const checkForUpdates = useAppUpdateStore((s) => s.checkForUpdates);
  const installedVersion = getInstalledAppVersion();
  const [pushStatus, setPushStatus] = useState<PushPermissionStatus>('undetermined');
  const [updatingPush, setUpdatingPush] = useState(false);
  const bioAvailable = useBiometricLockStore((s) => s.available);
  const bioLabel = useBiometricLockStore((s) => s.biometricLabel);
  const bioEnabled = useBiometricLockStore((s) => s.enabled);
  const setBioEnabled = useBiometricLockStore((s) => s.setEnabled);
  const hydrateBio = useBiometricLockStore((s) => s.hydrate);
  const fcmConfigured = Boolean(
    (Constants.expoConfig?.extra as { fcmConfigured?: boolean } | undefined)?.fcmConfigured,
  );

  useEffect(() => {
    void getPushPermissionStatus().then(setPushStatus);
    void hydrateBio(false);
  }, [hydrateBio]);

  async function handleToggleBiometric(next: boolean) {
    const ok = await setBioEnabled(next);
    if (!ok) {
      showToast({
        message: t('Could not update biometric app lock.'),
        type: 'error',
      });
      return;
    }
    showToast({
      message: next
        ? t('Biometric app lock enabled.')
        : t('Biometric app lock disabled.'),
      type: 'success',
    });
  }

  async function handleEnablePush() {
    setUpdatingPush(true);
    try {
      const token = await registerPushToken();
      const next = await getPushPermissionStatus();
      setPushStatus(next);
      if (token) {
        showToast({ message: t('Push notifications enabled.'), type: 'success' });
      } else if (next === 'granted') {
        showToast({
          message: t('Notifications enabled. Realtime alerts are active.'),
          type: 'success',
        });
      } else if (next === 'denied') {
        showToast({
          message: t('Enable notifications in your phone settings.'),
          type: 'error',
        });
      } else {
        showToast({
          message: t('Push notifications require a physical device build.'),
          type: 'info',
        });
      }
    } finally {
      setUpdatingPush(false);
    }
  }

  async function handleCheckUpdates() {
    const result = await checkForUpdates({ manual: true });
    if (result === 'up-to-date') {
      showToast({ message: t('You are on the latest version.'), type: 'success' });
    } else if (result === 'error') {
      showToast({ message: t('Could not check for updates right now.'), type: 'error' });
    }
  }

  function formatSessionDate(value: string | null | undefined) {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleString(getAppLocale(), {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  const sessionStarted = formatSessionDate(session?.startedAt);
  const sessionExpires = formatSessionDate(session?.expiresAt);

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Settings"
        subtitle="Account and app preferences"
        rightSlot={
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t('Back to profile')} hitSlop={4} className="h-11 w-11 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10">
            <ArrowLeft size={18} color={PORTAL_COLORS.primary} />
          </Pressable>
        }
      />
      <ScrollView className="flex-1 px-5 pt-5" contentContainerStyle={{ paddingBottom: 28, gap: 18 }}>
        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">{t('School workspace')}</Text>
          <AppCard className="gap-3">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
                <Building2 size={19} color={PORTAL_COLORS.primary} />
              </View>
              <View className="flex-1">
                <Text numberOfLines={1} className="text-sm font-semibold text-navy dark:text-slate-100">
                  {tenant?.name ?? t('Default school')}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                  {tenant?.primaryDomain ?? tenant?.code ?? tenant?.slug ?? t('Projuktik School workspace')}
                </Text>
              </View>
              {planName ? (
                <StatusBadge
                  label={planName}
                  tone={subscriptionStatus === 'ACTIVE' || subscriptionStatus === 'TRIALING' ? 'success' : 'info'}
                />
              ) : null}
            </View>
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">{t("Appearance")}</Text>
          <AppCard className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10"><MoonStar size={19} color={PORTAL_COLORS.primary} /></View>
            <View className="flex-1"><Text className="text-sm font-semibold text-navy dark:text-slate-100">{t("Dark theme")}</Text><Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">{t("Use the comfortable navy appearance")}</Text></View>
            <Switch checked={isDark} onCheckedChange={toggleTheme} accessibilityLabel={t('Dark theme')} />
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">{t('Language')}</Text>
          <AppCard className="gap-3">
            <View>
              <Text className="text-sm font-semibold text-navy dark:text-slate-100">{t('App language')}</Text>
              <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">{t('Choose the language used throughout the app.')}</Text>
            </View>
            <View className="flex-row gap-2">
              {([['bn', 'বাংলা'], ['en', 'English']] as Array<[AppLanguage, string]>).map(([language, label]) => {
                const active = i18n.language.startsWith(language);
                return <Pressable key={language} accessibilityRole="radio" accessibilityState={{ selected: active }} onPress={() => void changeAppLanguage(language)} className={`flex-1 items-center rounded-xl border py-3 ${active ? 'border-primary bg-primary-soft dark:bg-white/10' : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'}`}><Text className={`text-sm font-semibold ${active ? 'text-primary' : 'text-navy-muted dark:text-slate-300'}`}>{label}</Text></Pressable>;
              })}
            </View>
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">{t("Security")}</Text>
          <Pressable onPress={() => openModal({ modalType: 'change-password' })} className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-navy-card">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10"><KeyRound size={18} color={PORTAL_COLORS.primary} /></View>
            <View className="flex-1"><Text className="text-sm font-semibold text-navy dark:text-slate-100">{t("Change password")}</Text><Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">{t("Verify your current password first")}</Text></View>
            <ArrowLeft size={17} color={PORTAL_COLORS.navyMuted} style={{ transform: [{ rotate: '180deg' }] }} />
          </Pressable>
          <AppCard className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
              <Fingerprint size={18} color={PORTAL_COLORS.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                {t('Biometric App Lock')}
              </Text>
              <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                {bioAvailable
                  ? t('Require {{method}} when reopening the app', { method: t(bioLabel) })
                  : t('Available after native v1.1.0 build on supported devices')}
              </Text>
            </View>
            <Switch
              checked={bioEnabled}
              disabled={!bioAvailable}
              onCheckedChange={(v) => void handleToggleBiometric(v)}
              accessibilityLabel={t('Biometric App Lock')}
            />
          </AppCard>
          <AppCard className="gap-3">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10"><ShieldCheck size={18} color="#10b981" /></View>
              <View className="flex-1"><Text className="text-sm font-semibold text-navy dark:text-slate-100">{t("Protected session")}</Text><Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">{t("You stay signed in across app restarts unless you sign out.")}</Text></View>
            </View>
            <View className="gap-2 rounded-2xl bg-canvas p-3 dark:bg-white/5">
              {sessionStarted ? (
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">{t("Signed in")}</Text>
                  <Text className="text-[11px] font-semibold text-navy dark:text-slate-200">{sessionStarted}</Text>
                </View>
              ) : null}
              {sessionExpires ? (
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">{t("Session valid until")}</Text>
                  <Text className="text-[11px] font-semibold text-navy dark:text-slate-200">{sessionExpires}</Text>
                </View>
              ) : null}
              <Text className="text-[10.5px] leading-4 text-navy-muted dark:text-slate-400">
                {t("Access refreshes automatically when you open the app, so you only need to sign in again after you sign out or the session expires.")}
              </Text>
            </View>
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">{t('Notifications')}</Text>
          <AppCard className="gap-3">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
                <Bell size={18} color={PORTAL_COLORS.primary} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                  {t('Push notifications')}
                </Text>
                <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                  {t('Get instant alerts for exams, results, notices and calls.')}
                </Text>
                <Text className="mt-0.5 text-[10.5px] text-navy-muted dark:text-slate-400">
                  {fcmConfigured
                    ? t('FCM v1 background push configured')
                    : t('Foreground realtime active · add google-services.json for killed-app Android push')}
                </Text>
              </View>
              <StatusBadge
                label={
                  pushStatus === 'granted'
                    ? 'Enabled'
                    : pushStatus === 'denied'
                      ? 'Disabled'
                      : 'Not set'
                }
                tone={
                  pushStatus === 'granted'
                    ? 'success'
                    : pushStatus === 'denied'
                      ? 'danger'
                      : 'warning'
                }
              />
            </View>
            <Pressable
              disabled={updatingPush}
              onPress={() => void handleEnablePush()}
              className="flex-row items-center justify-center gap-2 rounded-xl border border-canvas-border bg-canvas py-2.5 active:opacity-80 dark:border-white/10 dark:bg-navy-dark"
            >
              {updatingPush ? (
                <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
              ) : (
                <>
                  <Bell size={14} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-semibold text-primary">
                    {t(pushStatus === 'granted' ? 'Refresh push token' : 'Enable notifications')}
                  </Text>
                </>
              )}
            </Pressable>
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">{t('App updates')}</Text>
          <AppCard className="gap-3">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
                <DownloadCloud size={18} color={PORTAL_COLORS.primary} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                  {t('Projuktik School')} v{installedVersion}
                </Text>
                <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                  {t('Automatically checks for OTA and APK updates.')}
                </Text>
                <Text className="mt-0.5 text-[10.5px] text-navy-muted dark:text-slate-400">
                  {fcmConfigured
                    ? t('FCM v1 background push configured')
                    : t('Foreground realtime active · add google-services.json for killed-app Android push')}
                </Text>
              </View>
              <StatusBadge
                label={
                  otaReady
                    ? 'Update ready'
                    : releaseUpdate
                      ? `v${releaseUpdate.version}`
                      : 'Up to date'
                }
                tone={otaReady || releaseUpdate ? 'warning' : 'success'}
              />
            </View>
            <Pressable
              disabled={checkingUpdates}
              onPress={() => void handleCheckUpdates()}
              className="flex-row items-center justify-center gap-2 rounded-xl border border-canvas-border bg-canvas py-2.5 active:opacity-80 dark:border-white/10 dark:bg-navy-dark"
            >
              {checkingUpdates ? (
                <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
              ) : (
                <>
                  <RefreshCw size={14} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-semibold text-primary">
                    {t('Check for updates')}
                  </Text>
                </>
              )}
            </Pressable>
          </AppCard>
        </View>

        <Pressable onPress={() => void signOut()} className="mt-1 flex-row items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 py-4 active:opacity-80">
          <LogOut size={17} color="#e11d48" />
          <Text className="text-sm font-semibold text-rose-600 dark:text-rose-400">{t("Sign out")}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
