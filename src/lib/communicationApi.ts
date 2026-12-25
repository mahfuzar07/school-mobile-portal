import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { FULL_BASE_API_URL } from '@/config/config';
import {
  apiRequest,
  ensureFreshAccessToken,
  refreshSession,
} from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import type {
  CommunicationAttachmentView,
  CommunicationMessageView,
} from '@/types/communication';

export interface CommunicationUploadAsset {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
}

function safeDownloadName(fileName: string): string {
  const cleaned = fileName
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'attachment';
  if (cleaned.length <= 140) return cleaned;
  const dot = cleaned.lastIndexOf('.');
  const extension = dot > 0 ? cleaned.slice(dot) : '';
  return `${cleaned.slice(0, 140 - extension.length)}${extension}`;
}

export async function uploadCommunicationAttachment(
  conversationId: string,
  asset: CommunicationUploadAsset,
): Promise<CommunicationMessageView> {
  const form = new FormData();
  form.append('file', {
    uri: asset.uri,
    name: asset.name,
    type: asset.mimeType?.trim() || 'application/octet-stream',
  } as unknown as Blob);
  const response = await apiRequest<{ message: CommunicationMessageView }>(
    apiEndpoint.communication.attachments(conversationId),
    { method: 'POST', body: form },
  );
  if (!response?.message) {
    throw new Error('Attachment upload failed.');
  }
  return response.message;
}

async function downloadWithToken(
  url: string,
  target: File,
  token: string,
): Promise<File> {
  return File.downloadFileAsync(url, target, {
    headers: { Authorization: `Bearer ${token}` },
    idempotent: true,
  });
}

/**
 * Downloads a private attachment with the bearer token and hands it to the
 * system share/open sheet. The file is cached per attachment in app storage;
 * the server still authorizes every download request.
 */
export async function downloadCommunicationAttachment(
  attachment: CommunicationAttachmentView,
): Promise<File> {
  const directory = new Directory(Paths.cache, 'communication-downloads');
  directory.create({ idempotent: true, intermediates: true });
  const target = new File(directory, safeDownloadName(attachment.fileName));
  const url = `${FULL_BASE_API_URL}${attachment.downloadUrl}`;
  let token = await ensureFreshAccessToken();
  if (!token) throw new Error('Authentication required.');
  let file: File;
  try {
    file = await downloadWithToken(url, target, token);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/\b401\b/.test(message)) throw error;
    const nextToken = await refreshSession();
    if (!nextToken) throw error;
    token = nextToken;
    file = await downloadWithToken(url, target, token);
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: attachment.mimeType,
      dialogTitle: attachment.fileName,
    });
  } else {
    throw new Error('Sharing is not available on this device.');
  }
  return file;
}
