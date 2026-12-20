import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Bell, Check, Filter, MessageSquare, Search } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Tabs } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { Input } from '@/components/ui/input';
import type {
  ChatTeacher,
  PublicSchoolNotice,
  SchoolConversation,
} from '@/types/portal';
import ChatRoomScreen from './ChatRoomScreen';
import { getAppLocale } from '@/i18n';

const CHIPS = ['Teachers', 'Chats', 'Notices'] as const;
type MessageSort = 'NAME_ASC' | 'DEPARTMENT' | 'RECENT' | 'OLDEST';

export default function MessagesScreen() {
  const { t } = useTranslation();
  const { user, selectedStudentId } = useAuthStore();
  const { openModal, showToast } = useLayoutStore();

  const [search, setSearch] = useState('');
  const [chip, setChip] = useState<(typeof CHIPS)[number]>('Teachers');
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortMode, setSortMode] = useState<MessageSort>('NAME_ASC');
  const [activeConversation, setActiveConversation] =
    useState<SchoolConversation | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const teachersQuery = useAppData<ChatTeacher, 'array'>({
    key: 'school-chat-teachers',
    api: apiEndpoint.chat.teachers,
    responseType: 'array',
  });

  const conversationsQuery = useAppData<SchoolConversation, 'array'>({
    key: 'school-chat-conversations',
    api: apiEndpoint.chat.conversations,
    responseType: 'array',
  });

  const noticesQuery = useAppData<PublicSchoolNotice, 'array'>({
    key: 'portal-published-notices',
    api: apiEndpoint.portal.notices,
    responseType: 'array',
  });

  const teachers = teachersQuery.data ?? [];
  const conversations = conversationsQuery.data ?? [];
  const notices = noticesQuery.data ?? [];

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter((t) =>
      `${t.firstName} ${t.lastName ?? ''} ${t.department ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [teachers, search]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conversation) => {
      const teacherName = `${conversation.teacher.firstName} ${conversation.teacher.lastName ?? ''}`;
      return `${teacherName} ${conversation.lastMessageText ?? ''}`.toLowerCase().includes(q);
    });
  }, [conversations, search]);

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notices;
    return notices.filter(
      (n) =>
        n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q),
    );
  }, [notices, search]);

  const sortedTeachers = useMemo(() => {
    const rows = [...filteredTeachers];
    if (sortMode === 'DEPARTMENT') {
      return rows.sort((a, b) => (a.department ?? '').localeCompare(b.department ?? '', getAppLocale()));
    }
    if (sortMode === 'NAME_ASC') {
      return rows.sort((a, b) => `${a.firstName} ${a.lastName ?? ''}`.localeCompare(`${b.firstName} ${b.lastName ?? ''}`, getAppLocale()));
    }
    return rows;
  }, [filteredTeachers, sortMode]);

  const sortedConversations = useMemo(() => {
    const rows = [...filteredConversations];
    if (sortMode === 'NAME_ASC') {
      return rows.sort((a, b) => `${a.teacher.firstName} ${a.teacher.lastName ?? ''}`.localeCompare(`${b.teacher.firstName} ${b.teacher.lastName ?? ''}`, getAppLocale()));
    }
    if (sortMode === 'RECENT' || sortMode === 'OLDEST') {
      return rows.sort((a, b) => {
        const aDate = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const bDate = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        return sortMode === 'RECENT' ? bDate - aDate : aDate - bDate;
      });
    }
    return rows;
  }, [filteredConversations, sortMode]);

  const sortedNotices = useMemo(() => {
    const rows = [...filteredNotices];
    if (sortMode === 'RECENT' || sortMode === 'OLDEST') {
      return rows.sort((a, b) => {
        const aDate = new Date(a.startsAt ?? a.publishedAt ?? 0).getTime();
        const bDate = new Date(b.startsAt ?? b.publishedAt ?? 0).getTime();
        return sortMode === 'RECENT' ? bDate - aDate : aDate - bDate;
      });
    }
    return rows;
  }, [filteredNotices, sortMode]);

  const filterOptions: Array<{ label: string; value: MessageSort }> = chip === 'Teachers'
    ? [{ label: 'Name A–Z', value: 'NAME_ASC' }, { label: 'Department', value: 'DEPARTMENT' }]
    : chip === 'Chats'
      ? [{ label: 'Recent activity', value: 'RECENT' }, { label: 'Teacher name A–Z', value: 'NAME_ASC' }, { label: 'Oldest activity', value: 'OLDEST' }]
      : [{ label: 'Newest first', value: 'RECENT' }, { label: 'Oldest first', value: 'OLDEST' }];

  async function handleOpenTeacherChat(teacher: ChatTeacher) {
    if (openingId) return;
    setOpeningId(teacher.id);
    try {
      const conv = await apiRequest<SchoolConversation>(
        apiEndpoint.chat.conversations,
        {
          method: 'POST',
          body: JSON.stringify({
            teacherId: teacher.id,
            ...(selectedStudentId ? { studentId: selectedStudentId } : {}),
          }),
        },
      );
      setActiveConversation(conv);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Unable to start chat',
        type: 'error',
      });
    } finally {
      setOpeningId(null);
    }
  }

  if (activeConversation) {
    return (
      <ChatRoomScreen
        conversation={activeConversation}
        onBack={() => {
          setActiveConversation(null);
          void conversationsQuery.refetch();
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

  const isLoading =
    chip === 'Teachers'
      ? teachersQuery.isLoading
      : chip === 'Chats'
        ? conversationsQuery.isLoading
        : noticesQuery.isLoading;

  const error =
    chip === 'Teachers'
      ? teachersQuery.error
      : chip === 'Chats'
        ? conversationsQuery.error
        : noticesQuery.error;

  const refetchCurrent = async () => {
    if (chip === 'Teachers') await teachersQuery.refetch();
    else if (chip === 'Chats') await conversationsQuery.refetch();
    else await noticesQuery.refetch();
  };

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Message"
        subtitle="Stay connected with your teachers"
        avatarName={displayName}
      />

      <View className="gap-3 px-5 pt-4">
        <View className="flex-row items-center gap-2">
          <View className="flex-1 flex-row items-center rounded-2xl border border-canvas-border bg-white px-3 dark:border-white/10 dark:bg-navy-card">
            <Search size={16} color={PORTAL_COLORS.navyMuted} />
            <Input
              className="ml-2.5 h-11 flex-1 border-0 bg-transparent px-1 shadow-none dark:bg-transparent"
              placeholder={t('Search teachers, chats, or notices...')}
              value={search}
              onChangeText={setSearch}
            />
          </View>
          <Pressable
            onPress={() => setFilterOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel={t('Filter and sort messages')}
            accessibilityState={{ expanded: filterOpen }}
            className={`h-11 w-11 items-center justify-center rounded-2xl ${filterOpen ? 'bg-primary' : 'bg-white dark:bg-navy-card'}`}
            style={{ shadowColor: PORTAL_COLORS.navy, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2 }}
          >
            <Filter size={17} color={filterOpen ? '#ffffff' : PORTAL_COLORS.primary} />
          </Pressable>
        </View>

        {filterOpen ? (
          <View className="rounded-2xl bg-white p-2 dark:bg-navy-card" style={{ shadowColor: PORTAL_COLORS.navy, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 }}>
            <Text className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-navy-muted dark:text-slate-400">{t('Sort by')}</Text>
            {filterOptions.map((option) => {
              const active = sortMode === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => { setSortMode(option.value); setFilterOpen(false); }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  className="flex-row items-center justify-between rounded-xl px-3 py-2.5 active:bg-primary/5"
                >
                  <Text className={`text-xs font-medium ${active ? 'text-primary' : 'text-navy dark:text-slate-200'}`}>{t(option.label)}</Text>
                  {active ? <Check size={15} color={PORTAL_COLORS.primary} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <Tabs
          items={CHIPS.map((item) => ({ value: item, label: item }))}
          value={chip}
          onChange={(value) => {
            setChip(value);
            setFilterOpen(false);
            setSortMode(value === 'Teachers' ? 'NAME_ASC' : 'RECENT');
          }}
          accessibilityLabel="Message sections"
        />
      </View>

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 24, gap: 10 }}
        refreshControl={
          <RefreshControl
            refreshing={
              teachersQuery.isFetching ||
              conversationsQuery.isFetching ||
              noticesQuery.isFetching
            }
            onRefresh={() => void refetchCurrent()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetchCurrent()}
          />
        ) : chip === 'Teachers' ? (
          filteredTeachers.length ? (
            sortedTeachers.map((teacher) => {
              const fullName = `${teacher.firstName} ${teacher.lastName ?? ''}`.trim();
              return (
                <Pressable
                  key={teacher.id}
                  onPress={() => void handleOpenTeacherChat(teacher)}
                >
                  <AppCard className="flex-row items-center gap-3">
                    <Avatar name={fullName} size="md" online />
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-navy dark:text-slate-100">
                        {fullName}
                      </Text>
                      <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                        {teacher.department ?? teacher.teacherCode}
                      </Text>
                    </View>
                    <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft dark:bg-white/10">
                      <MessageSquare size={16} color={PORTAL_COLORS.primary} />
                    </View>
                  </AppCard>
                </Pressable>
              );
            })
          ) : (
            <EmptyState emptyText={t('No active teachers available for chat yet.')} />
          )
        ) : chip === 'Chats' ? (
          sortedConversations.length ? (
            sortedConversations.map((conv) => {
              const teacherName = `${conv.teacher.firstName} ${
                conv.teacher.lastName ?? ''
              }`.trim();
              return (
                <Pressable
                  key={conv.id}
                  onPress={() => setActiveConversation(conv)}
                >
                  <AppCard className="flex-row items-center gap-3">
                    <Avatar name={teacherName} size="md" online />
                    <View className="flex-1">
                      <View className="flex-row items-center justify-between">
                        <Text className="text-sm font-bold text-navy dark:text-slate-100">
                          {teacherName}
                        </Text>
                        {conv.lastMessageAt ? (
                          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                            {new Date(conv.lastMessageAt).toLocaleDateString(getAppLocale())}
                          </Text>
                        ) : null}
                      </View>
                      <Text
                        numberOfLines={1}
                        className="mt-0.5 text-xs text-navy-muted dark:text-slate-400"
                      >
                        {conv.lastMessageText ?? t('Tap to open live conversation')}
                      </Text>
                    </View>
                  </AppCard>
                </Pressable>
              );
            })
          ) : (
            <EmptyState emptyText={t('No conversations yet. Pick a teacher to start chatting!')} />
          )
        ) : sortedNotices.length ? (
          sortedNotices.map((item) => (
            <Pressable
              key={item.id}
              onPress={() =>
                openModal({ modalType: 'notice-detail', modalData: item })
              }
            >
              <AppCard className="flex-row items-start gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
                  <Bell size={18} color={PORTAL_COLORS.primary} />
                </View>
                <View className="flex-1 gap-1">
                  <Text
                    numberOfLines={1}
                    className="text-sm font-semibold text-navy dark:text-slate-100"
                  >
                    {item.title}
                  </Text>
                  <Text
                    numberOfLines={2}
                    className="text-xs leading-5 text-navy-muted dark:text-slate-400"
                  >
                    {item.content}
                  </Text>
                  <View className="mt-1 self-start">
                    <StatusBadge
                      label={item.type}
                      tone={item.type === 'EVENT' ? 'info' : 'warning'}
                    />
                  </View>
                </View>
              </AppCard>
            </Pressable>
          ))
        ) : (
          <EmptyState emptyText={t('No published notices found.')} />
        )}
      </ScrollView>
    </View>
  );
}
