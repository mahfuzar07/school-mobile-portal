import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { MediaStream } from 'react-native-webrtc';
import {
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  PhoneOutgoing,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { Avatar } from '@/components/ui/Avatar';
import {
  acceptIncomingCall,
  endActiveCall,
  getWebrtcModuleOrNull,
  rejectIncomingCall,
  switchCallCamera,
  toggleCallCamera,
  toggleCallMute,
  toggleCallSpeaker,
} from '@/lib/communicationCallManager';
import { formatCallDuration } from '@/lib/communication-helpers';
import { useCommunicationCallStore } from '@/stores/useCommunicationCallStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';

function RtcVideo({
  stream,
  mirror,
  style,
}: {
  stream: MediaStream | null;
  mirror?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const mod = getWebrtcModuleOrNull();
  if (!mod || !stream) return null;
  const RTCView = mod.RTCView;
  return (
    <RTCView
      streamURL={stream.toURL()}
      style={[{ backgroundColor: '#000000' }, style]}
      objectFit="cover"
      mirror={mirror}
      zOrder={mirror ? 1 : 0}
    />
  );
}

function ControlButton({
  label,
  onPress,
  active,
  danger,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  danger?: boolean;
}) {
  const { t } = useTranslation();
  const iconColor = danger
    ? '#ffffff'
    : active
      ? PORTAL_COLORS.navy
      : '#ffffff';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      className="items-center gap-2"
    >
      <View
        className={`h-14 w-14 items-center justify-center rounded-full ${
          danger
            ? 'bg-rose-500'
            : active
              ? 'bg-white'
              : 'bg-white/15 border border-white/15'
        }`}
      >
        {label === 'End call' || label === 'Decline' ? (
          <PhoneOff size={22} color={iconColor} />
        ) : label === 'Mute' ? (
          <Mic size={22} color={iconColor} />
        ) : label === 'Unmute' ? (
          <MicOff size={22} color={iconColor} />
        ) : label === 'Speaker' ? (
          active ? (
            <Volume2 size={22} color={iconColor} />
          ) : (
            <VolumeX size={22} color={iconColor} />
          )
        ) : label === 'Camera' ? (
          active ? (
            <Video size={22} color={iconColor} />
          ) : (
            <VideoOff size={22} color={iconColor} />
          )
        ) : label === 'Switch camera' ? (
          <SwitchCamera size={22} color={iconColor} />
        ) : (
          <Phone size={22} color={iconColor} />
        )}
      </View>
      <Text className="text-[11px] font-medium text-slate-200">{t(label)}</Text>
    </Pressable>
  );
}

function RoundAction({
  label,
  tone,
  icon,
  onPress,
}: {
  label: string;
  tone: 'accept' | 'danger';
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      className="items-center gap-2"
    >
      <View
        className={`h-16 w-16 items-center justify-center rounded-full ${
          tone === 'accept' ? 'bg-emerald-500' : 'bg-rose-500'
        }`}
      >
        {icon}
      </View>
      <Text className="text-xs font-semibold text-slate-200">{t(label)}</Text>
    </Pressable>
  );
}

export default function CommunicationCallOverlay() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const showToast = useLayoutStore((s) => s.showToast);

  const status = useCommunicationCallStore((s) => s.status);
  const call = useCommunicationCallStore((s) => s.call);
  const localStream = useCommunicationCallStore((s) => s.localStream);
  const remoteStream = useCommunicationCallStore((s) => s.remoteStream);
  const muted = useCommunicationCallStore((s) => s.muted);
  const speakerOn = useCommunicationCallStore((s) => s.speakerOn);
  const cameraOn = useCommunicationCallStore((s) => s.cameraOn);
  const remoteMuted = useCommunicationCallStore((s) => s.remoteMuted);
  const remoteCameraOn = useCommunicationCallStore((s) => s.remoteCameraOn);
  const connectedAt = useCommunicationCallStore((s) => s.connectedAt);
  const error = useCommunicationCallStore((s) => s.error);
  const notice = useCommunicationCallStore((s) => s.notice);

  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    if (error) {
      showToast({ message: error, type: 'error', duration: 3600 });
      useCommunicationCallStore.setState({ error: null });
    }
  }, [error, showToast]);

  useEffect(() => {
    if (notice) {
      showToast({ message: notice, type: 'info', duration: 3000 });
      useCommunicationCallStore.setState({ notice: null });
    }
  }, [notice, showToast]);

  useEffect(() => {
    if (
      (status !== 'active' && status !== 'connecting') ||
      !connectedAt
    ) {
      return;
    }
    setClock(Date.now());
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [status, connectedAt]);

  const visible = status !== 'idle' && Boolean(call);
  const peerName = call?.peer?.displayName ?? t('User');
  const isVideo = call?.kind === 'VIDEO';
  const isActive = status === 'active' || status === 'connecting';
  const elapsed = connectedAt
    ? Math.max(0, Math.floor((clock - connectedAt) / 1000))
    : 0;

  const statusLine =
    status === 'incoming'
      ? isVideo
        ? t('Incoming video call')
        : t('Incoming voice call')
      : status === 'outgoing'
        ? `${t('Calling...')} · ${t(isVideo ? 'Video call' : 'Voice call')}`
        : status === 'connecting'
          ? t('Connecting...')
          : formatCallDuration(elapsed);

  const handleClose = () => {
    if (status === 'incoming') void rejectIncomingCall();
    else if (status === 'outgoing') endActiveCall('CANCELLED');
    else if (isActive) endActiveCall('HANGUP');
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-navy-dark">
        {isVideo && isActive && remoteStream && remoteCameraOn ? (
          <View className="absolute inset-0">
            <RtcVideo stream={remoteStream} style={{ flex: 1 }} />
          </View>
        ) : (
          <View className="flex-1 items-center justify-center px-6">
            <Avatar name={peerName} imageUrl={call?.peer?.avatarUrl ?? null} size="lg" />
            {isActive && isVideo && remoteCameraOn === false ? (
              <Text className="mt-4 text-xs font-medium text-slate-300">
                {t('Camera off')}
              </Text>
            ) : null}
          </View>
        )}

        <View
          className="absolute left-0 right-0 top-0 flex-row items-center gap-3 bg-black/45 px-5 pb-4"
          style={{ paddingTop: Math.max(insets.top, 16) + 8 }}
        >
          {status === 'incoming' ? (
            <PhoneIncoming size={20} color="#34d399" />
          ) : status === 'outgoing' ? (
            <PhoneOutgoing size={20} color="#fb923c" />
          ) : (
            <Phone size={20} color="#ffffff" />
          )}
          <View className="flex-1">
            <Text
              numberOfLines={1}
              className="text-base font-bold text-white"
            >
              {peerName}
            </Text>
            <Text
              numberOfLines={1}
              className="mt-0.5 text-xs font-medium text-slate-200"
            >
              {statusLine}
              {isActive && remoteMuted ? ` · ${t('Muted')}` : ''}
            </Text>
          </View>
          {isActive && status === 'active' ? (
            <Text className="text-xs font-semibold text-emerald-300">
              {t('Connected')}
            </Text>
          ) : null}
        </View>

        {isVideo && isActive && localStream ? (
          <View
            className="absolute right-4 overflow-hidden rounded-2xl border border-white/20 bg-black"
            style={{
              top: Math.max(insets.top, 16) + 86,
              width: 100,
              height: 144,
            }}
          >
            {cameraOn ? (
              <RtcVideo
                stream={localStream}
                mirror
                style={{ flex: 1 }}
              />
            ) : (
              <View className="flex-1 items-center justify-center bg-navy-card px-2">
                <VideoOff size={20} color="#94a3b8" />
                <Text className="mt-1 text-center text-[10px] font-medium text-slate-300">
                  {t('Camera off')}
                </Text>
              </View>
            )}
          </View>
        ) : null}

        <View
          className="absolute bottom-0 left-0 right-0 bg-black/45 px-5 pt-6"
          style={{ paddingBottom: Math.max(insets.bottom, 18) + 10 }}
        >
          {status === 'incoming' ? (
            <View className="flex-row items-center justify-around">
              <RoundAction
                label="Decline"
                tone="danger"
                icon={<PhoneOff size={24} color="#ffffff" />}
                onPress={() => void rejectIncomingCall()}
              />
              <RoundAction
                label="Accept"
                tone="accept"
                icon={<Phone size={24} color="#ffffff" />}
                onPress={() => void acceptIncomingCall()}
              />
            </View>
          ) : status === 'outgoing' ? (
            <View className="items-center">
              <ControlButton
                label="Cancel call"
                danger
                onPress={() => endActiveCall('CANCELLED')}
              />
            </View>
          ) : (
            <View className="flex-row items-start justify-around">
              <ControlButton
                label={muted ? 'Unmute' : 'Mute'}
                active={muted}
                onPress={toggleCallMute}
              />
              <ControlButton
                label="Speaker"
                active={speakerOn}
                onPress={toggleCallSpeaker}
              />
              {isVideo ? (
                <>
                  <ControlButton
                    label="Camera"
                    active={cameraOn}
                    onPress={toggleCallCamera}
                  />
                  <ControlButton
                    label="Switch camera"
                    onPress={switchCallCamera}
                  />
                </>
              ) : null}
              <ControlButton
                label="End call"
                danger
                onPress={() => endActiveCall('HANGUP')}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
