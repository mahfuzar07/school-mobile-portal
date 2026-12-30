import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '@/lib/apiClient';
import {
  downloadCommunicationAttachment,
  uploadCommunicationAttachment,
} from '@/lib/communicationApi';
import { communicationEvents } from '@/lib/communicationEvents';
import {
  applyCommunicationSeenReceipt,
  communicationErrorKey,
  markOptimisticMessageFailed,
  mergeCommunicationMessages,
  normalizeAttachmentSelection,
  policyDenialKey,
  removeOptimisticMessage,
} from '@/lib/communication-helpers';
import {
  emitCommunicationAck,
  isCommunicationSocketConnected,
  type CommunicationSocketAck,
} from '@/lib/communicationSocket';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import type {
  CommunicationAttachmentView,
  CommunicationCapabilities,
  CommunicationMe,
  CommunicationMessageView,
  CommunicationMessagesResponse,
  CommunicationSeenReceipt,
} from '@/types/communication';

interface UseChatRoomMessagesParams {
  conversationId: string;
  me: CommunicationMe;
  isGroup: boolean;
  isReadOnlyGroup: boolean;
  canPin: boolean;
  effectiveCapabilities: CommunicationCapabilities;
  clearTypingForActor: (actorKey: string) => void;
  notifyTyping: (active: boolean) => void;
}

export function useChatRoomMessages({
  conversationId,
  me,
  isGroup,
  isReadOnlyGroup,
  canPin,
  effectiveCapabilities,
  clearTypingForActor,
  notifyTyping,
}: UseChatRoomMessagesParams) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);
  const queryClient = useQueryClient();
  const selfKey = me.actor.key;

  const [messages, setMessages] = useState<CommunicationMessageView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(
    isCommunicationSocketConnected(),
  );

  const markSeen = useCallback(
    (messageId?: string) => {
      if (isCommunicationSocketConnected()) {
        void emitCommunicationAck('chat:seen', {
          conversationId,
          ...(messageId ? { messageId } : {}),
        }).catch(() => undefined);
        return;
      }
      void apiRequest<CommunicationSeenReceipt>(
        apiEndpoint.communication.read(conversationId),
        {
          method: 'POST',
          body: JSON.stringify(messageId ? { messageId } : {}),
        },
      )
        .then((receipt) =>
          setMessages((prev) =>
            applyCommunicationSeenReceipt(prev, selfKey, receipt),
          ),
        )
        .catch(() => undefined);
    },
    [conversationId, selfKey],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setMessages([]);
    setHasMore(false);
    void (async () => {
      try {
        const res = await apiRequest<CommunicationMessagesResponse>(
          apiEndpoint.communication.messages(conversationId),
        );
        if (!active) return;
        setMessages(res.messages);
        setHasMore(res.hasMore);
        const lastIncoming = [...res.messages]
          .reverse()
          .find((message) => message.senderKey !== selfKey);
        if (lastIncoming) markSeen(lastIncoming.id);
      } catch (error) {
        if (active) setLoadError(communicationErrorKey(error));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [conversationId, markSeen, reloadToken, selfKey]);

  useEffect(() => {
    const handleConnect = () => {
      setSocketConnected(true);
      void emitCommunicationAck('chat:join', { conversationId })
        .then((ack) => {
          if (ack.ok) return;
          showToast({
            message: t(
              communicationErrorKey({
                code: ack.errorCode,
                errorParams: ack.errorParams,
                message: ack.message,
              }),
            ),
            type: 'error',
          });
        })
        .catch(() => undefined);
    };
    const offConnected = communicationEvents.on('socket:connected', handleConnect);
    const offDisconnected = communicationEvents.on('socket:disconnected', () =>
      setSocketConnected(false),
    );
    const offMessage = communicationEvents.on(
      'chat:message',
      (message: CommunicationMessageView) => {
        if (!message || message.conversationId !== conversationId) return;
        setMessages((prev) => mergeCommunicationMessages(prev, [message]));
        if (message.senderKey !== selfKey) {
          clearTypingForActor(message.senderKey);
          markSeen(message.id);
        }
      },
    );
    const offUpdated = communicationEvents.on(
      'chat:message:updated',
      (message: CommunicationMessageView) => {
        if (!message || message.conversationId !== conversationId) return;
        setMessages((prev) => mergeCommunicationMessages(prev, [message]));
      },
    );
    const offSeen = communicationEvents.on(
      'chat:seen',
      (receipt: CommunicationSeenReceipt) => {
        if (!receipt || receipt.conversationId !== conversationId) return;
        setMessages((prev) =>
          applyCommunicationSeenReceipt(prev, selfKey, receipt),
        );
      },
    );
    if (isCommunicationSocketConnected()) handleConnect();
    else setSocketConnected(false);
    return () => {
      offConnected();
      offDisconnected();
      offMessage();
      offUpdated();
      offSeen();
    };
  }, [clearTypingForActor, conversationId, markSeen, selfKey, showToast, t]);

  async function handleLoadMore() {
    if (!hasMore || loadingMore || !messages.length) return;
    setLoadingMore(true);
    try {
      const res = await apiRequest<CommunicationMessagesResponse>(
        `${apiEndpoint.communication.messages(conversationId)}?before=${encodeURIComponent(messages[0].createdAt)}&limit=50`,
      );
      setMessages((prev) => mergeCommunicationMessages(res.messages, prev));
      setHasMore(res.hasMore);
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSend() {
    const body = text.trim();
    if (!body || sending) return;
    if (isReadOnlyGroup) {
      showToast({
        message: t('Only staff and teachers can post in this announcement group.'),
        type: 'warning',
      });
      return;
    }
    if (!isGroup && !effectiveCapabilities.chat.allowed) {
      showToast({
        message: t(policyDenialKey(effectiveCapabilities.chat)),
        type: 'warning',
      });
      return;
    }
    notifyTyping(false);
    setSending(true);
    setText('');
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: CommunicationMessageView = {
      id: tempId,
      conversationId,
      senderKey: selfKey,
      senderRole: me.actor.role,
      senderId: me.actor.id,
      senderDisplayName: me.actor.displayName,
      type: 'TEXT',
      body,
      clientTempId: tempId,
      createdAt: new Date().toISOString(),
      seen: false,
      attachment: null,
      pending: true,
    };
    setMessages((prev) => mergeCommunicationMessages(prev, [optimistic]));
    try {
      let saved: CommunicationMessageView | null = null;
      if (isCommunicationSocketConnected()) {
        const ack = (await emitCommunicationAck(
          'chat:send',
          { conversationId, body, clientTempId: tempId },
          10_000,
        )) as CommunicationSocketAck & { message?: CommunicationMessageView };
        if (!ack.ok || !ack.message) {
          throw Object.assign(new Error(ack.message || 'Unable to send message.'), {
            code: ack.errorCode,
            errorParams: ack.errorParams,
          });
        }
        saved = ack.message;
      } else {
        const res = await apiRequest<{ message: CommunicationMessageView }>(
          apiEndpoint.communication.messages(conversationId),
          {
            method: 'POST',
            body: JSON.stringify({ body, clientTempId: tempId }),
          },
        );
        saved = res.message;
      }
      if (saved) {
        setMessages((prev) => mergeCommunicationMessages(prev, [saved]));
        void queryClient.invalidateQueries({
          queryKey: ['communication', 'conversations'],
        });
        communicationEvents.emit('conversations:changed');
      }
    } catch (error) {
      setMessages((prev) => markOptimisticMessageFailed(prev, tempId));
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setSending(false);
    }
  }

  function handleRetryFailed(message: CommunicationMessageView) {
    if (message.pending) return;
    setMessages((prev) => removeOptimisticMessage(prev, message.id));
    if (message.type === 'TEXT' && message.body) setText(message.body);
  }

  async function handlePickDocument() {
    if (uploading) return;
    if (!effectiveCapabilities.document.allowed) {
      showToast({
        message: t(policyDenialKey(effectiveCapabilities.document)),
        type: 'warning',
      });
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const validation = normalizeAttachmentSelection({
        fileName: asset.name,
        mimeType: asset.mimeType,
        sizeBytes: asset.size,
      });
      if (!validation.ok) {
        const key =
          validation.reason === 'size'
            ? 'File is too large (maximum 10 MB).'
            : validation.reason === 'empty'
              ? 'File is empty.'
              : 'Only PDF, DOC, DOCX, XLSX, JPG, and PNG documents up to 10 MB are allowed.';
        showToast({ message: t(key), type: 'warning' });
        return;
      }
      setUploading(true);
      const caption = text.trim();
      const uploaded = await uploadCommunicationAttachment(
        conversationId,
        {
          uri: asset.uri,
          name: validation.fileName,
          mimeType: validation.mimeType,
          size: asset.size,
        },
        caption || undefined,
      );
      if (caption) setText('');
      setMessages((prev) => mergeCommunicationMessages(prev, [uploaded]));
      void queryClient.invalidateQueries({
        queryKey: ['communication', 'conversations'],
      });
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(attachment: CommunicationAttachmentView) {
    if (downloadingId) return;
    setDownloadingId(attachment.id);
    try {
      await downloadCommunicationAttachment(attachment);
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleTogglePin(message: CommunicationMessageView) {
    if (!canPin) return;
    try {
      const res = await apiRequest<{ message: CommunicationMessageView }>(
        apiEndpoint.communication.pinMessage(conversationId, message.id),
        {
          method: 'PATCH',
          body: JSON.stringify({ isPinned: !message.isPinned }),
        },
      );
      setMessages((prev) => mergeCommunicationMessages(prev, [res.message]));
      showToast({ message: t('Pinned message updated.'), type: 'success' });
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    }
  }

  const latestPinned = useMemo(() => {
    const pinned = messages.filter((m) => m.isPinned);
    return pinned.length > 0 ? pinned[pinned.length - 1] : null;
  }, [messages]);

  return {
    messages,
    loading,
    loadError,
    retryLoad: () => setReloadToken((value) => value + 1),
    hasMore,
    loadingMore,
    text,
    setText,
    sending,
    uploading,
    downloadingId,
    socketConnected,
    latestPinned,
    handleLoadMore,
    handleSend,
    handleRetryFailed,
    handlePickDocument,
    handleDownload,
    handleTogglePin,
  };
}
