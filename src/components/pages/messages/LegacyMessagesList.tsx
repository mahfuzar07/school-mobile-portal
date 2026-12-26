import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ChevronRight, MessageSquare } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { Avatar } from '@/components/ui/Avatar';
import { getAppLocale } from '@/i18n';
import { getLegacyConversationPeerInfo } from '@/lib/messaging-fallback-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { ChatTeacher, PortalUserType, SchoolConversation } from '@/types/portal';
import { formatListTime } from './MessageListItems';

export const LegacyConversationRow = React.memo(function LegacyConversationRow({
  conversation,
  userType,
  onPress,
}: {
  conversation: SchoolConversation;
  userType?: PortalUserType;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const peer = getLegacyConversationPeerInfo(conversation, userType);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="active:opacity-85">
      <AppCard className="flex-row items-center gap-3 py-3.5">
        <Avatar name={peer.name} size="md" />
        <View className="flex-1">
          <View className="flex-row items-center justify-between gap-2">
            <Text numberOfLines={1} className="flex-1 text-sm font-bold text-navy dark:text-slate-100">
              {peer.name}
            </Text>
            {conversation.lastMessageAt ? (
              <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                {formatListTime(conversation.lastMessageAt, getAppLocale())}
              </Text>
            ) : null}
          </View>
          <Text numberOfLines={1} className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
            {conversation.lastMessageText ?? t('Tap to open conversation')}
          </Text>
        </View>
        <ChevronRight size={15} color={PORTAL_COLORS.navyMuted} />
      </AppCard>
    </Pressable>
  );
});

export const LegacyTeacherRow = React.memo(function LegacyTeacherRow({
  teacher,
  isOpening,
  onPress,
}: {
  teacher: ChatTeacher;
  isOpening: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const name = `${teacher.firstName} ${teacher.lastName ?? ''}`.trim();
  return (
    <Pressable disabled={isOpening} onPress={onPress} accessibilityRole="button" className="active:opacity-85">
      <AppCard className="flex-row items-center gap-3 py-3.5">
        <Avatar name={name} size="md" />
        <View className="flex-1">
          <Text numberOfLines={1} className="text-sm font-bold text-navy dark:text-slate-100">
            {name}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
            {[teacher.department, teacher.teacherCode].filter(Boolean).join(' · ') || t('Teacher')}
          </Text>
        </View>
        <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft dark:bg-primary/15">
          {isOpening ? (
            <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
          ) : (
            <MessageSquare size={16} color={PORTAL_COLORS.primary} />
          )}
        </View>
      </AppCard>
    </Pressable>
  );
});
