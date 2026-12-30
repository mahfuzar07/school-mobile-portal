import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import {
  communicationErrorKey,
  groupContactsByCategory,
  policyDenialKey,
  sortConversationsByLatest,
} from '@/lib/communication-helpers';
import { communicationEvents } from '@/lib/communicationEvents';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  getLegacyConversationPeerInfo,
  isCommunicationServerError,
} from '@/lib/messaging-fallback-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  isCommunicationActorOnline,
  useCommunicationPresenceStore,
} from '@/stores/useCommunicationPresenceStore';
import type {
  CommunicationCallHistoryResponse,
  CommunicationChatTarget,
  CommunicationContactView,
  CommunicationConversationView,
  CommunicationMe,
} from '@/types/communication';
import type { ChatTeacher, SchoolConversation } from '@/types/portal';

export type MessagesTab = 'Chats' | 'Groups' | 'Contacts' | 'Calls';

export function useMessagesController() {
  const { t } = useTranslation();
  const { user, selectedStudentId } = useAuthStore();
  const { showToast } = useLayoutStore();
  const queryClient = useQueryClient();
  const presenceByKey = useCommunicationPresenceStore((s) => s.byKey);

  const [tab, setTab] = useState<MessagesTab>('Chats');
  const [search, setSearch] = useState('');
  const [activeChat, setActiveChat] = useState<CommunicationChatTarget | null>(null);
  const [activeLegacyChat, setActiveLegacyChat] = useState<SchoolConversation | null>(null);
  const [openingKey, setOpeningKey] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: ['communication', 'me'],
    queryFn: () => apiRequest<CommunicationMe>(apiEndpoint.communication.me),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const contactsQuery = useQuery({
    queryKey: ['communication', 'contacts'],
    queryFn: () =>
      apiRequest<{ contacts: CommunicationContactView[] }>(apiEndpoint.communication.contacts),
    staleTime: 15_000,
    retry: false,
  });

  const conversationsQuery = useQuery({
    queryKey: ['communication', 'conversations'],
    queryFn: () =>
      apiRequest<{ conversations: CommunicationConversationView[] }>(
        apiEndpoint.communication.conversations,
      ),
    staleTime: 10_000,
    retry: false,
  });

  const callsQuery = useQuery({
    queryKey: ['communication', 'calls'],
    queryFn: () => apiRequest<CommunicationCallHistoryResponse>(apiEndpoint.communication.calls),
    staleTime: 10_000,
    retry: false,
  });

  const useLegacyFallback =
    isCommunicationServerError(conversationsQuery.error) ||
    isCommunicationServerError(contactsQuery.error) ||
    isCommunicationServerError(meQuery.error);

  const legacyConversationsQuery = useQuery({
    queryKey: ['legacy-school-chat-conversations', user?.id],
    queryFn: () => apiRequest<SchoolConversation[]>(apiEndpoint.chat.conversations),
    enabled: useLegacyFallback,
    staleTime: 10_000,
  });

  const legacyTeachersQuery = useQuery({
    queryKey: ['legacy-school-chat-teachers', user?.id],
    queryFn: () => apiRequest<ChatTeacher[]>(apiEndpoint.chat.teachers),
    enabled: useLegacyFallback && user?.type !== 'TEACHER',
    staleTime: 60_000,
  });

  useEffect(() => {
    const offConversations = communicationEvents.on('conversations:changed', () => {
      void queryClient.invalidateQueries({ queryKey: ['communication', 'conversations'] });
    });
    const offCallUpdate = communicationEvents.on('call:update', () => {
      void queryClient.invalidateQueries({ queryKey: ['communication', 'calls'] });
    });
    return () => {
      offConversations();
      offCallUpdate();
    };
  }, [queryClient]);

  const query = search.trim().toLowerCase();

  const sortedConversations = useMemo(() => {
    const list = conversationsQuery.data?.conversations ?? [];
    const filtered = list.filter((item) => {
      if (!query) return true;
      const group = item.group;
      const haystack = group
        ? `${group.title} ${group.schoolClassName} ${group.classSectionName ?? ''} ${item.lastMessagePreview ?? ''}`
        : `${item.other.displayName} ${item.other.subtitle ?? ''} ${item.lastMessagePreview ?? ''}`;
      return haystack.toLowerCase().includes(query);
    });
    return sortConversationsByLatest(filtered);
  }, [conversationsQuery.data?.conversations, query]);

  const groupConversations = useMemo(
    () =>
      sortedConversations.filter(
        (item) => item.kind === 'CLASS_GROUP' || Boolean(item.group),
      ),
    [sortedConversations],
  );

  const canCreateGroups =
    meQuery.data?.actor.role === 'STAFF' ||
    meQuery.data?.actor.role === 'TEACHER';

  const filteredLegacyConversations = useMemo(() => {
    const list = legacyConversationsQuery.data ?? [];
    const filtered = list.filter((conv) => {
      if (!query) return true;
      const peer = getLegacyConversationPeerInfo(conv, user?.type);
      return `${peer.name} ${peer.subtitle} ${conv.lastMessageText ?? ''}`
        .toLowerCase()
        .includes(query);
    });
    return sortConversationsByLatest(filtered);
  }, [legacyConversationsQuery.data, query, user?.type]);

  const filteredLegacyTeachers = useMemo(() => {
    const list = legacyTeachersQuery.data ?? [];
    return list.filter((teacher) => {
      if (!query) return true;
      return `${teacher.firstName} ${teacher.lastName ?? ''} ${teacher.department ?? ''}`
        .toLowerCase()
        .includes(query);
    });
  }, [legacyTeachersQuery.data, query]);

  const filteredContacts = useMemo(() => {
    const list = contactsQuery.data?.contacts ?? [];
    return list.filter((c) => {
      if (!query) return true;
      return `${c.displayName} ${c.subtitle ?? ''}`.toLowerCase().includes(query);
    });
  }, [contactsQuery.data?.contacts, query]);

  const contactSections = useMemo(
    () => groupContactsByCategory(filteredContacts),
    [filteredContacts],
  );

  const filteredCalls = useMemo(() => {
    const list = callsQuery.data?.calls ?? [];
    return list.filter((c) => {
      if (!query) return true;
      return `${c.peer?.displayName ?? ''} ${c.kind} ${c.status}`.toLowerCase().includes(query);
    });
  }, [callsQuery.data?.calls, query]);

  const openContactChat = useCallback(
    async (contact: CommunicationContactView) => {
      if (contact.blocked) {
        showToast({ message: t('Communication is blocked for this user.'), type: 'warning' });
        return;
      }
      if (!contact.capabilities.chat.allowed) {
        showToast({ message: t(policyDenialKey(contact.capabilities.chat)), type: 'warning' });
        return;
      }
      if (openingKey) return;
      setOpeningKey(contact.key);
      try {
        const created = await apiRequest<{
          id: string;
          other: CommunicationChatTarget['other'];
          capabilities: CommunicationChatTarget['capabilities'];
        }>(apiEndpoint.communication.conversations, {
          method: 'POST',
          body: JSON.stringify({ targetKind: contact.role, targetId: contact.id }),
        });
        setActiveChat({
          id: created.id,
          other: created.other,
          capabilities: created.capabilities,
          online: isCommunicationActorOnline(presenceByKey, contact.key, contact.online),
        });
      } catch (error) {
        showToast({ message: t(communicationErrorKey(error)), type: 'error' });
      } finally {
        setOpeningKey(null);
      }
    },
    [openingKey, presenceByKey, showToast, t],
  );

  const openLegacyTeacherChat = useCallback(
    async (teacher: ChatTeacher) => {
      if (openingKey) return;
      setOpeningKey(teacher.id);
      try {
        const conversation = await apiRequest<SchoolConversation>(
          apiEndpoint.chat.conversations,
          {
            method: 'POST',
            body: JSON.stringify({
              teacherId: teacher.id,
              ...(selectedStudentId ? { studentId: selectedStudentId } : {}),
            }),
          },
        );
        setActiveLegacyChat(conversation);
      } catch (err) {
        showToast({
          message: err instanceof Error ? err.message : t('Unable to open conversation.'),
          type: 'error',
        });
      } finally {
        setOpeningKey(null);
      }
    },
    [openingKey, selectedStudentId, showToast, t],
  );

  const handleUnblock = useCallback(
    async (contact: CommunicationContactView) => {
      try {
        await apiRequest(apiEndpoint.communication.block(contact.role, contact.id), {
          method: 'DELETE',
        });
        showToast({ message: t('User unblocked'), type: 'success' });
        await Promise.all([contactsQuery.refetch(), conversationsQuery.refetch()]);
      } catch (error) {
        showToast({ message: t(communicationErrorKey(error)), type: 'error' });
      }
    },
    [contactsQuery, conversationsQuery, showToast, t],
  );

  const openConversation = useCallback(
    (conversation: CommunicationConversationView) => {
      const isGroup =
        conversation.kind === 'CLASS_GROUP' || Boolean(conversation.group);
      if (!isGroup && !conversation.capabilities.chat.allowed) {
        showToast({
          message: t(policyDenialKey(conversation.capabilities.chat)),
          type: 'warning',
        });
        return;
      }
      setActiveChat({
        id: conversation.id,
        kind: conversation.kind,
        other: conversation.other,
        group: conversation.group ?? null,
        capabilities: conversation.capabilities,
        online: isGroup
          ? false
          : isCommunicationActorOnline(
              presenceByKey,
              conversation.other.key,
              conversation.online,
            ),
      });
    },
    [presenceByKey, showToast, t],
  );

  const openGroupChat = useCallback(
    (conversation: CommunicationConversationView) => {
      setTab('Groups');
      openConversation(conversation);
    },
    [openConversation],
  );

  const refetchCurrent = useCallback(async () => {
    if (useLegacyFallback) {
      await Promise.all([
        legacyConversationsQuery.refetch(),
        user?.type !== 'TEACHER' ? legacyTeachersQuery.refetch() : Promise.resolve(),
      ]);
      return;
    }
    if (tab === 'Chats' || tab === 'Groups') {
      await Promise.all([conversationsQuery.refetch(), contactsQuery.refetch()]);
    } else if (tab === 'Contacts') {
      await contactsQuery.refetch();
    } else if (tab === 'Calls') {
      await callsQuery.refetch();
    }
  }, [
    tab,
    useLegacyFallback,
    legacyConversationsQuery,
    legacyTeachersQuery,
    user?.type,
    conversationsQuery,
    contactsQuery,
    callsQuery,
  ]);

  const currentLoading = useLegacyFallback
    ? tab === 'Chats'
      ? legacyConversationsQuery.isLoading
      : tab === 'Contacts'
        ? legacyTeachersQuery.isLoading
        : false
    : tab === 'Chats' || tab === 'Groups'
      ? conversationsQuery.isLoading || meQuery.isLoading
      : tab === 'Contacts'
        ? contactsQuery.isLoading
        : callsQuery.isLoading;

  const currentError = useLegacyFallback
    ? tab === 'Chats'
      ? legacyConversationsQuery.error?.message ?? null
      : tab === 'Contacts'
        ? legacyTeachersQuery.error?.message ?? null
        : null
    : tab === 'Chats' || tab === 'Groups'
      ? conversationsQuery.error?.message ?? meQuery.error?.message ?? null
      : tab === 'Contacts'
        ? contactsQuery.error?.message ?? null
        : isCommunicationServerError(callsQuery.error)
          ? null
          : callsQuery.error?.message ?? null;

  const isFetching =
    contactsQuery.isFetching ||
    conversationsQuery.isFetching ||
    callsQuery.isFetching ||
    legacyConversationsQuery.isFetching ||
    legacyTeachersQuery.isFetching;

  const callsUnavailable = useLegacyFallback || isCommunicationServerError(callsQuery.error);

  return {
    user,
    tab,
    setTab,
    search,
    setSearch,
    me: meQuery.data ?? null,
    presenceByKey,
    useLegacyFallback,
    callsUnavailable,
    openingKey,
    activeChat,
    setActiveChat,
    activeLegacyChat,
    setActiveLegacyChat,
    sortedConversations,
    groupConversations,
    canCreateGroups,
    filteredLegacyConversations,
    filteredLegacyTeachers,
    filteredContacts,
    contactSections,
    filteredCalls,
    currentLoading,
    currentError,
    isFetching,
    openContactChat,
    openLegacyTeacherChat,
    openConversation,
    openGroupChat,
    handleUnblock,
    refetchCurrent,
    queryClient,
  };
}
