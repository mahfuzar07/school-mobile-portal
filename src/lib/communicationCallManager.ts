import {
  emitCommunicationAck,
  emitCommunicationFireAndForget,
  type CommunicationSocketAck,
} from './communicationSocket';
import { communicationErrorKey, isSelfInitiatedCall } from './communication-helpers';
import {
  activateCallMediaId,
  beginCallMedia,
  cleanupCallMedia,
  getWebrtcModuleOrNull,
  handleIncomingMediaSignal,
  setLocalCameraEnabled,
  setLocalMuted,
  setSpeakerAudio,
  startIncomingRingtone,
  startOutgoingRingback,
  stopRingback,
  stopRingtone,
  switchLocalCamera,
  WEBRTC_UNAVAILABLE,
  type CommunicationSignalData,
} from './communicationCallMedia';
import {
  useCommunicationCallStore,
  type CommunicationCallUiState,
  type CommunicationCallUiStatus,
} from '@/stores/useCommunicationCallStore';
import type { MobileUser } from '@/types/portal';
import type {
  CommunicationCallKind,
  CommunicationCallView,
  CommunicationIceServer,
} from '@/types/communication';

let currentCallUserProvider: () => MobileUser | null = () => null;

/**
 * Registers the current authenticated user getter without creating a circular
 * import between useAuthStore -> communicationRealtime -> communicationCallManager.
 */
export function setCallCurrentUserProvider(
  provider: () => MobileUser | null,
): void {
  currentCallUserProvider = provider;
}

export { getWebrtcModuleOrNull };

export const COMMUNICATION_RING_TIMEOUT_MS = 45_000;
const RING_FALLBACK_MS = 50_000;

interface CallEventPayload {
  call?: CommunicationCallView;
}

interface IncomingCallPayload extends CallEventPayload {
  iceServers?: CommunicationIceServer[];
}

interface CallSignalPayload {
  callId?: string;
  fromKey?: string;
  data?: unknown;
}

interface RemoteCallStatePayload {
  callId?: string;
  fromKey?: string;
  muted?: boolean;
  cameraOn?: boolean;
}

let ringTimer: ReturnType<typeof setTimeout> | null = null;
let negotiatingCallId: string | null = null;

function setState(partial: Partial<CommunicationCallUiState>): void {
  useCommunicationCallStore.setState(partial);
}

function currentState() {
  return useCommunicationCallStore.getState();
}

function clearRingTimer(): void {
  if (ringTimer) {
    clearTimeout(ringTimer);
    ringTimer = null;
  }
}

function resetCallState(extra?: {
  notice?: string | null;
  error?: string | null;
}): void {
  clearRingTimer();
  negotiatingCallId = null;
  cleanupCallMedia();
  useCommunicationCallStore.getState().reset();
  if (extra?.notice) setState({ notice: extra.notice });
  if (extra?.error) setState({ error: extra.error });
}

function armRingFallback(
  callId: string,
  kind: 'incoming' | 'outgoing',
): void {
  clearRingTimer();
  ringTimer = setTimeout(() => {
    ringTimer = null;
    const state = currentState();
    if (state.call?.id !== callId) return;
    if (kind === 'incoming' && state.status === 'incoming') {
      resetCallState({ notice: 'Missed call' });
    } else if (kind === 'outgoing' && state.status === 'outgoing') {
      resetCallState({ notice: 'No answer' });
    }
  }, RING_FALLBACK_MS);
}

function sendSignalFor(
  callId: string,
): (data: CommunicationSignalData) => void {
  return (data) => {
    void emitCommunicationAck('call:signal', { callId, data }, 6000).catch(
      () => undefined,
    );
  };
}

function emitCallState(
  callId: string,
  flags: { muted?: boolean; cameraOn?: boolean },
): void {
  emitCommunicationFireAndForget('call:state', { callId, ...flags });
}

function setupFailureKey(error: unknown): string {
  if (error instanceof Error && error.message === WEBRTC_UNAVAILABLE) {
    return 'Calls need the Projuktik School app build on this device.';
  }
  const message = error instanceof Error ? error.message : '';
  if (/permission|notallowed|denied|authorized/i.test(message)) {
    return 'Camera and microphone permissions are required for calls.';
  }
  return communicationErrorKey(error);
}

function handleSetupFailure(callId: string, error: unknown): void {
  if (currentState().call?.id !== callId) return;
  resetCallState({ error: setupFailureKey(error) });
  void emitCommunicationAck(
    'call:end',
    { callId, reason: 'SETUP_FAILED' },
    3000,
  ).catch(() => undefined);
}

function isSignalData(value: unknown): value is CommunicationSignalData {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  if (record.type === 'offer' || record.type === 'answer') {
    return typeof record.sdp === 'string' && record.sdp.length > 0;
  }
  if (record.type === 'candidate') {
    const candidate = record.candidate;
    return (
      Boolean(candidate) &&
      typeof candidate === 'object' &&
      typeof (candidate as Record<string, unknown>).candidate === 'string'
    );
  }
  return false;
}

async function startMediaForCall(
  call: CommunicationCallView,
  iceServers: CommunicationIceServer[],
): Promise<void> {
  const state = currentState();
  const generationCallId = call.id;
  activateCallMediaId(generationCallId);
  const result = await beginCallMedia({
    callId: call.id,
    kind: call.kind,
    isInitiator: call.direction === 'OUTBOUND',
    iceServers,
    muted: state.muted,
    cameraOn: state.cameraOn,
    sendSignal: sendSignalFor(call.id),
    onRemoteStream: (stream) => {
      if (currentState().call?.id !== call.id) return;
      setState({ remoteStream: stream });
    },
    onConnectionFailed: () => {
      const activeCall = currentState().call;
      if (!activeCall || activeCall.id !== call.id) return;
      resetCallState({ error: 'Call connection failed. Please try again.' });
      void emitCommunicationAck(
        'call:end',
        { callId: activeCall.id, reason: 'CONNECTION_FAILED' },
        3000,
      ).catch(() => undefined);
    },
  });
  if (!result || currentState().call?.id !== call.id) return;
  setState({
    status: 'active',
    localStream: result,
    remoteStream: null,
  });
}

export function handleIncomingCallEvent(payload: unknown): void {
  const event = payload as IncomingCallPayload | null;
  const call = event?.call;
  if (!call?.id) return;
  // Never ring the caller's own phone on outbound or echoed self-call events.
  if (isSelfInitiatedCall(call, currentCallUserProvider())) return;
  const state = currentState();
  if (state.status === 'incoming' && state.call?.id === call.id) return;
  if (state.status !== 'idle') {
    void emitCommunicationAck('call:reject', { callId: call.id }, 5000).catch(
      () => undefined,
    );
    return;
  }
  setState({
    status: 'incoming',
    call,
    iceServers: event?.iceServers ?? [],
    localStream: null,
    remoteStream: null,
    muted: false,
    speakerOn: false,
    cameraOn: call.kind === 'VIDEO',
    remoteMuted: false,
    remoteCameraOn: true,
    connectedAt: null,
    error: null,
    notice: null,
  });
  startIncomingRingtone();
  armRingFallback(call.id, 'incoming');
}

export function handleAcceptedCallEvent(payload: unknown): void {
  const event = payload as CallEventPayload | null;
  const call = event?.call;
  if (!call?.id) return;
  const state = currentState();
  if (!state.call || state.call.id !== call.id) return;
  if (negotiatingCallId === call.id) return;
  negotiatingCallId = call.id;
  clearRingTimer();
  stopRingtone();
  stopRingback();
  const answeredAt = call.answeredAt
    ? new Date(call.answeredAt).getTime()
    : Date.now();
  setState({
    status: 'connecting',
    call,
    connectedAt: Number.isFinite(answeredAt) ? answeredAt : Date.now(),
    error: null,
  });
  void startMediaForCall(call, state.iceServers).catch((error) => {
    if (currentState().call?.id === call.id) {
      handleSetupFailure(call.id, error);
    }
  });
}

export function handleRejectedCallEvent(payload: unknown): void {
  const event = payload as CallEventPayload | null;
  const call = event?.call;
  const state = currentState();
  if (!call?.id || !state.call || state.call.id !== call.id) return;
  const notice =
    state.status === 'outgoing'
      ? 'Call declined'
      : state.status === 'incoming'
        ? 'Missed call'
        : 'Call ended';
  resetCallState({ notice });
}

export function handleEndedCallEvent(payload: unknown): void {
  const event = payload as CallEventPayload | null;
  const call = event?.call;
  const state = currentState();
  if (!call?.id || !state.call || state.call.id !== call.id) return;
  let notice: string | null = 'Call ended';
  if (state.status === 'outgoing') {
    notice =
      call.status === 'MISSED'
        ? 'No answer'
        : call.status === 'CANCELLED'
          ? 'Call cancelled'
          : 'Call ended';
  } else if (state.status === 'incoming') {
    notice = 'Missed call';
  } else if (call.status === 'ENDED' || call.status === 'CANCELLED') {
    notice = 'Call ended';
  }
  resetCallState({ notice });
}

export function handleCallSignalEvent(payload: unknown): void {
  const event = payload as CallSignalPayload | null;
  const state = currentState();
  if (
    !event?.callId ||
    !state.call ||
    event.callId !== state.call.id ||
    !isSignalData(event.data)
  ) {
    return;
  }
  handleIncomingMediaSignal(
    event.callId,
    event.data,
    sendSignalFor(event.callId),
  );
}

export function handleRemoteCallStateEvent(payload: unknown): void {
  const event = payload as RemoteCallStatePayload | null;
  const state = currentState();
  if (!event?.callId || state.call?.id !== event.callId) return;
  setState({
    ...(typeof event.muted === 'boolean' ? { remoteMuted: event.muted } : {}),
    ...(typeof event.cameraOn === 'boolean'
      ? { remoteCameraOn: event.cameraOn }
      : {}),
  });
}

export function handleCallSocketDisconnected(): void {
  if (currentState().status === 'idle') return;
  resetCallState({
    notice: 'Call ended because the connection was lost.',
  });
}

export async function startOutgoingCall(
  conversationId: string,
  kind: CommunicationCallKind,
): Promise<void> {
  if (currentState().status !== 'idle') {
    setState({ error: 'You are already in a call' });
    return;
  }
  try {
    const ack = (await emitCommunicationAck(
      'call:initiate',
      { conversationId, kind },
      12_000,
    )) as CommunicationSocketAck & {
      call?: CommunicationCallView;
      iceServers?: CommunicationIceServer[];
    };
    if (!ack.ok || !ack.call) {
      setState({
        error: communicationErrorKey({
          errorCode: ack.errorCode,
          errorParams: ack.errorParams,
          message: ack.message,
        }),
      });
      return;
    }
    setState({
      status: 'outgoing',
      call: ack.call,
      iceServers: Array.isArray(ack.iceServers) ? ack.iceServers : [],
      localStream: null,
      remoteStream: null,
      muted: false,
      speakerOn: kind === 'VIDEO',
      cameraOn: kind === 'VIDEO',
      remoteMuted: false,
      remoteCameraOn: true,
      connectedAt: null,
      error: null,
      notice: null,
    });
    startOutgoingRingback(kind);
    armRingFallback(ack.call.id, 'outgoing');
  } catch (error) {
    setState({ error: communicationErrorKey(error) });
  }
}

export async function acceptIncomingCall(): Promise<void> {
  const state = currentState();
  const call = state.call;
  if (!call || state.status !== 'incoming') return;
  try {
    const ack = (await emitCommunicationAck(
      'call:accept',
      { callId: call.id },
      10_000,
    )) as CommunicationSocketAck & { call?: CommunicationCallView };
    if (!ack.ok || !ack.call) {
      resetCallState({
        error: communicationErrorKey({
          errorCode: ack.errorCode,
          errorParams: ack.errorParams,
          message: ack.message,
        }),
      });
      return;
    }
    handleAcceptedCallEvent({ call: ack.call });
  } catch (error) {
    resetCallState({ error: communicationErrorKey(error) });
  }
}

export async function rejectIncomingCall(): Promise<void> {
  const state = currentState();
  const call = state.call;
  if (!call || state.status !== 'incoming') return;
  try {
    const ack = await emitCommunicationAck('call:reject', {
      callId: call.id,
    });
    if (!ack.ok) {
      resetCallState({
        error: communicationErrorKey({
          errorCode: ack.errorCode,
          errorParams: ack.errorParams,
          message: ack.message,
        }),
      });
      return;
    }
    resetCallState();
  } catch (error) {
    resetCallState({ error: communicationErrorKey(error) });
  }
}

export function endActiveCall(reason = 'HANGUP'): void {
  const call = currentState().call;
  resetCallState();
  if (call) {
    void emitCommunicationAck(
      'call:end',
      { callId: call.id, reason },
      4000,
    ).catch(() => undefined);
  }
}

export function toggleCallMute(): void {
  const state = currentState();
  if (!state.call || state.status !== 'active') return;
  const next = !state.muted;
  setLocalMuted(next);
  setState({ muted: next });
  emitCallState(state.call.id, { muted: next });
}

export function toggleCallSpeaker(): void {
  const state = currentState();
  if (!state.call) return;
  const next = !state.speakerOn;
  setSpeakerAudio(next);
  setState({ speakerOn: next });
}

export function toggleCallCamera(): void {
  const state = currentState();
  if (!state.call || state.status !== 'active' || state.call.kind !== 'VIDEO') {
    return;
  }
  const next = !state.cameraOn;
  setLocalCameraEnabled(next);
  setState({ cameraOn: next });
  emitCallState(state.call.id, { cameraOn: next });
}

export function switchCallCamera(): void {
  const state = currentState();
  if (!state.call || state.call.kind !== 'VIDEO') return;
  switchLocalCamera();
}

export function resetCommunicationCall(): void {
  resetCallState();
}

export function getCommunicationCallStatus(): CommunicationCallUiStatus {
  return currentState().status;
}
