import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/input';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Tabs } from '@/components/ui/tabs';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  communicationErrorKey,
  policyDenialKey,
} from '@/lib/communication-helpers';
import { communicationEvents } from '@/lib/communicationEvents';
import {
  communicationActorLastSeen,
  isCommunicationActorOnline,
  useCommunicationPresenceStore,
} from '@/stores/useCommunicationPresenceStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationCallHistoryResponse,
  CommunicationChatTarget,
  CommunicationContactView,
  CommunicationConversationView,
  CommunicationMe,
} from '@/types/communication';
import type { PublicSchoolNotice } from '@/types/portal';
import ChatRoomScreen from './ChatRoomScreen';
import {
  CallRow,
  ContactRow,
  ConversationRow,
  NoticeRow,
} from './MessageListItems';

const TABS = ['Chats', 'Contacts', 'Calls', 'Notices'] as const;
type MessagesTab = (typeof TABS)[number];

export default function MessagesScreen() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const { openModal, showToast } = useLayoutStore();
  const queryClient = useQueryClient();
  const presenceByKey = useCommunicationPresenceStore((s) => s.byKey);

  const [tab, setTab] = useState<MessagesTab>('Chats');
  const [search, setSearch] = useState('');
  const [activeChat, setActiveChat] = useState<CommunicationChatTarget | null>(
    null,
  );
  const [openingKey, setOpeningKey] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: ['communication', 'me'],
    queryFn: () => apiRequest<CommunicationMe>(apiEndpoint.communication.me),
    staleTime: 5 * 60_000,
  });

  const contactsQuery = useQuery({
    queryKey: ['communication', 'contacts'],
    queryFn: () =>
      apiRequest<{ contacts: CommunicationContactView[] }>(
        apiEndpoint.communication.contacts,
      ),
    staleTime: 15_000,
  });

  const conversationsQuery = useQuery({
    queryKey: ['communication', 'conversations'],
    queryFn: () =>
      apiRequest<{ conversations: CommunicationConversationView[] }>(
        apiEndpoint.communication.conversations,
      ),
    staleTime: 10_000,
  });

  const callsQuery = useQuery({
    queryKey: ['communication', 'calls'],
    queryFn: () =>
      apiRequest<CommunicationCallHistoryResponse>(
        apiEndpoint.communication.calls,
      ),
    staleTime: 10_000,
  });

  const noticesQuery = useAppData<PublicSchoolNotice, 'array'>({
    key: 'portal-published-notices',
    api: apiEndpoint.portal.notices,
    responseType: 'array',
  });

  useEffect(() => {
    const offConversations = communicationEvents.on(
      'conversations:changed',
      () => {
        void queryClient.invalidateQueries({
          queryKey: ['communication', 'conversations'],
        });
      },
    );
    const offCallUpdate = communicationEvents.on('call:update', () => {
      void queryClient.invalidateQueries({
        queryKey: ['communication', 'calls'],
      });
    });
    return () => {
      offConversations();
      offCallUpdate();
    };
  }, [queryClient]);

  const contacts = contactsQuery.data?.contacts ?? [];
  const conversations = conversationsQuery.data?.conversations ?? [];
  const calls = callsQuery.data?.calls ?? [];
  const notices = noticesQuery.data ?? [];
  const me = meQuery.data ?? null;
  const query = search.trim().toLowerCase();

  const sortedConversations = useMemo(
    () =>
      [...conversations]
        .filter((item) => {
          if (!query) return true;
          return `${item.other.displayName} ${item.other.subtitle ?? ''} ${
            item.lastMessagePreview ?? ''
          }`
            .toLowerCase()
            .includes(query);
        })
        .sort((a, b) => {
          const aTime = a.lastMessageAt
            ? new Date(a.lastMessageAt).getTime()
            : 0;
          const bTime = b.lastMessageAt
            ? new Date(b.lastMessageAt).getTime()
            : 0;
          return bTime - aTime;
        }),
    [conversations, query],
  );

  const filteredContacts = useMemo(
    () =>
      contacts.filter((contact) => {
        if (!query) return true;
        return `${contact.displayName} ${contact.subtitle ?? ''}`
          .toLowerCase()
          .includes(query);
      }),
    [contacts, query],
  );

  const filteredCalls = useMemo(
    () =>
      calls.filter((call) => {
        if (!query) return true;
        return `${call.peer?.displayName ?? ''} ${call.kind} ${call.status}`
          .toLowerCase()
          .includes(query);
      }),
    [calls, query],
  );

  const filteredNotices = useMemo(
    () =>
      notices.filter((notice) => {
        if (!query) return true;
        return `${notice.title} ${notice.content}`
          .toLowerCase()
          .includes(query);
      }),
    [notices, query],
  );

  async function openContactChat(contact: CommunicationContactView) {
    if (contact.blocked) {
      showToast({
        message: t('Communication is blocked for this user.'),
        type: 'warning',
      });
      return;
    }
    if (!contact.capabilities.chat.allowed) {
      showToast({
        message: t(policyDenialKey(contact.capabilities.chat)),
        type: 'warning',
      });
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
        body: JSON.stringify({
          targetKind: contact.role,
          targetId: contact.id,
        }),
      });
      setActiveChat({
        id: created.id,
        other: created.other,
        capabilities: created.capabilities,
        online: isCommunicationActorOnline(
          presenceByKey,
          contact.key,
          contact.online,
        ),
      });
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setOpeningKey(null);
    }
  }

  async function handleUnblock(contact: CommunicationContactView) {
    try {
      await apiRequest(
        apiEndpoint.communication.block(contact.role, contact.id),
        { method: 'DELETE' },
      );
      showToast({ message: t('User unblocked'), type: 'success' });
      await Promise.all([contactsQuery.refetch(), conversationsQuery.refetch()]);
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    }
  }

  function openConversation(conversation: CommunicationConversationView) {
    if (!conversation.capabilities.chat.allowed) {
      showToast({
        message: t(policyDenialKey(conversation.capabilities.chat)),
        type: 'warning',
      });
      return;
    }
    setActiveChat({
      id: conversation.id,
      other: conversation.other,
      capabilities: conversation.capabilities,
      online: isCommunicationActorOnline(
        presenceByKey,
        conversation.other.key,
        conversation.online,
      ),
    });
  }

  if (activeChat) {
    if (!me) {
      return (
        <View className="flex-1 items-center justify-center bg-canvas dark:bg-navy-dark">
          <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
        </View>
      );
    }
    return (
      <ChatRoomScreen
        conversation={activeChat}
        me={me}
        onBack={() => {
          setActiveChat(null);
          void queryClient.invalidateQueries({
            queryKey: ['communication', 'conversations'],
          });
          void queryClient.invalidateQueries({
            queryKey: ['communication', 'calls'],
          });
        }}
      />
    );
  }

  const displayName =
    user?.type === 'PARENT'
      ? user.parentProfile?.fullName ?? t('Parent')
      : user?.studentProfile
        ? `${user.studentProfile.firstName} ${user.studentProfile.lastName}`
        : t('Student');

  const isFetching =
    contactsQuery.isFetching ||
    conversationsQuery.isFetching ||
    callsQuery.isFetching ||
    noticesQuery.isFetching;

  const refetchCurrent = async () => {
    if (tab === 'Chats') {
      await Promise.all([
        conversationsQuery.refetch(),
        contactsQuery.refetch(),
      ]);
    } else if (tab === 'Contacts') {
      await contactsQuery.refetch();
    } else if (tab === 'Calls') {
      await callsQuery.refetch();
    } else {
      await noticesQuery.refetch();
    }
  };

  const currentLoading =
    tab === 'Chats'
      ? conversationsQuery.isLoading || meQuery.isLoading
      : tab === 'Contacts'
        ? contactsQuery.isLoading
        : tab === 'Calls'
          ? callsQuery.isLoading
          : noticesQuery.isLoading;

  const currentError =
    tab === 'Chats'
      ? conversationsQuery.error?.message ?? meQuery.error?.message ?? null
      : tab === 'Contacts'
        ? contactsQuery.error?.message ?? null
        : tab === 'Calls'
          ? callsQuery.error?.message ?? null
          : noticesQuery.error?.message ?? null;

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Messages"
        subtitle="Chat, documents and calls with your school"
        avatarName={displayName}
      />

      <View className="gap-3 px-5 pt-4">
        <View className="flex-row items-center rounded-2xl border border-canvas-border bg-white px-3 dark:border-white/10 dark:bg-navy-card">
          <Search size={16} color={PORTAL_COLORS.navyMuted} />
          <Input
            className="ml-2.5 h-11 flex-1 border-0 bg-transparent px-1 shadow-none dark:bg-transparent"
            placeholder={t('Search conversations, contacts, calls...')}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <Tabs
          items={TABS.map((item) => ({ value: item, label: item }))}
          value={tab}
          onChange={(value) => setTab(value)}
          accessibilityLabel="Message sections"
        />
      </View>

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 10 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={() => void refetchCurrent()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {currentLoading || currentError ? (
          <EmptyState
            loading={currentLoading}
            error={currentError ? t(currentError) : null}
            onRetry={() => void refetchCurrent()}
          />
        ) : tab === 'Chats' ? (
          sortedConversations.length ? (
            sortedConversations.map((conversation) => (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                online={isCommunicationActorOnline(
                  presenceByKey,
                  conversation.other.key,
                  conversation.online,
                )}
                onPress={() => openConversation(conversation)}
              />
            ))
          ) : (
            <EmptyState
              emptyText={t('No conversations yet. Start one from Contacts.')}
            />
          )
        ) : tab === 'Contacts' ? (
          filteredContacts.length ? (
            filteredContacts.map((contact) => (
              <ContactRow
                key={contact.key}
                contact={contact}
                online={isCommunicationActorOnline(
                  presenceByKey,
                  contact.key,
                  contact.online,
                )}
                lastSeen={communicationActorLastSeen(presenceByKey, contact.key)}
                opening={openingKey === contact.key}
                onPress={() => void openContactChat(contact)}
                onUnblock={() => void handleUnblock(contact)}
              />
            ))
          ) : (
            <EmptyState emptyText={t('No eligible contacts yet.')} />
          )
        ) : tab === 'Calls' ? (
          filteredCalls.length ? (
            filteredCalls.map((call) => <CallRow key={call.id} call={call} />)
          ) : (
            <EmptyState emptyText={t('No calls yet.')} />
          )
        ) : filteredNotices.length ? (
          filteredNotices.map((notice) => (
            <NoticeRow
              key={notice.id}
              notice={notice}
              onPress={() =>
                openModal({ modalType: 'notice-detail', modalData: notice })
              }
            />
          ))
        ) : (
          <EmptyState emptyText={t('No published notices found.')} />
        )}
      </ScrollView>
    </View>
  );
}
