import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { DownloadCloud, RefreshCw } from 'lucide-react-native';
import {
  getInstalledAppVersion,
  useAppUpdateStore,
} from '@/stores/useAppUpdateStore';
import { PORTAL_COLORS } from '@/theme/tokens';

export default function AppUpdateModal() {
  const { t } = useTranslation();
  const otaReady = useAppUpdateStore((s) => s.otaReady);
  const releaseUpdate = useAppUpdateStore((s) => s.releaseUpdate);
  const dismissedKey = useAppUpdateStore((s) => s.dismissedKey);
  const checkForUpdates = useAppUpdateStore((s) => s.checkForUpdates);
  const applyOtaUpdate = useAppUpdateStore((s) => s.applyOtaUpdate);
  const openReleaseDownload = useAppUpdateStore((s) => s.openReleaseDownload);
  const dismissPrompt = useAppUpdateStore((s) => s.dismissPrompt);

  useEffect(() => {
    const timer = setTimeout(() => {
      void checkForUpdates({ manual: false });
    }, 1500);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void checkForUpdates({ manual: false });
      }
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [checkForUpdates]);

  const showOta = otaReady && dismissedKey !== 'ota';
  const showRelease =
    !showOta && Boolean(releaseUpdate) && dismissedKey !== releaseUpdate?.version;
  const visible = showOta || showRelease;

  if (!visible) return null;

  const installedVersion = getInstalledAppVersion();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={dismissPrompt}
    >
      <View className="flex-1 items-center justify-center bg-black/55 px-6">
        <View className="w-full max-w-sm gap-4 rounded-3xl border border-canvas-border bg-white p-5 dark:border-white/10 dark:bg-navy-card">
          <View className="flex-row items-center gap-3">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
              {showOta ? (
                <RefreshCw size={22} color={PORTAL_COLORS.primary} />
              ) : (
                <DownloadCloud size={22} color={PORTAL_COLORS.primary} />
              )}
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-navy dark:text-slate-100">
                {showOta
                  ? t('Update ready to install')
                  : t('New version available')}
              </Text>
              <Text className="mt-0.5 text-xs font-semibold text-primary">
                {showOta
                  ? t('Instant app update')
                  : `v${installedVersion} → v${releaseUpdate?.version}`}
              </Text>
            </View>
          </View>

          <Text className="text-xs leading-5 text-navy-muted dark:text-slate-300">
            {showOta
              ? t('A new Projuktik School update has been downloaded. Restart now to apply the latest fixes and features.')
              : t('A newer Projuktik School APK is ready. Download and install it over your current app — your login and data will be kept.')}
          </Text>

          {!showOta && releaseUpdate?.notes ? (
            <View className="rounded-2xl bg-canvas p-3 dark:bg-white/5">
              <Text className="text-[11px] leading-4 text-navy-muted dark:text-slate-300">
                {releaseUpdate.notes}
              </Text>
            </View>
          ) : null}

          <View className="flex-row gap-2.5 pt-1">
            <Pressable
              onPress={dismissPrompt}
              accessibilityRole="button"
              className="flex-1 items-center justify-center rounded-2xl border border-canvas-border bg-canvas py-3 active:opacity-80 dark:border-white/10 dark:bg-navy-dark"
            >
              <Text className="text-xs font-bold text-navy-muted dark:text-slate-300">
                {t('Later')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (showOta) {
                  void applyOtaUpdate();
                } else {
                  void openReleaseDownload();
                }
              }}
              accessibilityRole="button"
              className="flex-1 items-center justify-center rounded-2xl bg-primary py-3 active:opacity-85"
            >
              <Text className="text-xs font-bold text-white">
                {showOta ? t('Restart & Update') : t('Download APK')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
