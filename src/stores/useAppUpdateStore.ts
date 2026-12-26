import Constants from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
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
  getUpdateApkFileName,
  isApkFileSizeValid,
  toDownloadPercent,
  type ReleaseUpdateInfo,
} from '../lib/app-update-helpers';

const VERSIONED_APK_FILE_PATTERN = /^projuktik-school-v.+\.apk$/;

function getCachedApkFile(update: ReleaseUpdateInfo): File | null {
  if (Platform.OS !== 'android') return null;
  try {
    const cached = new File(Paths.cache, getUpdateApkFileName(update.version));
    return cached.exists && isApkFileSizeValid(cached.size, update.assetSize)
      ? cached
      : null;
  } catch {
    return null;
  }
}

function cleanupStaleUpdateApks(keepFileName?: string | null) {
  if (Platform.OS !== 'android') return;
  try {
    const entries = new Directory(Paths.cache).list();
    for (const entry of entries) {
      if (!(entry instanceof File)) continue;
      const isUpdateApk =
        entry.name === UPDATE_APK_FILE_NAME ||
        VERSIONED_APK_FILE_PATTERN.test(entry.name);
      if (isUpdateApk && entry.name !== keepFileName) {
        try {
          entry.delete();
        } catch {
          // Best-effort cache cleanup.
        }
      }
    }
  } catch {
    // Ignore cache directory enumeration issues.
  }
}

export type UpdateCheckResult =
  | 'ota-ready'
  | 'release-available'
  | 'up-to-date'
  | 'error';

export type ApkUpdateError = 'download' | 'install' | null;

export function getInstalledAppVersion(): string {
  return Constants.expoConfig?.version ?? '1.0.0';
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
  downloadedApkVersion: string | null;
  apkInstallNotice: boolean;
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
  downloadedApkVersion: null,
  apkInstallNotice: false,

  checkForUpdates: async (opts) => {
    const manual = Boolean(opts?.manual);
    const state = get();
    if (state.checking || state.apkDownloading || state.apkInstalling) {
      if (state.otaReady) return 'ota-ready';
      if (state.releaseUpdate) return 'release-available';
      return 'up-to-date';
    }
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
      const keepFileName = update ? getUpdateApkFileName(update.version) : null;
      const cached = update ? getCachedApkFile(update) : null;
      cleanupStaleUpdateApks(keepFileName);
      set({
        releaseUpdate: update,
        downloadedApkVersion: cached ? update?.version ?? null : null,
        apkInstallNotice:
          update && prevVersion === update.version ? get().apkInstallNotice : false,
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
    if (!update?.downloadUrl || state.apkDownloading || state.apkInstalling) return;
    if (Platform.OS !== 'android') {
      await state.openReleaseDownload();
      return;
    }

    const destination = new File(Paths.cache, getUpdateApkFileName(update.version));
    let stage: 'download' | 'install' = 'download';
    try {
      const alreadyDownloaded =
        destination.exists && isApkFileSizeValid(destination.size, update.assetSize);
      let file: File = destination;

      if (!alreadyDownloaded) {
        set({
          apkDownloading: true,
          apkInstalling: false,
          apkDownloadProgress: 0,
          apkUpdateError: null,
          apkInstallNotice: false,
          downloadedApkVersion: null,
        });
        file = await File.downloadFileAsync(update.downloadUrl, destination, {
          idempotent: true,
          onProgress: ({ bytesWritten, totalBytes }) => {
            const percent = toDownloadPercent(bytesWritten, totalBytes);
            if (percent !== null && percent !== get().apkDownloadProgress) {
              set({ apkDownloadProgress: percent });
            }
          },
        });
        if (!file.exists || !isApkFileSizeValid(file.size, update.assetSize)) {
          try {
            if (destination.exists) destination.delete();
          } catch {
            // Best-effort cleanup of incomplete download.
          }
          throw new Error('Update package is incomplete');
        }
      }

      stage = 'install';
      set({
        apkDownloading: false,
        apkInstalling: true,
        apkDownloadProgress: 100,
        downloadedApkVersion: update.version,
        apkUpdateError: null,
        apkInstallNotice: false,
      });
      // Loaded dynamically so older binaries without expo-intent-launcher keep
      // working instead of crashing at import time.
      const intentLauncher = require('expo-intent-launcher') as typeof import('expo-intent-launcher');
      await intentLauncher.startActivityAsync(ANDROID_VIEW_INTENT_ACTION, {
        data: file.contentUri,
        type: ANDROID_APK_MIME_TYPE,
        flags: ANDROID_GRANT_READ_URI_PERMISSION,
      });
      set({
        apkDownloading: false,
        apkInstalling: false,
        apkDownloadProgress: null,
        apkInstallNotice: true,
        downloadedApkVersion: update.version,
      });
    } catch {
      if (stage === 'download') {
        try {
          if (destination.exists) destination.delete();
        } catch {
          // Best-effort cleanup of partial download.
        }
        set({
          apkDownloading: false,
          apkInstalling: false,
          apkDownloadProgress: null,
          apkUpdateError: 'download',
          downloadedApkVersion: null,
          apkInstallNotice: false,
        });
      } else {
        set({
          apkDownloading: false,
          apkInstalling: false,
          apkDownloadProgress: null,
          apkUpdateError: 'install',
          apkInstallNotice: false,
        });
      }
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
    const { otaReady, releaseUpdate, apkDownloading, apkInstalling } = get();
    if (apkDownloading || apkInstalling) return;
    set({ apkUpdateError: null, apkInstallNotice: false });
    if (otaReady) {
      set({ dismissedKey: 'ota' });
    } else if (releaseUpdate) {
      set({ dismissedKey: releaseUpdate.version });
    }
  },
}));
