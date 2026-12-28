import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { ensureFreshAccessToken } from '@/lib/apiClient';
import { setCallCurrentUserProvider } from '@/lib/communicationCallManager';
import { communicationEvents } from '@/lib/communicationEvents';
import {
  ensureCommunicationRealtimeConnected,
  startCommunicationRealtime,
  stopCommunicationRealtime,
} from '@/lib/communicationRealtime';
import {
  configureNotificationPresentation,
  ensureNotificationChannels,
  presentLocalNotification,
  registerPushToken,
  resolveNotificationTargetRoute,
} from '@/lib/pushRegistration';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import type { CommunicationMessageView } from '@/types/communication';

interface RealtimeNotificationPayload {
  id?: string;
  title?: string;
  message?: string;
  actionUrl?: string | null;
  type?: string;
  metadata?: Record<string, unknown> | null;
}

function selfActorKey(): string | null {
  const user = useAuthStore.getState().user;
  if (!user) return null;
  if (user.type === 'STUDENT' && user.studentProfile?.id) {
    return `STUDENT:${user.studentProfile.id}`;
  }
  if (user.type === 'PARENT' && user.parentProfile?.id) {
    return `PARENT:${user.parentProfile.id}`;
  }
  if (user.type === 'TEACHER' && user.teacherProfile?.id) {
    return `TEACHER:${user.teacherProfile.id}`;
  }
  return null;
}

/**
 * Mounted only inside the authenticated shell: owns the communication socket
 * lifecycle, instant Socket.IO notification invalidation, native local push
 * presentation, notification-tap navigation, and foreground reconnects.
 */
export default function CommunicationRuntime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let stopped = false;
    setCallCurrentUserProvider(() => useAuthStore.getState().user);
    configureNotificationPresentation();
    void ensureNotificationChannels();
    try {
      startCommunicationRealtime();
    } catch {
      // Realtime initialization must never crash app startup.
    }

    const offNotification = communicationEvents.on<RealtimeNotificationPayload>(
      'notification:new',
      (payload) => {
        if (stopped) return;
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
        void queryClient.invalidateQueries({
          queryKey: ['notifications-unread-count'],
        });

        const kind =
          payload?.metadata && typeof payload.metadata.kind === 'string'
            ? payload.metadata.kind
            : '';

        if (kind === 'EXAM_CREATED' || kind === 'EXAM_SCHEDULE_ADDED') {
          void queryClient.invalidateQueries({ queryKey: ['portal-examinations'] });
          void queryClient.invalidateQueries({ queryKey: ['teacher-examinations'] });
          void queryClient.invalidateQueries({ queryKey: ['teacher-exam-schedules'] });
        } else if (kind === 'RESULT_PUBLISHED') {
          void queryClient.invalidateQueries({ queryKey: ['portal-results'] });
          void queryClient.invalidateQueries({ queryKey: ['portal-examinations'] });
        } else if (kind === 'HOMEWORK_CREATED' || kind === 'HOMEWORK_GRADED') {
          void queryClient.invalidateQueries({ queryKey: ['portal-homework'] });
          void queryClient.invalidateQueries({ queryKey: ['teacher-homework-list'] });
        } else if (kind === 'QUIZ_PUBLISHED') {
          void queryClient.invalidateQueries({ queryKey: ['portal-quizzes'] });
          void queryClient.invalidateQueries({ queryKey: ['teacher-quizzes'] });
        } else if (kind === 'NOTICE_PUBLISHED') {
          void queryClient.invalidateQueries({ queryKey: ['portal-published-notices'] });
          void queryClient.invalidateQueries({ queryKey: ['portal-overview'] });
        } else if (kind === 'LEAVE_CREATED' || kind === 'LEAVE_REVIEWED') {
          void queryClient.invalidateQueries({ queryKey: ['portal-leaves'] });
          void queryClient.invalidateQueries({ queryKey: ['teacher-student-leaves'] });
          void queryClient.invalidateQueries({ queryKey: ['teacher-my-leaves'] });
        } else if (kind === 'STUDENT_ATTENDANCE_ABSENT') {
          void queryClient.invalidateQueries({ queryKey: ['portal-attendance'] });
          void queryClient.invalidateQueries({ queryKey: ['portal-overview'] });
        }

        if (payload?.title && payload?.message) {
          useLayoutStore.getState().showToast({
            message: `${payload.title}: ${payload.message}`,
            type: 'info',
          });
          void presentLocalNotification({
            id: payload.id ?? null,
            title: payload.title,
            body: payload.message,
            data: {
              ...(payload.id ? { notificationId: payload.id } : {}),
              ...(payload.actionUrl ? { actionUrl: payload.actionUrl } : {}),
              ...(payload.metadata ?? {}),
            },
          });
        }
      },
    );

    const offNotificationRead = communicationEvents.on('notification:read', () => {
      if (stopped) return;
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({
        queryKey: ['notifications-unread-count'],
      });
    });

    const offTransportLocation = communicationEvents.on(
      'transport:location',
      () => {
        if (stopped) return;
        void queryClient.invalidateQueries({
          queryKey: ['portal-transport-live'],
        });
      },
    );

    const offChatMessage = communicationEvents.on<CommunicationMessageView>(
      'chat:message',
      (message) => {
        if (stopped || !message?.id) return;
        const myKey = selfActorKey();
        if (myKey && message.senderKey === myKey) return;
        const nav = useMobileNavigationStore.getState();
        if (nav.activeTab === 'message' && nav.isChatRoomOpen) return;
        const preview = message.body?.trim().slice(0, 120) || 'Sent a document';
        void presentLocalNotification({
          id: `chat:${message.id}`,
          title: 'New message',
          body: preview,
          data: {
            kind: 'CHAT_MESSAGE',
            route: 'message',
            conversationId: message.conversationId,
          },
        });
      },
    );

    const navigateFromNotification = (data: unknown) => {
      const userType = useAuthStore.getState().user?.type;
      const target = resolveNotificationTargetRoute(data, userType);
      if (target) {
        useMobileNavigationStore.getState().openScreen(target);
      } else {
        useMobileNavigationStore.getState().openScreen('notifications');
      }
    };

    let responseSub: { remove: () => void } | null = null;
    try {
      responseSub = Notifications.addNotificationResponseReceivedListener(
        (response) => {
          navigateFromNotification(response.notification.request.content.data);
        },
      );
    } catch {
      responseSub = null;
    }

    try {
      void Notifications.getLastNotificationResponseAsync()
        .then((response) => {
          if (stopped || !response) return;
          navigateFromNotification(response.notification.request.content.data);
        })
        .catch(() => undefined);
    } catch {
      // Ignore unavailable notification response API on older runtimes.
    }

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || stopped) return;
      void ensureFreshAccessToken();
      ensureCommunicationRealtimeConnected();
      void registerPushToken();
    });

    return () => {
      stopped = true;
      offNotification();
      offNotificationRead();
      offTransportLocation();
      offChatMessage();
      responseSub?.remove();
      appStateSub.remove();
      stopCommunicationRealtime();
    };
  }, [queryClient]);

  return null;
}
