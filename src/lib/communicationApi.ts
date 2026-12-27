import { File } from 'expo-file-system';
import {
  apiRequest,
  ensureFreshAccessToken,
} from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { normalizeAttachmentSelection } from '@/lib/communication-helpers';
import { downloadAndShareDocument } from '@/lib/documentDownload';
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

export async function uploadCommunicationAttachment(
  conversationId: string,
  asset: CommunicationUploadAsset,
  caption?: string,
): Promise<CommunicationMessageView> {
  await ensureFreshAccessToken();
  const normalized = normalizeAttachmentSelection({
    fileName: asset.name,
    mimeType: asset.mimeType,
    sizeBytes: asset.size,
  });
  const finalName = normalized.ok ? normalized.fileName : asset.name;
  const finalMime = normalized.ok
    ? normalized.mimeType
    : asset.mimeType?.trim() || 'application/octet-stream';

  const form = new FormData();
  form.append('file', {
    uri: asset.uri,
    name: finalName,
    type: finalMime,
  } as unknown as Blob);
  if (caption?.trim()) {
    form.append('caption', caption.trim());
  }
  const response = await apiRequest<{ message: CommunicationMessageView }>(
    apiEndpoint.communication.attachments(conversationId),
    { method: 'POST', body: form },
  );
  if (!response?.message) {
    throw new Error('Attachment upload failed.');
  }
  return response.message;
}

/**
 * Downloads a private attachment with the bearer token and hands it to the
 * system share/open sheet. The server authorizes every download request.
 */
export async function downloadCommunicationAttachment(
  attachment: CommunicationAttachmentView,
): Promise<File> {
  return downloadAndShareDocument({
    url: attachment.downloadUrl,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    authenticated: true,
    cacheFolder: 'communication-downloads',
  });
}
