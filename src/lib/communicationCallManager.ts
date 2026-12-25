import {
  emitCommunicationAck,
  emitCommunicationFireAndForget,
} from './communicationSocket';
import { communicationErrorKey } from './communication-helpers';
import {
  useCommunicationCallStore,
  type CommunicationCallUiStatus,
} from '@/stores/useCommunicationCallStore';
import type {
  CommunicationCallKind,
  CommunicationCallView,
  CommunicationIceServer,
} from '@/types/communication';

declare const require: (id: string) => unknown;

type WebrtcModule = typeof import('react-native-webrtc');
type MediaStreamInstance = import('react-native-webrtc').MediaStream;
type PeerConnectionInstance = import('react-native-webrtc').RTCPeerConnection;
type InCallManagerInstance =
  typeof import('react-native-incall-manager').default;

const WEBRTC_UNAVAILABLE = 'WEBRTC_UNAVAILABLE';
const RING_FALLBACK_MS = 50_000;
export const COMMUNICATION_RING_TIMEOUT_MS = 45_000;

export interface SerializedIceCandidate {
  candidate: string;
  sdpMLineIndex?: number | null;
  sdpMid?: string | null;
}

export type CommunicationSignalData =
  | { type: 'offer'; sdp: string }
  | { type: 'answer'; sdp: string }
  | { type: 'candidate'; candidate: SerializedIceCandidate };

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

let webrtcModule: WebrtcModule | null = null;
let webrtcFailed = false;
let inCallLoaded = false;
let inCallManager: InCallManagerInstance | null = null;

function loadWebrtc(): WebrtcModule {
  if (webrtcModule) return webrtcModule;
  if (webrtcFailed) throw new Error(WEBRTC_UNAVAILABLE);
  try {
    webrtcModule = require('react-native-webrtc') as WebrtcModule;
    return webrtcModule;
  } catch {
    webrtcFailed = true;
    throw new Error(WEBRTC_UNAVAILABLE);
  }
}

/** Used by the call UI to render RTCView only when the native module exists. */
export function getWebrtcModuleOrNull(): WebrtcModule | null {
  try {
    return loadWebrtc();
  } catch {
    return null;
  }
}

function getInCall(): InCallManagerInstance | null {
  if (inCallLoaded) return inCallManager;
  inCallLoaded = true;
  try {
    const loaded = require('react-native-incall-manager') as
      | { default?: InCallManagerInstance }
      | InCallManagerInstance;
    inCallManager =
      (loaded as { default?: InCallManagerInstance }).default ??
      (loaded as InCallManagerInstance);
  } catch {
    inCallManager = null;
  }
  return inCallManager;
}

let peerConnection: PeerConnectionInstance | null = null;
let localStream: MediaStreamInstance | null = null;
let remoteStream: MediaStreamInstance | null = null;
let isInitiator = false;
let remoteDescriptionSet = false;
let pendingSignals: CommunicationSignalData[] = [];
let pendingCandidates: SerializedIceCandidate[] = [];
let negotiatingCallId: string | null = null;
let callGeneration = 0;
let ringTimer: ReturnType<typeof setTimeout> | null = null;
let signalChain: Promise<void> = Promise.resolve();

function setState(
  partial: Parameters<
    typeof useCommunicationCallStore.setState
  >[0],
): void {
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

function stopRingtone(): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.stopRingtone();
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

function stopRingback(): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.stopRingback();
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

function startIncomingRingtone(): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.startRingtone('_DEFAULT_', [0, 800, 800], 'default', 45);
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

function startOutgoingRingback(): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.startRingback('_DEFAULT_');
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

function startCallAudio(kind: CommunicationCallKind): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.start({
      media: kind === 'VIDEO' ? 'video' : 'audio',
      auto: true,
    });
    inCall.setKeepScreenOn(true);
    inCall.setSpeakerphoneOn(kind === 'VIDEO');
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

function stopCallAudio(): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.stopRingtone();
  } catch {
    // Ignore native audio cleanup failures.
  }
  try {
    inCall.stopRingback();
  } catch {
    // Ignore native audio cleanup failures.
  }
  try {
    inCall.stopProximitySensor();
  } catch {
    // Ignore native audio cleanup failures.
  }
  try {
    inCall.setKeepScreenOn(false);
  } catch {
    // Ignore native audio cleanup failures.
  }
  try {
    inCall.stop();
  } catch {
    // Ignore native audio cleanup failures.
  }
  try {
    inCall.turnScreenOn();
  } catch {
    // Ignore native audio cleanup failures.
  }
}

function setSpeakerAudio(on: boolean): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.setSpeakerphoneOn(on);
  } catch {
    try {
      inCall.setForceSpeakerphoneOn(on);
    } catch {
      // Ignore native audio failures; UI state still reflects the toggle.
    }
  }
}

function cleanupMedia(): void {
  callGeneration += 1;
  clearRingTimer();
  negotiatingCallId = null;
  stopCallAudio();
  if (peerConnection) {
    const peer = peerConnection;
    peerConnection = null;
    try {
      peer.onicecandidate = null;
      peer.ontrack = null;
      peer.onconnectionstatechange = null;
      peer.close();
    } catch {
      // Ignore close errors after a dropped connection.
    }
  }
  if (localStream) {
    const stream = localStream;
    localStream = null;
    try {
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      // Ignore track cleanup errors.
    }
    try {
      stream.release();
    } catch {
      // Ignore release errors.
    }
  }
  remoteStream = null;
  isInitiator = false;
  remoteDescriptionSet = false;
  pendingSignals = [];
  pendingCandidates = [];
  signalChain = Promise.resolve();
}

function resetCallState(extra?: {
  notice?: string | null;
  error?: string | null;
}): void {
  cleanupMedia();
  useCommunicationCallStore.getState().reset();
  if (extra?.notice) setState({ notice: extra.notice });
  if (extra?.error) setState({ error: extra.error });
}

function mapIceServers(
  servers: CommunicationIceServer[],
): Array<{
  urls: string | string[];
  username?: string;
  credential?: string;
}> {
  return servers.map((server) => ({
    urls: server.urls,
    ...(server.username ? { username: server.username } : {}),
    ...(server.credential ? { credential: server.credential } : {}),
  }));
}

function sendSignal(callId: string, data: CommunicationSignalData): void {
  void emitCommunicationAck('call:signal', { callId, data }, 6000).catch(
    () => undefined,
  );
}

function emitCallState(
  callId: string,
  flags: { muted?: boolean; cameraOn?: boolean },
): void {
  emitCommunicationFireAndForget('call:state', {
    callId,
    ...flags,
  });
}

function applyTrackFlags(
  stream: MediaStreamInstance,
  muted: boolean,
  cameraOn: boolean,
): void {
  for (const track of stream.getAudioTracks()) {
    track.enabled = !muted;
  }
  for (const track of stream.getVideoTracks()) {
    track.enabled = cameraOn;
  }
}

async function addRemoteCandidate(
  candidate: SerializedIceCandidate,
): Promise<void> {
  const peer = peerConnection;
  if (!peer) return;
  const mod = loadWebrtc();
  try {
    await peer.addIceCandidate(
      new mod.RTCIceCandidate({
        candidate: candidate.candidate,
        sdpMLineIndex: candidate.sdpMLineIndex ?? 0,
        sdpMid: candidate.sdpMid ?? '0',
      }),
    );
  } catch {
    // An invalid/late ICE candidate should not tear down an active call.
  }
}

async function flushPendingCandidates(): Promise<void> {
  const queued = pendingCandidates.splice(0);
  for (const candidate of queued) {
    await addRemoteCandidate(candidate);
  }
}

async function applySignal(
  callId: string,
  data: CommunicationSignalData,
  generation: number,
): Promise<void> {
  const peer = peerConnection;
  if (!peer || generation !== callGeneration) return;
  if (currentState().call?.id !== callId) return;

  if (data.type === 'candidate') {
    if (!remoteDescriptionSet) {
      pendingCandidates.push(data.candidate);
      return;
    }
    await addRemoteCandidate(data.candidate);
    return;
  }

  if (data.type === 'answer') {
    if (!isInitiator || remoteDescriptionSet) return;
    const mod = loadWebrtc();
    await peer.setRemoteDescription(
      new mod.RTCSessionDescription({ type: 'answer', sdp: data.sdp }),
    );
    remoteDescriptionSet = true;
    await flushPendingCandidates();
    return;
  }

  if (data.type === 'offer') {
    if (isInitiator || remoteDescriptionSet) return;
    const mod = loadWebrtc();
    await peer.setRemoteDescription(
      new mod.RTCSessionDescription({ type: 'offer', sdp: data.sdp }),
    );
    remoteDescriptionSet = true;
    await flushPendingCandidates();
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);
    const answerSdp =
      (answer as { sdp?: string } | null)?.sdp ??
      peer.localDescription?.sdp ??
      '';
    if (answerSdp) {
      sendSignal(callId, { type: 'answer', sdp: answerSdp });
    }
  }
}

function enqueueSignal(
  callId: string,
  data: CommunicationSignalData,
  generation: number,
): void {
  signalChain = signalChain
    .then(() => applySignal(callId, data, generation))
    .catch(() => undefined);
}

async function beginWebRtc(
  call: CommunicationCallView,
  iceServers: CommunicationIceServer[],
): Promise<void> {
  const generation = callGeneration;
  const mod = loadWebrtc();
  const store = currentState();
  const stream = await mod.mediaDevices.getUserMedia({
    audio: true,
    video:
      call.kind === 'VIDEO'
        ? { facingMode: 'user', width: 640, height: 480, frameRate: 24 }
        : false,
  });
  if (generation !== callGeneration || currentState().call?.id !== call.id) {
    try {
      stream.getTracks().forEach((track) => track.stop());
      stream.release();
    } catch {
      // Ignore cleanup for a call that ended while media was opening.
    }
    return;
  }

  localStream = stream;
  isInitiator = call.direction === 'OUTBOUND';
  remoteDescriptionSet = false;
  pendingCandidates = [];
  applyTrackFlags(stream, store.muted, store.cameraOn);

  const peer = new mod.RTCPeerConnection({
    iceServers: mapIceServers(iceServers),
  });
  peerConnection = peer;
  peer.onicecandidate = (event: {
    candidate?: {
      toJSON?: () => SerializedIceCandidate;
      candidate?: string;
      sdpMLineIndex?: number | null;
      sdpMid?: string | null;
    } | null;
  }) => {
    if (!event?.candidate) return;
    const serialized =
      typeof event.candidate.toJSON === 'function'
        ? event.candidate.toJSON()
        : (event.candidate as SerializedIceCandidate);
    if (!serialized?.candidate) return;
    sendSignal(call.id, {
      type: 'candidate',
      candidate: {
        candidate: serialized.candidate,
        sdpMLineIndex: serialized.sdpMLineIndex ?? null,
        sdpMid: serialized.sdpMid ?? null,
      },
    });
  };
  peer.ontrack = (event: { streams?: MediaStreamInstance[] }) => {
    const incoming = event?.streams?.[0];
    if (!incoming || generation !== callGeneration) return;
    remoteStream = incoming;
    setState({ remoteStream: incoming });
  };
  peer.onconnectionstatechange = () => {
    if (peerConnection !== peer || generation !== callGeneration) return;
    if (peer.connectionState === 'failed') {
      const activeCall = currentState().call;
      if (!activeCall) return;
      resetCallState({ error: 'Call connection failed. Please try again.' });
      void emitCommunicationAck(
        'call:end',
        { callId: activeCall.id, reason: 'CONNECTION_FAILED' },
        3000,
      ).catch(() => undefined);
    }
  };

  for (const track of stream.getTracks()) {
    peer.addTrack(track, stream);
  }

  stopRingtone();
  stopRingback();
  startCallAudio(call.kind);
  setState({
    status: 'active',
    localStream: stream,
    remoteStream: null,
  });

  const queued = pendingSignals.splice(0);
  for (const signal of queued) {
    enqueueSignal(call.id, signal, generation);
  }

  if (isInitiator) {
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    const offerSdp =
      (offer as { sdp?: string } | null)?.sdp ??
      peer.localDescription?.sdp ??
      '';
    if (offerSdp) {
      sendSignal(call.id, { type: 'offer', sdp: offerSdp });
    }
  }
}

function setupFailureKey(error: unknown): string {
  if (error instanceof Error && error.message === WEBRTC_UNAVAILABLE) {
    return 'Calls need the EduCore development build on this device.';
  }
  const message = error instanceof Error ? error.message : '';
  if (/permission|notallowed|denied|authorized/i.test(message)) {
    return 'Camera and microphone permissions are required for calls.';
  }
  return communicationErrorKey(error);
}

function handleSetupFailure(
  callId: string,
  error: unknown,
): void {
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

export function handleIncomingCallEvent(payload: unknown): void {
  const event = payload as IncomingCallPayload | null;
  const call = event?.call;
  if (!call?.id) return;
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

function handleAcceptedCallEvent(payload: unknown): void {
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
  const generation = callGeneration;
  void beginWebRtc(call, state.iceServers).catch((error) => {
    if (generation === callGeneration) {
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
  if (!peerConnection) {
    if (pendingSignals.length < 50) pendingSignals.push(event.data);
    return;
  }
  enqueueSignal(event.callId, event.data, callGeneration);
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
    const ack = await emitCommunicationAck<{
      call?: CommunicationCallView;
      iceServers?: CommunicationIceServer[];
    }>('call:initiate', { conversationId, kind }, 12_000);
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
    startOutgoingRingback();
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
    const ack = await emitCommunicationAck<{
      call?: CommunicationCallView;
    }>('call:accept', { callId: call.id }, 10_000);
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
  if (localStream) {
    for (const track of localStream.getAudioTracks()) {
      track.enabled = !next;
    }
  }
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
  if (localStream) {
    for (const track of localStream.getVideoTracks()) {
      track.enabled = next;
    }
  }
  setState({ cameraOn: next });
  emitCallState(state.call.id, { cameraOn: next });
}

export function switchCallCamera(): void {
  const state = currentState();
  if (!state.call || state.call.kind !== 'VIDEO' || !localStream) return;
  for (const track of localStream.getVideoTracks()) {
    const switchFn = (track as unknown as { _switchCamera?: () => void })
      ._switchCamera;
    if (typeof switchFn === 'function') {
      try {
        switchFn.call(track);
      } catch {
        // Some cameras/devices do not support switching.
      }
    }
  }
}

export function resetCommunicationCall(): void {
  resetCallState();
}

export function getCommunicationCallStatus(): CommunicationCallUiStatus {
  return currentState().status;
}
