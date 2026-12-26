import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import {
  Bell,
  Building2,
  ChevronRight,
  DownloadCloud,
  Fingerprint,
  KeyRound,
  LogOut,
  MoonStar,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import {
  getPushNotificationsEnabled,
  setPushNotificationsEnabled,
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
  const [pushEnabled, setPushEnabled] = useState(true);
  const [updatingPush, setUpdatingPush] = useState(false);
  const bioAvailable = useBiometricLockStore((s) => s.available);
  const bioLabel = useBiometricLockStore((s) => s.biometricLabel);
  const bioEnabled = useBiometricLockStore((s) => s.enabled);
  const setBioEnabled = useBiometricLockStore((s) => s.setEnabled);
  const hydrateBio = useBiometricLockStore((s) => s.hydrate);

  useEffect(() => {
    void getPushNotificationsEnabled().then(setPushEnabled);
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

  async function handleTogglePush(next: boolean) {
    setUpdatingPush(true);
    try {
      const result = await setPushNotificationsEnabled(next);
      setPushEnabled(result.enabled);
      if (result.permissionDenied) {
        showToast({
          message: t('Allow notifications in device settings'),
          type: 'warning',
        });
      } else if (result.unavailable) {
        showToast({
          message: t('Not supported on this device'),
          type: 'info',
        });
      } else if (result.enabled) {
        showToast({ message: t('Notifications enabled'), type: 'success' });
      } else {
        showToast({ message: t('Notifications turned off'), type: 'info' });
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
      <ScreenHeader title="Settings" onBackPress={onBack} />
      <ScrollView className="flex-1 px-5 pt-5" contentContainerStyle={{ paddingBottom: 28, gap: 18 }}>
        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t('School workspace')}
          </Text>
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
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t('Appearance')}
          </Text>
          <AppCard className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
              <MoonStar size={19} color={PORTAL_COLORS.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                {t('Dark theme')}
              </Text>
            </View>
            <Switch checked={isDark} onCheckedChange={toggleTheme} accessibilityLabel={t('Dark theme')} />
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t('Language')}
          </Text>
          <AppCard className="gap-3">
            <Text className="text-sm font-semibold text-navy dark:text-slate-100">
              {t('App language')}
            </Text>
            <View className="flex-row gap-2">
              {([['bn', 'বাংলা'], ['en', 'English']] as Array<[AppLanguage, string]>).map(([language, label]) => {
                const active = i18n.language.startsWith(language);
                return (
                  <Pressable
                    key={language}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => void changeAppLanguage(language)}
                    className={`flex-1 items-center rounded-xl border py-3 ${active ? 'border-primary bg-primary-soft dark:bg-white/10' : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'}`}
                  >
                    <Text className={`text-sm font-semibold ${active ? 'text-primary' : 'text-navy-muted dark:text-slate-300'}`}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t('Notifications')}
          </Text>
          <AppCard className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
              <Bell size={18} color={PORTAL_COLORS.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                {t('Push Notifications')}
              </Text>
            </View>
            {updatingPush ? (
              <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
            ) : (
              <Switch
                checked={pushEnabled}
                onCheckedChange={(v) => void handleTogglePush(v)}
                accessibilityLabel={t('Push Notifications')}
              />
            )}
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t('Security')}
          </Text>
          <Pressable
            onPress={() => openModal({ modalType: 'change-password' })}
            className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-navy-card"
          >
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
              <KeyRound size={18} color={PORTAL_COLORS.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                {t('Change password')}
              </Text>
            </View>
            <ChevronRight size={17} color={PORTAL_COLORS.navyMuted} />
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
                  : t('Not supported on this device')}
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
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10">
                <ShieldCheck size={18} color="#10b981" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                  {t('Protected session')}
                </Text>
              </View>
            </View>
            {sessionStarted || sessionExpires ? (
              <View className="gap-2 rounded-2xl bg-canvas p-3 dark:bg-white/5">
                {sessionStarted ? (
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[11px] text-navy-muted dark:text-slate-400">{t('Signed in')}</Text>
                    <Text className="text-[11px] font-semibold text-navy dark:text-slate-200">{sessionStarted}</Text>
                  </View>
                ) : null}
                {sessionExpires ? (
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[11px] text-navy-muted dark:text-slate-400">{t('Session valid until')}</Text>
                    <Text className="text-[11px] font-semibold text-navy dark:text-slate-200">{sessionExpires}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </AppCard>
        </View>

        <View className="gap-2">
          <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t('App Updates')}
          </Text>
          <AppCard className="gap-3">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
                <DownloadCloud size={18} color={PORTAL_COLORS.primary} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                  {t('Projuktik School')}
                </Text>
                <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                  v{installedVersion}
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
                    {t('Check for Updates')}
                  </Text>
                </>
              )}
            </Pressable>
          </AppCard>
        </View>

        <Pressable
          onPress={() => void signOut()}
          className="mt-1 flex-row items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 py-4 active:opacity-80"
        >
          <LogOut size={17} color="#e11d48" />
          <Text className="text-sm font-semibold text-rose-600 dark:text-rose-400">
            {t('Sign out')}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
