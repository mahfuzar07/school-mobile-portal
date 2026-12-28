import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  EllipsisVertical,
  Lock,
  Phone,
  ShieldBan,
  Users,
  Video,
} from 'lucide-react-native';
import { Avatar } from '@/components/ui/Avatar';
import { roleLabelKey } from '@/lib/communication-helpers';
import { useThemeStore } from '@/stores/useThemeStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationActorSummary,
  CommunicationCallKind,
  CommunicationGroupMeta,
} from '@/types/communication';

interface ChatRoomHeaderProps {
  other: CommunicationActorSummary;
  group?: CommunicationGroupMeta | null;
  online: boolean;
  blocked: boolean;
  typingLabel?: string | null;
  canVoiceCall: boolean;
  canVideoCall: boolean;
  callPolicyHint: string | null;
  socketConnected: boolean;
  onBack: () => void;
  onStartCall: (kind: CommunicationCallKind) => void;
  onOpenOptions?: () => void;
  onOpenGroupInfo?: () => void;
  onUnblockPress?: () => void;
  hideLockBadges?: boolean;
}

function CallButton({
  label,
  allowed,
  hideLockBadge,
  icon,
  onPress,
}: {
  label: string;
  allowed: boolean;
  hideLockBadge?: boolean;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      accessibilityState={{ disabled: !allowed && !hideLockBadge }}
      className={`h-10 w-10 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10 ${
        allowed || hideLockBadge ? '' : 'opacity-55'
      }`}
    >
      {icon}
      {!allowed && !hideLockBadge ? (
        <View className="absolute right-0 top-0 rounded-full bg-[#fdfbf8] p-0.5 dark:bg-[#151b2b]">
          <Lock size={9} color={PORTAL_COLORS.navyMuted} />
        </View>
      ) : null}
    </Pressable>
  );
}

export default function ChatRoomHeader({
  other,
  group,
  online,
  blocked,
  typingLabel,
  canVoiceCall,
  canVideoCall,
  callPolicyHint,
  socketConnected,
  onBack,
  onStartCall,
  onOpenOptions,
  onOpenGroupInfo,
  onUnblockPress,
  hideLockBadges = false,
}: ChatRoomHeaderProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isDark = useThemeStore((s) => s.isDark);
  const strokeColor = isDark ? '#cbd5e1' : '#526071';
  const isGroup = Boolean(group);

  const roleLabel = other.subtitle || t(roleLabelKey(other.role));
  const groupSubtitle = group
    ? group.classSectionName
      ? `${group.schoolClassName} · ${group.classSectionName} · ${group.memberCount} ${t('Members')}`
      : `${group.schoolClassName} · ${t('All Sections')} · ${group.memberCount} ${t('Members')}`
    : '';

  return (
    <>
      <View
        className="border-b border-[#ece5dc] bg-[#fdfbf8] px-4 dark:border-white/10 dark:bg-[#151b2b]"
        style={{
          paddingTop: Math.max(insets.top, 14) + 14,
          paddingBottom: 16,
        }}
      >
        <View className="flex-row items-center gap-2.5">
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={t('Go back')}
            hitSlop={4}
            className="h-11 w-11 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10"
          >
            <ArrowLeft size={20} strokeWidth={2} color={strokeColor} />
          </Pressable>

          {isGroup ? (
            <Pressable
              onPress={onOpenGroupInfo}
              accessibilityRole="button"
              accessibilityLabel={group?.title ?? t('Members')}
              className="flex-1 flex-row items-center gap-2.5"
            >
              <View className="h-10 w-10 items-center justify-center rounded-full bg-primary/15">
                <Users size={19} color={PORTAL_COLORS.primary} />
              </View>
              <View className="min-w-0 flex-1">
                <Text
                  numberOfLines={1}
                  className="text-[17px] font-bold tracking-tight text-navy dark:text-slate-100"
                >
                  {group?.title}
                </Text>
                <Text
                  numberOfLines={1}
                  className={`mt-0.5 text-[11.5px] font-medium ${
                    typingLabel ? 'text-primary' : 'text-[#64748b] dark:text-slate-400'
                  }`}
                >
                  {typingLabel || groupSubtitle}
                </Text>
              </View>
            </Pressable>
          ) : (
            <>
              <Avatar
                name={other.displayName}
                imageUrl={other.avatarUrl}
                size="md"
                online={online && !blocked}
              />

              <View className="min-w-0 flex-1 pl-0.5">
                <Text
                  numberOfLines={1}
                  className="text-[18px] font-bold tracking-tight text-navy dark:text-slate-100"
                >
                  {other.displayName}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-[12px] font-medium text-[#64748b] dark:text-slate-400">
                  {typingLabel ? (
                    <Text className="font-semibold text-primary">{typingLabel}</Text>
                  ) : (
                    <>
                      {!blocked && roleLabel ? `${roleLabel} · ` : ''}
                      <Text
                        className={
                          blocked
                            ? 'font-semibold text-rose-600 dark:text-rose-400'
                            : online
                              ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                              : 'font-medium text-[#64748b] dark:text-slate-400'
                        }
                      >
                        {blocked ? t('Blocked') : online ? t('Active Now') : t('Offline')}
                      </Text>
                    </>
                  )}
                </Text>
              </View>
            </>
          )}

          {isGroup && group ? (
            <Pressable
              onPress={onOpenGroupInfo}
              accessibilityRole="button"
              accessibilityLabel={t('Members')}
              className="flex-row items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1.5"
            >
              <Users size={13} color={PORTAL_COLORS.primary} />
              <Text className="text-[11px] font-bold text-primary">
                {group.memberCount}
              </Text>
            </Pressable>
          ) : (
            <>
              <CallButton
                label="Voice call"
                allowed={canVoiceCall}
                hideLockBadge={hideLockBadges}
                icon={<Phone size={17} strokeWidth={1.9} color={strokeColor} />}
                onPress={() => onStartCall('VOICE')}
              />
              <CallButton
                label="Video call"
                allowed={canVideoCall}
                hideLockBadge={hideLockBadges}
                icon={<Video size={18} strokeWidth={1.9} color={strokeColor} />}
                onPress={() => onStartCall('VIDEO')}
              />

              {onOpenOptions ? (
                <Pressable
                  onPress={onOpenOptions}
                  accessibilityRole="button"
                  accessibilityLabel={t('Conversation options')}
                  className="h-9 w-8 items-center justify-center rounded-full active:opacity-75"
                >
                  <EllipsisVertical size={18} color={strokeColor} />
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </View>

      {blocked ? (
        <View className="flex-row items-center gap-2 bg-rose-500/10 px-4 py-2">
          <ShieldBan size={15} color={PORTAL_COLORS.rose} />
          <Text className="flex-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
            {t('You have blocked this user. Unblock to chat or call.')}
          </Text>
          {onUnblockPress ? (
            <Pressable
              onPress={onUnblockPress}
              accessibilityRole="button"
              className="rounded-lg bg-rose-500 px-3 py-1.5"
            >
              <Text className="text-[11px] font-semibold text-white">
                {t('Unblock')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : callPolicyHint ? (
        <View className="bg-amber-500/10 px-4 py-2">
          <Text className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
            {callPolicyHint}
          </Text>
        </View>
      ) : null}

      {!socketConnected ? (
        <View className="bg-slate-500/10 px-4 py-1.5">
          <Text className="text-center text-[10px] font-medium text-navy-muted dark:text-slate-400">
            {t('Reconnecting... Messages are still delivered.')}
          </Text>
        </View>
      ) : null}
    </>
  );
}
