import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { communicationEvents } from '@/lib/communicationEvents';
import { emitCommunicationFireAndForget } from '@/lib/communicationSocket';
import type { CommunicationTypingEvent } from '@/types/communication';

/**
 * Tracks active typing indicators inside a conversation and emits throttled
 * typing notifications over the shared `/communication` Socket.IO connection.
 */
export function useChatRoomTyping(
  conversationId: string,
  selfKey: string,
  disabled: boolean,
) {
  const { t } = useTranslation();
  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(
    () => new Map(),
  );
  const lastSentRef = useRef(0);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const offTyping = communicationEvents.on(
      'chat:typing',
      (evt: CommunicationTypingEvent) => {
        if (!evt || evt.conversationId !== conversationId || evt.actorKey === selfKey) {
          return;
        }
        const existing = timers.get(evt.actorKey);
        if (existing) clearTimeout(existing);

        if (!evt.isTyping) {
          setTypingUsers((prev) => {
            if (!prev.has(evt.actorKey)) return prev;
            const next = new Map(prev);
            next.delete(evt.actorKey);
            return next;
          });
          return;
        }

        setTypingUsers((prev) => {
          const next = new Map(prev);
          next.set(evt.actorKey, evt.displayName);
          return next;
        });

        timers.set(
          evt.actorKey,
          setTimeout(() => {
            setTypingUsers((prev) => {
              if (!prev.has(evt.actorKey)) return prev;
              const next = new Map(prev);
              next.delete(evt.actorKey);
              return next;
            });
          }, 4_500),
        );
      },
    );

    return () => {
      offTyping();
      for (const timer of timers.values()) clearTimeout(timer);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    };
  }, [conversationId, selfKey]);

  const clearTypingForActor = useCallback((actorKey: string) => {
    setTypingUsers((prev) => {
      if (!prev.has(actorKey)) return prev;
      const next = new Map(prev);
      next.delete(actorKey);
      return next;
    });
  }, []);

  const notifyTyping = useCallback(
    (active: boolean) => {
      if (disabled) return;
      emitCommunicationFireAndForget('chat:typing', {
        conversationId,
        isTyping: active,
      });
    },
    [conversationId, disabled],
  );

  const handleTypingTextChange = useCallback(
    (nextText: string) => {
      if (disabled) return;
      const now = Date.now();
      if (nextText.trim() && now - lastSentRef.current > 2_000) {
        lastSentRef.current = now;
        notifyTyping(true);
      }
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      clearTimerRef.current = setTimeout(() => {
        notifyTyping(false);
      }, 2_500);
    },
    [disabled, notifyTyping],
  );

  const typingLabel = useMemo(() => {
    if (typingUsers.size === 0) return null;
    if (typingUsers.size === 1) {
      const [name] = [...typingUsers.values()];
      return `${name} ${t('is typing...')}`;
    }
    return `${typingUsers.size} ${t('people are typing...')}`;
  }, [typingUsers, t]);

  return {
    typingLabel,
    clearTypingForActor,
    notifyTyping,
    handleTypingTextChange,
  };
}
