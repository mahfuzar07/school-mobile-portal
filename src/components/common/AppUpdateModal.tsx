import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, AppState, Modal, Pressable, View } from 'react-native';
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
  const downloadAndInstallRelease = useAppUpdateStore((s) => s.downloadAndInstallRelease);
  const openReleaseDownload = useAppUpdateStore((s) => s.openReleaseDownload);
  const dismissPrompt = useAppUpdateStore((s) => s.dismissPrompt);
  const apkDownloading = useAppUpdateStore((s) => s.apkDownloading);
  const apkInstalling = useAppUpdateStore((s) => s.apkInstalling);
  const apkDownloadProgress = useAppUpdateStore((s) => s.apkDownloadProgress);
  const apkUpdateError = useAppUpdateStore((s) => s.apkUpdateError);
  const downloadedApkVersion = useAppUpdateStore((s) => s.downloadedApkVersion);
  const apkInstallNotice = useAppUpdateStore((s) => s.apkInstallNotice);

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
  const isBusy = !showOta && (apkDownloading || apkInstalling);
  const isApkDownloaded = Boolean(
    !showOta && releaseUpdate && downloadedApkVersion === releaseUpdate.version,
  );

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

          {!showOta ? (
            <Text className="text-[11px] leading-4 text-navy-muted dark:text-slate-400">
              {t('Android may ask for permission to install this update. Allow it once and confirm the install.')}
            </Text>
          ) : null}

          {!showOta && apkUpdateError ? (
            <View className="gap-1.5 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-3">
              <Text className="text-[11px] leading-4 text-rose-600 dark:text-rose-300">
                {apkUpdateError === 'download'
                  ? t('Could not download the update. Check your connection and try again.')
                  : t('Could not open the installer. You can download the update in your browser.')}
              </Text>
              <Pressable
                onPress={() => void openReleaseDownload()}
                accessibilityRole="button"
                className="self-start py-0.5 active:opacity-70"
              >
                <Text className="text-[11px] font-bold text-primary">
                  {t('Download in browser')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {!isBusy && isApkDownloaded && !apkUpdateError ? (
            apkInstallNotice ? (
              <View className="gap-1.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3">
                <Text className="text-[11px] leading-4 text-amber-800 dark:text-amber-200">
                  {t('Installation did not complete. If you just allowed install permission, tap Install Now. If switching from an older test build, uninstall the old app first and install from your browser.')}
                </Text>
                <Pressable
                  onPress={() => void openReleaseDownload()}
                  accessibilityRole="button"
                  className="self-start py-0.5 active:opacity-70"
                >
                  <Text className="text-[11px] font-bold text-primary">
                    {t('Download in browser')}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3">
                <Text className="text-[11px] font-semibold leading-4 text-emerald-700 dark:text-emerald-300">
                  {t('Update downloaded and ready to install.')}
                </Text>
              </View>
            )
          ) : null}

          {!showOta && releaseUpdate?.notes ? (
            <View className="rounded-2xl bg-canvas p-3 dark:bg-white/5">
              <Text className="text-[11px] leading-4 text-navy-muted dark:text-slate-300">
                {releaseUpdate.notes}
              </Text>
            </View>
          ) : null}

          {isBusy ? (
            <View className="gap-2 pt-1">
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1 flex-row items-center gap-2">
                  {!apkInstalling && apkDownloadProgress === null ? (
                    <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
                  ) : null}
                  <Text className="flex-1 text-xs font-bold text-navy dark:text-slate-100">
                    {apkInstalling ? t('Opening installer…') : t('Downloading update…')}
                  </Text>
                </View>
                <Text className="text-xs font-bold text-primary">
                  {apkInstalling
                    ? '100%'
                    : apkDownloadProgress !== null
                      ? `${apkDownloadProgress}%`
                      : '…'}
                </Text>
              </View>
              <View
                accessibilityRole="progressbar"
                accessibilityValue={{
                  min: 0,
                  max: 100,
                  now: apkInstalling ? 100 : (apkDownloadProgress ?? 0),
                }}
                className="h-2.5 w-full overflow-hidden rounded-full bg-canvas-border dark:bg-white/10"
              >
                <View
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${apkInstalling ? 100 : (apkDownloadProgress ?? 0)}%` }}
                />
              </View>
              {!apkInstalling ? (
                <Text className="text-[11px] leading-4 text-navy-muted dark:text-slate-400">
                  {t('Keep the app open. The Android installer will open automatically when the download finishes.')}
                </Text>
              ) : null}
            </View>
          ) : (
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
                accessibilityRole="button"
                onPress={() => {
                  if (showOta) {
                    void applyOtaUpdate();
                  } else {
                    void downloadAndInstallRelease();
                  }
                }}
                className="flex-1 items-center justify-center rounded-2xl bg-primary py-3 active:opacity-85"
              >
                <Text className="text-xs font-bold text-white">
                  {showOta
                    ? t('Restart & Update')
                    : isApkDownloaded
                      ? t('Install Now')
                      : t('Update & Install')}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
