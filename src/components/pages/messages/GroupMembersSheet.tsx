import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Lock, Megaphone, Users, X } from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { communicationErrorKey, roleLabelKey } from '@/lib/communication-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationConversationView,
  CommunicationGroupMemberView,
  CommunicationGroupMeta,
} from '@/types/communication';

interface GroupMembersSheetProps {
  visible: boolean;
  conversationId: string;
  group: CommunicationGroupMeta;
  onClose: () => void;
  onUpdated: (group: CommunicationGroupMeta) => void;
}

export default function GroupMembersSheet({
  visible,
  conversationId,
  group,
  onClose,
  onUpdated,
}: GroupMembersSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const showToast = useLayoutStore((s) => s.showToast);

  const [announcementOnly, setAnnouncementOnly] = useState(
    group.postingMode === 'STAFF_ONLY',
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAnnouncementOnly(group.postingMode === 'STAFF_ONLY');
  }, [group.postingMode, visible]);

  const membersQuery = useQuery({
    queryKey: ['communication', 'group-members', conversationId],
    queryFn: () =>
      apiRequest<{ members: CommunicationGroupMemberView[] }>(
        apiEndpoint.communication.groupMembers(conversationId),
      ),
    enabled: visible,
    staleTime: 15_000,
  });

  async function handleToggleAnnouncement(next: boolean) {
    if (!group.canManage || saving) return;
    setAnnouncementOnly(next);
    setSaving(true);
    try {
      const res = await apiRequest<{ conversation: CommunicationConversationView }>(
        apiEndpoint.communication.group(conversationId),
        {
          method: 'PATCH',
          body: JSON.stringify({
            postingMode: next ? 'STAFF_ONLY' : 'EVERYONE',
          }),
        },
      );
      if (res.conversation.group) onUpdated(res.conversation.group);
      void queryClient.invalidateQueries({
        queryKey: ['communication', 'conversations'],
      });
      showToast({ message: t('Group settings updated.'), type: 'success' });
    } catch (error) {
      setAnnouncementOnly(!next);
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setSaving(false);
    }
  }

  const members = membersQuery.data?.members ?? [];
  const sectionLabel = group.classSectionName
    ? `${group.schoolClassName} · ${group.classSectionName}`
    : `${group.schoolClassName} · ${t('All Sections')}`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/45">
        <Pressable className="flex-1" onPress={onClose} />
        <View
          className="max-h-[82%] rounded-t-3xl bg-white dark:bg-[#151b2b]"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
        >
          <View className="flex-row items-center justify-between border-b border-[#ece5dc] px-5 py-4 dark:border-white/10">
            <View className="flex-1 flex-row items-center gap-2.5 pr-2">
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                <Users size={18} color={PORTAL_COLORS.primary} />
              </View>
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-base font-bold text-navy dark:text-slate-100"
                >
                  {group.title}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-[11px] text-navy-muted dark:text-slate-400"
                >
                  {sectionLabel}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('Close')}
              className="h-8 w-8 items-center justify-center rounded-full bg-black/5 dark:bg-white/10"
            >
              <X size={16} color={PORTAL_COLORS.navyMuted} />
            </Pressable>
          </View>

          <ScrollView
            className="px-5 pt-4"
            contentContainerStyle={{ gap: 14, paddingBottom: 16 }}
          >
            {group.canManage ? (
              <View className="flex-row items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-canvas px-3.5 py-3 dark:border-white/10 dark:bg-white/5">
                <View className="flex-1 flex-row items-start gap-2.5">
                  <Megaphone size={16} color={PORTAL_COLORS.amber} />
                  <View className="flex-1">
                    <Text className="text-xs font-bold text-navy dark:text-slate-100">
                      {t('Announcement only')}
                    </Text>
                    <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                      {t('Only staff and teachers can post updates.')}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={announcementOnly}
                  disabled={saving}
                  onValueChange={(val) => void handleToggleAnnouncement(val)}
                  trackColor={{ true: PORTAL_COLORS.primary, false: '#cbd5e1' }}
                />
              </View>
            ) : group.postingMode === 'STAFF_ONLY' ? (
              <View className="flex-row items-center gap-2 rounded-2xl bg-amber-500/10 px-3.5 py-2.5">
                <Lock size={14} color={PORTAL_COLORS.amber} />
                <Text className="flex-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  {t('Only staff and teachers can send messages in this announcement group.')}
                </Text>
              </View>
            ) : null}

            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-bold text-navy dark:text-slate-100">
                {t('Members')} ({members.length || group.memberCount})
              </Text>
              <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                {t('Synced with active enrollment')}
              </Text>
            </View>

            {membersQuery.isLoading ? (
              <View className="items-center py-8">
                <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
              </View>
            ) : members.length === 0 ? (
              <Text className="py-6 text-center text-xs text-navy-muted dark:text-slate-400">
                {t('No active members found in this group.')}
              </Text>
            ) : (
              <View className="gap-2">
                {members.map((member) => (
                  <View
                    key={member.key}
                    className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-white px-3 py-2.5 dark:border-white/10 dark:bg-navy-card"
                  >
                    <Avatar
                      name={member.displayName}
                      imageUrl={member.avatarUrl}
                      size="sm"
                      online={member.online}
                    />
                    <View className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-xs font-bold text-navy dark:text-slate-100"
                      >
                        {member.displayName}
                      </Text>
                      {member.subtitle ? (
                        <Text
                          numberOfLines={1}
                          className="text-[10.5px] text-navy-muted dark:text-slate-400"
                        >
                          {member.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    <StatusBadge
                      label={t(roleLabelKey(member.role))}
                      tone={
                        member.role === 'STAFF' || member.role === 'TEACHER'
                          ? 'info'
                          : member.role === 'PARENT'
                            ? 'warning'
                            : 'neutral'
                      }
                    />
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
