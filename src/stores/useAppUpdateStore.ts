import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import * as Updates from 'expo-updates';
import { Linking, Platform } from 'react-native';
import { create } from 'zustand';
import {
  ANDROID_APK_MIME_TYPE,
  ANDROID_GRANT_READ_URI_PERMISSION,
  ANDROID_VIEW_INTENT_ACTION,
  GITHUB_LATEST_RELEASE_API,
  UPDATE_APK_FILE_NAME,
  UPDATE_CHECK_COOLDOWN_MS,
  extractGitHubReleaseUpdate,
  isApkFileSizeValid,
  toDownloadPercent,
  type ReleaseUpdateInfo,
} from '../lib/app-update-helpers';

export type UpdateCheckResult =
  | 'ota-ready'
  | 'release-available'
  | 'up-to-date'
  | 'error';

export type ApkUpdateError = 'download' | 'install' | null;

export function getInstalledAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.2.0';
}

interface AppUpdateState {
  checking: boolean;
  otaDownloading: boolean;
  otaReady: boolean;
  releaseUpdate: ReleaseUpdateInfo | null;
  dismissedKey: string | null;
  lastCheckedAt: number | null;
  apkDownloading: boolean;
  apkInstalling: boolean;
  apkDownloadProgress: number | null;
  apkUpdateError: ApkUpdateError;
  checkForUpdates: (opts?: { manual?: boolean }) => Promise<UpdateCheckResult>;
  applyOtaUpdate: () => Promise<void>;
  downloadAndInstallRelease: () => Promise<void>;
  openReleaseDownload: () => Promise<void>;
  dismissPrompt: () => void;
}

export const useAppUpdateStore = create<AppUpdateState>((set, get) => ({
  checking: false,
  otaDownloading: false,
  otaReady: false,
  releaseUpdate: null,
  dismissedKey: null,
  lastCheckedAt: null,
  apkDownloading: false,
  apkInstalling: false,
  apkDownloadProgress: null,
  apkUpdateError: null,

  checkForUpdates: async (opts) => {
    const manual = Boolean(opts?.manual);
    const state = get();
    if (state.checking) return 'up-to-date';
    if (
      !manual &&
      state.lastCheckedAt !== null &&
      Date.now() - state.lastCheckedAt < UPDATE_CHECK_COOLDOWN_MS
    ) {
      if (state.otaReady) return 'ota-ready';
      if (state.releaseUpdate) return 'release-available';
      return 'up-to-date';
    }

    set({ checking: true, apkUpdateError: null });
    let hadError = false;

    // 1. Check EAS OTA updates for instant JS fixes on the same runtime version.
    if (Platform.OS !== 'web' && Updates.isEnabled) {
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) {
          set({ otaDownloading: true });
          await Updates.fetchUpdateAsync();
          set({
            otaReady: true,
            otaDownloading: false,
            dismissedKey: null,
            lastCheckedAt: Date.now(),
            checking: false,
          });
          return 'ota-ready';
        }
      } catch {
        hadError = true;
        set({ otaDownloading: false });
      }
    }

    // 2. Check GitHub Releases for a newer signed Android APK version.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(GITHUB_LATEST_RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const payload = await res.json();
      const update = extractGitHubReleaseUpdate(payload, getInstalledAppVersion());
      const prevVersion = get().releaseUpdate?.version;
      set({
        releaseUpdate: update,
        dismissedKey:
          update && (manual || prevVersion !== update.version)
            ? null
            : get().dismissedKey,
        lastCheckedAt: Date.now(),
        checking: false,
      });
      return update ? 'release-available' : 'up-to-date';
    } catch {
      set({ checking: false, otaDownloading: false });
      return manual && hadError ? 'error' : manual ? 'error' : 'up-to-date';
    } finally {
      clearTimeout(timer);
    }
  },

  applyOtaUpdate: async () => {
    try {
      await Updates.reloadAsync();
    } catch {
      // Ignore if reload is unavailable in dev mode.
    }
  },

  downloadAndInstallRelease: async () => {
    const state = get();
    const update = state.releaseUpdate;
    if (!update?.downloadUrl || state.apkDownloading) return;
    if (Platform.OS !== 'android') {
      await state.openReleaseDownload();
      return;
    }

    set({
      apkDownloading: true,
      apkInstalling: false,
      apkDownloadProgress: null,
      apkUpdateError: null,
    });

    let stage: 'download' | 'install' = 'download';
    try {
      const destination = new File(Paths.cache, UPDATE_APK_FILE_NAME);
      const file = await File.downloadFileAsync(update.downloadUrl, destination, {
        idempotent: true,
        onProgress: ({ bytesWritten, totalBytes }) => {
          const percent = toDownloadPercent(bytesWritten, totalBytes);
          if (percent !== null && percent !== get().apkDownloadProgress) {
            set({ apkDownloadProgress: percent });
          }
        },
      });
      if (!file.exists || !isApkFileSizeValid(file.size)) {
        throw new Error('Update package is incomplete');
      }

      stage = 'install';
      set({ apkInstalling: true, apkDownloadProgress: 100 });
      // Loaded dynamically so older binaries without expo-intent-launcher keep
      // working instead of crashing at import time.
      const intentLauncher = require('expo-intent-launcher') as typeof import('expo-intent-launcher');
      await intentLauncher.startActivityAsync(ANDROID_VIEW_INTENT_ACTION, {
        data: file.contentUri,
        type: ANDROID_APK_MIME_TYPE,
        flags: ANDROID_GRANT_READ_URI_PERMISSION,
      });
      set({ apkDownloading: false, apkInstalling: false, apkDownloadProgress: null });
    } catch {
      set({
        apkDownloading: false,
        apkInstalling: false,
        apkDownloadProgress: null,
        apkUpdateError: stage,
      });
    }
  },

  openReleaseDownload: async () => {
    const update = get().releaseUpdate;
    if (!update?.downloadUrl) return;
    set({ apkUpdateError: null });
    try {
      await Linking.openURL(update.downloadUrl);
    } catch {
      // Fallback to release page if direct download fails to launch.
      await Linking.openURL(update.releaseUrl).catch(() => undefined);
    }
  },

  dismissPrompt: () => {
    const { otaReady, releaseUpdate, apkDownloading } = get();
    if (apkDownloading) return;
    set({ apkUpdateError: null });
    if (otaReady) {
      set({ dismissedKey: 'ota' });
    } else if (releaseUpdate) {
      set({ dismissedKey: releaseUpdate.version });
    }
  },
}));
