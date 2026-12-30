import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SectionList,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { KeyboardAwareView } from '@/components/ui/keyboard';
import { Phone, Plus, Search } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/input';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Tabs } from '@/components/ui/tabs';
import { useMessagesController, type MessagesTab } from '@/hooks/use-messages-controller';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import {
  communicationActorLastSeen,
  isCommunicationActorOnline,
} from '@/stores/useCommunicationPresenceStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import ChatRoomScreen from './ChatRoomScreen';
import CreateClassGroupSheet from './CreateClassGroupSheet';
import { LegacyConversationRow, LegacyTeacherRow } from './LegacyMessagesList';
import LegacySchoolChatRoom from './LegacySchoolChatRoom';
import { CallRow, ContactRow, ConversationRow } from './MessageListItems';

const TAB_ITEMS: Array<{ value: MessagesTab; label: string }> = [
  { value: 'Chats', label: 'Chats' },
  { value: 'Groups', label: 'Groups' },
  { value: 'Contacts', label: 'Contacts' },
  { value: 'Calls', label: 'Calls' },
];

export default function MessagesScreen() {
  const { t } = useTranslation();
  const setChatRoomHandler = useMobileNavigationStore((s) => s.setChatRoomHandler);
  const c = useMessagesController();
  const [createGroupOpen, setCreateGroupOpen] = useState(false);

  const closeLegacyChat = useCallback(() => {
    c.setActiveLegacyChat(null);
    void c.queryClient.invalidateQueries({ queryKey: ['legacy-school-chat-conversations'] });
  }, [c]);

  const closeActiveChat = useCallback(() => {
    c.setActiveChat(null);
    void c.queryClient.invalidateQueries({ queryKey: ['communication', 'conversations'] });
    void c.queryClient.invalidateQueries({ queryKey: ['communication', 'calls'] });
  }, [c]);

  useEffect(() => {
    if (c.activeLegacyChat) {
      setChatRoomHandler(closeLegacyChat);
    } else if (c.activeChat) {
      setChatRoomHandler(closeActiveChat);
    } else {
      setChatRoomHandler(null);
    }
    return () => setChatRoomHandler(null);
  }, [c.activeChat, c.activeLegacyChat, closeActiveChat, closeLegacyChat, setChatRoomHandler]);

  if (c.activeLegacyChat) {
    return (
      <LegacySchoolChatRoom
        conversation={c.activeLegacyChat}
        onBack={closeLegacyChat}
      />
    );
  }

  if (c.activeChat) {
    if (!c.me) {
      return (
        <View className="flex-1 items-center justify-center bg-canvas dark:bg-navy-dark">
          <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
        </View>
      );
    }
    return (
      <ChatRoomScreen
        conversation={c.activeChat}
        me={c.me}
        onBack={closeActiveChat}
      />
    );
  }

  const refreshControl = (
    <RefreshControl
      refreshing={c.isFetching && !c.currentLoading}
      onRefresh={() => void c.refetchCurrent()}
      tintColor={PORTAL_COLORS.primary}
    />
  );

  const listStyle = { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 28, gap: 10 };

  const renderContent = () => {
    if (c.currentLoading || c.currentError) {
      return (
        <View className="px-5 pt-4">
          <EmptyState
            loading={c.currentLoading}
            error={c.currentError ? t(c.currentError) : null}
            onRetry={() => void c.refetchCurrent()}
          />
        </View>
      );
    }

    if (c.tab === 'Chats') {
      if (c.useLegacyFallback) {
        return (
          <FlatList
            data={c.filteredLegacyConversations}
            keyExtractor={(item) => item.id}
            contentContainerStyle={listStyle}
            initialNumToRender={12}
            windowSize={5}
            refreshControl={refreshControl}
            renderItem={({ item }) => (
              <LegacyConversationRow
                conversation={item}
                userType={c.user?.type}
                onPress={() => c.setActiveLegacyChat(item)}
              />
            )}
            ListEmptyComponent={
              <EmptyState
                emptyText={
                  c.user?.type === 'TEACHER'
                    ? 'No conversations yet. Messages from students and parents will appear here.'
                    : 'No conversations yet. Start one from Contacts.'
                }
              />
            }
          />
        );
      }
      return (
        <FlatList
          data={c.sortedConversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={listStyle}
          initialNumToRender={12}
          windowSize={5}
          refreshControl={refreshControl}
          renderItem={({ item }) => (
            <ConversationRow
              conversation={item}
              online={isCommunicationActorOnline(c.presenceByKey, item.other.key, item.online)}
              onPress={() => c.openConversation(item)}
            />
          )}
          ListEmptyComponent={
            <EmptyState emptyText="No conversations yet. Start one from Contacts." />
          }
        />
      );
    }

    if (c.tab === 'Groups') {
      return (
        <FlatList
          data={c.groupConversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={listStyle}
          initialNumToRender={12}
          windowSize={5}
          refreshControl={refreshControl}
          renderItem={({ item }) => (
            <ConversationRow
              conversation={item}
              online={false}
              onPress={() => c.openConversation(item)}
            />
          )}
          ListEmptyComponent={
            <EmptyState emptyText="No class groups yet. Create a class or section group to broadcast updates." />
          }
        />
      );
    }

    if (c.tab === 'Contacts') {
      if (c.useLegacyFallback) {
        if (c.user?.type === 'TEACHER') {
          return (
            <View className="px-5 pt-4">
              <EmptyState emptyText="Students and parents can start a chat from their school portal." />
            </View>
          );
        }
        return (
          <FlatList
            data={c.filteredLegacyTeachers}
            keyExtractor={(item) => item.id}
            contentContainerStyle={listStyle}
            initialNumToRender={12}
            windowSize={5}
            refreshControl={refreshControl}
            renderItem={({ item }) => (
              <LegacyTeacherRow
                teacher={item}
                isOpening={c.openingKey === item.id}
                onPress={() => void c.openLegacyTeacherChat(item)}
              />
            )}
            ListEmptyComponent={<EmptyState emptyText="No eligible contacts yet." />}
          />
        );
      }
      return (
        <SectionList
          sections={c.contactSections}
          keyExtractor={(item) => item.key}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: 28,
          }}
          stickySectionHeadersEnabled={false}
          initialNumToRender={16}
          windowSize={5}
          refreshControl={refreshControl}
          renderSectionHeader={({ section }) => (
            <View className="mb-2 mt-3 flex-row items-center justify-between px-1">
              <Text className="text-xs font-bold uppercase tracking-wider text-navy-muted dark:text-slate-400">
                {t(section.titleKey)}
              </Text>
              <View className="rounded-full bg-primary-soft px-2 py-0.5 dark:bg-white/10">
                <Text className="text-[10px] font-bold text-primary dark:text-slate-200">
                  {section.data.length}
                </Text>
              </View>
            </View>
          )}
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          renderItem={({ item }) => (
            <ContactRow
              contact={item}
              online={isCommunicationActorOnline(c.presenceByKey, item.key, item.online)}
              lastSeen={communicationActorLastSeen(c.presenceByKey, item.key)}
              opening={c.openingKey === item.key}
              onPress={() => void c.openContactChat(item)}
              onUnblock={() => void c.handleUnblock(item)}
            />
          )}
          ListEmptyComponent={<EmptyState emptyText="No eligible contacts yet." />}
        />
      );
    }

    if (c.callsUnavailable) {
      return (
        <View className="px-5 pt-4">
          <AppCard className="items-center gap-2.5 py-8">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/12">
              <Phone size={22} color={PORTAL_COLORS.sky} />
            </View>
            <Text className="text-center text-sm font-bold text-navy dark:text-slate-100">
              {t('Calls coming soon')}
            </Text>
            <Text className="max-w-[260px] text-center text-xs leading-5 text-navy-muted dark:text-slate-400">
              {t('Voice & video calls will appear once enabled by your school.')}
            </Text>
          </AppCard>
        </View>
      );
    }
    return (
      <FlatList
        data={c.filteredCalls}
        keyExtractor={(item) => item.id}
        contentContainerStyle={listStyle}
        initialNumToRender={12}
        windowSize={5}
        refreshControl={refreshControl}
        renderItem={({ item }) => <CallRow call={item} />}
        ListEmptyComponent={<EmptyState emptyText="No calls yet." />}
      />
    );
  };

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Messages"
        rightSlot={
          c.canCreateGroups && !c.useLegacyFallback ? (
            <Pressable
              onPress={() => setCreateGroupOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('New Class Group')}
              className="flex-row items-center gap-1 rounded-full bg-primary px-3 py-1.5 active:opacity-85"
            >
              <Plus size={14} strokeWidth={2.4} color="#ffffff" />
              <Text className="text-[11px] font-bold text-white">
                {t('Class Group')}
              </Text>
            </Pressable>
          ) : undefined
        }
      />

      <View className="gap-3 px-5 pt-4">
        <View className="flex-row items-center rounded-2xl border border-canvas-border bg-white px-3.5 dark:border-white/10 dark:bg-navy-card">
          <Search size={17} color={PORTAL_COLORS.navyMuted} />
          <Input
            className="ml-2.5 h-12 flex-1 border-0 bg-transparent px-1 text-sm shadow-none dark:bg-transparent"
            placeholder={t('Search conversations, contacts, calls...')}
            value={c.search}
            onChangeText={c.setSearch}
          />
        </View>

        <Tabs
          items={TAB_ITEMS}
          value={c.tab}
          onChange={c.setTab}
          accessibilityLabel="Message sections"
        />
      </View>

      <View className="flex-1">{renderContent()}</View>

      {c.canCreateGroups ? (
        <CreateClassGroupSheet
          visible={createGroupOpen}
          onClose={() => setCreateGroupOpen(false)}
          onCreated={(conv) => c.openGroupChat(conv)}
        />
      ) : null}
    </KeyboardAwareView>
  );
}
