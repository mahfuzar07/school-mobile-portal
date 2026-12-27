import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { API_ORIGIN, FULL_BASE_API_URL } from '@/config/config';
import { ensureFreshAccessToken, refreshSession } from '@/lib/apiClient';
import {
  extractDocumentNameFromUrl,
  resolvePublicAssetUrl,
  safeDownloadFileName,
} from '@/lib/document-helpers';

export interface DownloadDocumentOptions {
  url: string;
  fileName?: string | null;
  mimeType?: string | null;
  /** When true, sends the Bearer access token and retries once on 401. */
  authenticated?: boolean;
  cacheFolder?: string;
}

async function downloadWithOptionalToken(
  resolvedUrl: string,
  target: File,
  token?: string | null,
): Promise<File> {
  return File.downloadFileAsync(resolvedUrl, target, {
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    idempotent: true,
  });
}

/**
 * Downloads a public or authenticated document into app cache storage and
 * opens the native share/open/save sheet.
 */
export async function downloadAndShareDocument(
  options: DownloadDocumentOptions,
): Promise<File> {
  const {
    url,
    fileName,
    mimeType,
    authenticated = false,
    cacheFolder = 'document-downloads',
  } = options;

  const trimmed = (url ?? '').trim();
  if (!trimmed) {
    throw new Error('Document URL is missing.');
  }

  const resolvedName = safeDownloadFileName(
    fileName || extractDocumentNameFromUrl(trimmed, 'attachment'),
  );
  const directory = new Directory(Paths.cache, cacheFolder);
  directory.create({ idempotent: true, intermediates: true });
  const target = new File(directory, resolvedName);

  const isLocalUri = trimmed.startsWith('file://') || trimmed.startsWith('content://');
  let downloadedFile: File;

  if (isLocalUri) {
    downloadedFile = new File(trimmed);
  } else if (authenticated) {
    const resolvedUrl = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `${FULL_BASE_API_URL}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
    let token = await ensureFreshAccessToken();
    if (!token) throw new Error('Authentication required.');
    try {
      downloadedFile = await downloadWithOptionalToken(resolvedUrl, target, token);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/\b401\b/.test(message)) throw error;
      const nextToken = await refreshSession();
      if (!nextToken) throw error;
      token = nextToken;
      downloadedFile = await downloadWithOptionalToken(resolvedUrl, target, token);
    }
  } else {
    const resolvedUrl = resolvePublicAssetUrl(trimmed, API_ORIGIN);
    downloadedFile = await downloadWithOptionalToken(resolvedUrl, target);
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(downloadedFile.uri, {
      ...(mimeType ? { mimeType } : {}),
      dialogTitle: resolvedName,
    });
  } else {
    throw new Error('Sharing is not available on this device.');
  }

  return downloadedFile;
}
