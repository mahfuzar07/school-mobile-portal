import React from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Clock,
  Lock,
  MessageSquare,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  ShieldBan,
  Users,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  classifyContactGroup,
  formatCallDuration,
  roleLabelKey,
} from '@/lib/communication-helpers';
import { getAppLocale } from '@/i18n';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationCallView,
  CommunicationContactView,
  CommunicationConversationView,
} from '@/types/communication';
import type { PublicSchoolNotice } from '@/types/portal';

export function formatListTime(value: string | null, locale: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  return sameDay
    ? date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

function callStatusTone(
  call: CommunicationCallView,
): 'success' | 'warning' | 'danger' | 'neutral' {
  if (call.status === 'MISSED' || call.status === 'REJECTED') return 'danger';
  if (call.status === 'BUSY' || call.status === 'CANCELLED') return 'warning';
  if (call.status === 'ENDED' || call.status === 'ACCEPTED') return 'success';
  return 'neutral';
}

function callStatusLabel(
  call: CommunicationCallView,
  t: (key: string) => string,
): string {
  switch (call.status) {
    case 'RINGING':
      return t('Calling...');
    case 'ACCEPTED':
      return t('Ongoing');
    case 'REJECTED':
      return t('Declined');
    case 'MISSED':
      return t('Missed');
    case 'BUSY':
      return t('Busy');
    case 'CANCELLED':
      return t('Cancelled');
    default:
      return call.durationSeconds && call.durationSeconds > 0
        ? `${t('Ended')} · ${formatCallDuration(call.durationSeconds)}`
        : t('Ended');
  }
}

export function ConversationRow({
  conversation,
  online,
  onPress,
}: {
  conversation: CommunicationConversationView;
  online: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const group = conversation.group ?? null;
  const isGroup = conversation.kind === 'CLASS_GROUP' || Boolean(group);
  const title = group ? group.title : conversation.other.displayName;
  const groupSubtitle = group
    ? group.classSectionName
      ? `${group.schoolClassName} · ${group.classSectionName}`
      : `${group.schoolClassName} · ${t('All Sections')}`
    : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t('Open chat with')} ${title}`}
    >
      <AppCard className="flex-row items-center gap-3">
        {isGroup ? (
          <View className="h-11 w-11 items-center justify-center rounded-full bg-primary/15">
            <Users size={20} color={PORTAL_COLORS.primary} />
          </View>
        ) : (
          <Avatar
            name={title}
            imageUrl={conversation.other.avatarUrl}
            size="md"
            online={online}
          />
        )}
        <View className="flex-1">
          <View className="flex-row items-center justify-between gap-2">
            <Text
              numberOfLines={1}
              className="flex-1 text-sm font-bold text-navy dark:text-slate-100"
            >
              {title}
            </Text>
            {conversation.lastMessageAt ? (
              <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                {formatListTime(conversation.lastMessageAt, locale)}
              </Text>
            ) : null}
          </View>
          <Text
            numberOfLines={1}
            className="mt-0.5 text-xs text-navy-muted dark:text-slate-400"
          >
            {conversation.lastMessagePreview ?? t('Tap to open conversation')}
          </Text>
          {isGroup && group ? (
            <View className="mt-1 flex-row items-center gap-1.5">
              <StatusBadge
                label={`${group.memberCount} ${t('Members')}`}
                tone="info"
              />
              {group.postingMode === 'STAFF_ONLY' ? (
                <View className="flex-row items-center gap-0.5 rounded-full bg-amber-500/12 px-1.5 py-0.5">
                  <Lock size={9} color={PORTAL_COLORS.amber} />
                  <Text className="text-[9.5px] font-semibold text-amber-700 dark:text-amber-300">
                    {t('Announcement only')}
                  </Text>
                </View>
              ) : null}
              {groupSubtitle ? (
                <Text
                  numberOfLines={1}
                  className="flex-1 text-[10px] text-navy-muted dark:text-slate-400"
                >
                  {groupSubtitle}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
        {conversation.unreadCount > 0 ? (
          <View className="min-h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5">
            <Text className="text-[10px] font-bold text-white">
              {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
            </Text>
          </View>
        ) : (
          <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft dark:bg-white/10">
            <MessageSquare size={16} color={PORTAL_COLORS.primary} />
          </View>
        )}
      </AppCard>
    </Pressable>
  );
}

export function ContactRow({
  contact,
  online,
  lastSeen,
  opening,
  onPress,
  onUnblock,
}: {
  contact: CommunicationContactView;
  online: boolean;
  lastSeen: string | null;
  opening: boolean;
  onPress: () => void;
  onUnblock: () => void;
}) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t('Message')} ${contact.displayName}`}
    >
      <AppCard className="flex-row items-center gap-3">
        <Avatar
          name={contact.displayName}
          imageUrl={contact.avatarUrl}
          size="md"
          online={online && !contact.blocked}
        />
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text
              numberOfLines={1}
              className="flex-1 text-sm font-bold text-navy dark:text-slate-100"
            >
              {contact.displayName}
            </Text>
            <StatusBadge
              label={t(roleLabelKey(classifyContactGroup(contact)))}
              tone={
                contact.role === 'STAFF' || contact.role === 'TEACHER'
                  ? 'info'
                  : contact.role === 'PARENT'
                    ? 'warning'
                    : 'neutral'
              }
            />
          </View>
          <Text
            numberOfLines={1}
            className="mt-0.5 text-xs text-navy-muted dark:text-slate-400"
          >
            {contact.blocked
              ? t('Blocked')
              : online
                ? t('Online')
                : lastSeen
                  ? `${t('Last seen')} ${formatListTime(lastSeen, locale)}`
                  : contact.subtitle ?? t('Offline')}
          </Text>
        </View>
        {contact.blocked ? (
          <Pressable
            onPress={onUnblock}
            accessibilityRole="button"
            accessibilityLabel={t('Unblock')}
            className="flex-row items-center gap-1 rounded-xl bg-rose-500/10 px-3 py-2"
          >
            <ShieldBan size={14} color={PORTAL_COLORS.rose} />
            <Text className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {t('Unblock')}
            </Text>
          </Pressable>
        ) : (
          <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft dark:bg-white/10">
            {opening ? (
              <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
            ) : (
              <MessageSquare size={16} color={PORTAL_COLORS.primary} />
            )}
          </View>
        )}
      </AppCard>
    </Pressable>
  );
}

export function CallRow({ call }: { call: CommunicationCallView }) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const missed = call.status === 'MISSED';
  const DirectionIcon =
    call.direction === 'OUTBOUND'
      ? PhoneOutgoing
      : missed
        ? PhoneMissed
        : PhoneIncoming;
  const iconColor = missed
    ? PORTAL_COLORS.rose
    : call.direction === 'OUTBOUND'
      ? PORTAL_COLORS.sky
      : PORTAL_COLORS.emerald;
  const statusLabel = callStatusLabel(call, t);
  return (
    <AppCard className="flex-row items-center gap-3">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
        <DirectionIcon size={18} color={iconColor} />
      </View>
      <View className="flex-1">
        <Text
          numberOfLines={1}
          className="text-sm font-bold text-navy dark:text-slate-100"
        >
          {call.peer?.displayName ?? t('Unknown')}
        </Text>
        <Text
          numberOfLines={1}
          className="mt-0.5 text-xs text-navy-muted dark:text-slate-400"
        >
          {t(call.kind === 'VOICE' ? 'Voice call' : 'Video call')}
          {' · '}
          {statusLabel}
        </Text>
      </View>
      <View className="items-end gap-1">
        <StatusBadge label={statusLabel} tone={callStatusTone(call)} />
        <View className="flex-row items-center gap-1">
          <Clock size={11} color={PORTAL_COLORS.navyMuted} />
          <Text className="text-[10px] text-navy-muted dark:text-slate-400">
            {formatListTime(call.createdAt, locale)}
          </Text>
        </View>
      </View>
    </AppCard>
  );
}

export function NoticeRow({
  notice,
  onPress,
}: {
  notice: PublicSchoolNotice;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress}>
      <AppCard className="flex-row items-start gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
          <Bell size={18} color={PORTAL_COLORS.primary} />
        </View>
        <View className="flex-1 gap-1">
          <Text
            numberOfLines={1}
            className="text-sm font-semibold text-navy dark:text-slate-100"
          >
            {notice.title}
          </Text>
          <Text
            numberOfLines={2}
            className="text-xs leading-5 text-navy-muted dark:text-slate-400"
          >
            {notice.content}
          </Text>
          <View className="mt-1 self-start">
            <StatusBadge
              label={notice.type}
              tone={notice.type === 'EVENT' ? 'info' : 'warning'}
            />
          </View>
        </View>
      </AppCard>
    </Pressable>
  );
}
