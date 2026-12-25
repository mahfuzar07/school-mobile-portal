import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft,
  EllipsisVertical,
  Lock,
  Phone,
  ShieldBan,
  Video,
} from 'lucide-react-native';
import { Avatar } from '@/components/ui/Avatar';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationActorSummary,
  CommunicationCallKind,
} from '@/types/communication';

interface ChatRoomHeaderProps {
  other: CommunicationActorSummary;
  online: boolean;
  blocked: boolean;
  canVoiceCall: boolean;
  canVideoCall: boolean;
  callPolicyHint: string | null;
  socketConnected: boolean;
  onBack: () => void;
  onStartCall: (kind: CommunicationCallKind) => void;
  onOpenOptions: () => void;
  onUnblockPress: () => void;
}

function CallButton({
  label,
  allowed,
  icon,
  onPress,
}: {
  label: string;
  allowed: boolean;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      accessibilityState={{ disabled: !allowed }}
      className={`h-10 w-10 items-center justify-center rounded-full border ${
        allowed
          ? 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-dark'
          : 'border-canvas-border bg-canvas opacity-50 dark:border-white/10 dark:bg-navy-dark'
      }`}
    >
      {icon}
      {!allowed ? (
        <View className="absolute -right-0.5 -top-0.5 rounded-full bg-white p-0.5 dark:bg-navy-dark">
          <Lock size={9} color={PORTAL_COLORS.navyMuted} />
        </View>
      ) : null}
    </Pressable>
  );
}

export default function ChatRoomHeader({
  other,
  online,
  blocked,
  canVoiceCall,
  canVideoCall,
  callPolicyHint,
  socketConnected,
  onBack,
  onStartCall,
  onOpenOptions,
  onUnblockPress,
}: ChatRoomHeaderProps) {
  const { t } = useTranslation();
  const callIconColor = (allowed: boolean) =>
    allowed ? PORTAL_COLORS.primary : PORTAL_COLORS.navyMuted;

  return (
    <>
      <View className="border-b border-canvas-border bg-primary-soft px-4 pb-3 pt-14 dark:border-white/10 dark:bg-navy-card">
        <View className="flex-row items-center gap-2.5">
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={t('Go back')}
            className="h-10 w-10 items-center justify-center rounded-full border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-dark"
          >
            <ChevronLeft size={20} color={PORTAL_COLORS.navy} />
          </Pressable>

          <Avatar
            name={other.displayName}
            imageUrl={other.avatarUrl}
            size="md"
            online={online && !blocked}
          />

          <View className="min-w-0 flex-1">
            <Text
              numberOfLines={1}
              className="text-base font-bold text-navy dark:text-slate-100"
            >
              {other.displayName}
            </Text>
            <Text
              numberOfLines={1}
              className={`text-xs font-medium ${
                blocked
                  ? 'text-rose-600 dark:text-rose-400'
                  : online
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-navy-muted dark:text-slate-400'
              }`}
            >
              {blocked ? t('Blocked') : online ? t('Online') : t('Offline')}
              {other.subtitle && !blocked ? ` · ${other.subtitle}` : ''}
            </Text>
          </View>

          <CallButton
            label="Voice call"
            allowed={canVoiceCall}
            icon={<Phone size={17} color={callIconColor(canVoiceCall)} />}
            onPress={() => onStartCall('VOICE')}
          />
          <CallButton
            label="Video call"
            allowed={canVideoCall}
            icon={<Video size={17} color={callIconColor(canVideoCall)} />}
            onPress={() => onStartCall('VIDEO')}
          />

          <Pressable
            onPress={onOpenOptions}
            accessibilityRole="button"
            accessibilityLabel={t('Conversation options')}
            className="h-10 w-10 items-center justify-center rounded-full border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-dark"
          >
            <EllipsisVertical size={18} color={PORTAL_COLORS.navy} />
          </Pressable>
        </View>
      </View>

      {blocked ? (
        <View className="flex-row items-center gap-2 bg-rose-500/10 px-4 py-2">
          <ShieldBan size={15} color={PORTAL_COLORS.rose} />
          <Text className="flex-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
            {t('You have blocked this user. Unblock to chat or call.')}
          </Text>
          <Pressable
            onPress={onUnblockPress}
            accessibilityRole="button"
            className="rounded-lg bg-rose-500 px-3 py-1.5"
          >
            <Text className="text-[11px] font-semibold text-white">
              {t('Unblock')}
            </Text>
          </Pressable>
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
