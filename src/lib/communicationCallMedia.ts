import { Platform } from 'react-native';
import type {
  CommunicationCallKind,
  CommunicationIceServer,
} from '@/types/communication';

declare const require: (id: string) => unknown;

type WebrtcModule = typeof import('react-native-webrtc');
type MediaStreamInstance = import('react-native-webrtc').MediaStream;
type PeerConnectionInstance = import('react-native-webrtc').RTCPeerConnection;
type InCallManagerInstance =
  typeof import('react-native-incall-manager').default;

const WEBRTC_UNAVAILABLE = 'WEBRTC_UNAVAILABLE';

export interface SerializedIceCandidate {
  candidate: string;
  sdpMLineIndex?: number | null;
  sdpMid?: string | null;
}

export type CommunicationSignalData =
  | { type: 'offer'; sdp: string }
  | { type: 'answer'; sdp: string }
  | { type: 'candidate'; candidate: SerializedIceCandidate };

export interface BeginCallMediaParams {
  callId: string;
  kind: CommunicationCallKind;
  isInitiator: boolean;
  iceServers: CommunicationIceServer[];
  muted: boolean;
  cameraOn: boolean;
  sendSignal: (data: CommunicationSignalData) => void;
  onRemoteStream: (stream: MediaStreamInstance) => void;
  onConnectionFailed: () => void;
}

let webrtcModule: WebrtcModule | null = null;
let webrtcFailed = false;
let inCallLoaded = false;
let inCallManager: InCallManagerInstance | null = null;

let peerConnection: PeerConnectionInstance | null = null;
let localStream: MediaStreamInstance | null = null;
let isInitiator = false;
let remoteDescriptionSet = false;
let pendingSignals: CommunicationSignalData[] = [];
let pendingCandidates: SerializedIceCandidate[] = [];
let callGeneration = 0;
let activeCallId: string | null = null;
let signalChain: Promise<void> = Promise.resolve();
let audioSessionActive = false;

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

export function stopRingtone(): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.stopRingtone();
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

export function stopRingback(): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.stopRingback();
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

export function startIncomingRingtone(): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    inCall.startRingtone('_DEFAULT_', [0, 800, 800], 'default', 45);
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

export function startOutgoingRingback(kind: CommunicationCallKind = 'VOICE'): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    if (!audioSessionActive) {
      inCall.start({
        media: kind === 'VIDEO' ? 'video' : 'audio',
        auto: true,
      });
      audioSessionActive = true;
    }
    inCall.setKeepScreenOn(true);
    inCall.setSpeakerphoneOn(kind === 'VIDEO');
    // Android maps '_DEFAULT_' to Settings.System.DEFAULT_RINGTONE_URI (the loud
    // incoming ringtone!), whereas '_DTMF_' uses ToneGenerator.RINGBACK in the
    // call audio stream. On iOS, InCallManager rewrites '_DTMF_' back to
    // '_DEFAULT_', so leave ringback silent on iOS.
    if (Platform.OS === 'android') {
      inCall.startRingback('_DTMF_');
    }
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

function startCallAudio(kind: CommunicationCallKind): void {
  const inCall = getInCall();
  if (!inCall) return;
  try {
    if (!audioSessionActive) {
      inCall.start({
        media: kind === 'VIDEO' ? 'video' : 'audio',
        auto: true,
      });
      audioSessionActive = true;
    }
    inCall.setKeepScreenOn(true);
    inCall.setSpeakerphoneOn(kind === 'VIDEO');
  } catch {
    // Native audio module may be unavailable in Expo Go.
  }
}

function stopCallAudio(): void {
  audioSessionActive = false;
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

export function setSpeakerAudio(on: boolean): void {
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

/** Releases the peer connection, streams, audio session and queued signals. */
export function cleanupCallMedia(): void {
  callGeneration += 1;
  activeCallId = null;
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
  isInitiator = false;
  remoteDescriptionSet = false;
  pendingSignals = [];
  pendingCandidates = [];
  signalChain = Promise.resolve();
}

function mapIceServers(servers: CommunicationIceServer[]): Array<{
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

export function setLocalMuted(muted: boolean): void {
  if (!localStream) return;
  for (const track of localStream.getAudioTracks()) {
    track.enabled = !muted;
  }
}

export function setLocalCameraEnabled(enabled: boolean): void {
  if (!localStream) return;
  for (const track of localStream.getVideoTracks()) {
    track.enabled = enabled;
  }
}

export function switchLocalCamera(): void {
  if (!localStream) return;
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
  sendSignal: (data: CommunicationSignalData) => void,
): Promise<void> {
  const peer = peerConnection;
  if (!peer || generation !== callGeneration || activeCallId !== callId) {
    return;
  }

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
      sendSignal({ type: 'answer', sdp: answerSdp });
    }
  }
}

/**
 * Opens the local media stream and RTCPeerConnection for a negotiated call.
 * Returns null when the call was cancelled while permissions/media opened.
 */
export async function beginCallMedia(
  params: BeginCallMediaParams,
): Promise<MediaStreamInstance | null> {
  const generation = callGeneration;
  const mod = loadWebrtc();
  const stream = await mod.mediaDevices.getUserMedia({
    audio: true,
    video:
      params.kind === 'VIDEO'
        ? { facingMode: 'user', width: 640, height: 480, frameRate: 24 }
        : false,
  });
  if (generation !== callGeneration || activeCallId !== params.callId) {
    try {
      stream.getTracks().forEach((track) => track.stop());
      stream.release();
    } catch {
      // Ignore cleanup for a call that ended while media was opening.
    }
    return null;
  }

  localStream = stream;
  isInitiator = params.isInitiator;
  remoteDescriptionSet = false;
  pendingCandidates = [];
  applyTrackFlags(stream, params.muted, params.cameraOn);

  const peer = new mod.RTCPeerConnection({
    iceServers: mapIceServers(params.iceServers),
  });
  peerConnection = peer;
  peer.onicecandidate = (rawEvent: unknown) => {
    const event = rawEvent as {
      candidate?: {
        toJSON?: () => SerializedIceCandidate;
        candidate?: string;
        sdpMLineIndex?: number | null;
        sdpMid?: string | null;
      } | null;
    } | null;
    if (!event?.candidate) return;
    const serialized =
      typeof event.candidate.toJSON === 'function'
        ? event.candidate.toJSON()
        : (event.candidate as SerializedIceCandidate);
    if (!serialized?.candidate) return;
    params.sendSignal({
      type: 'candidate',
      candidate: {
        candidate: serialized.candidate,
        sdpMLineIndex: serialized.sdpMLineIndex ?? null,
        sdpMid: serialized.sdpMid ?? null,
      },
    });
  };
  peer.ontrack = (rawEvent: unknown) => {
    const event = rawEvent as { streams?: MediaStreamInstance[] } | null;
    const incoming = event?.streams?.[0];
    if (!incoming || generation !== callGeneration) return;
    params.onRemoteStream(incoming);
  };
  peer.onconnectionstatechange = () => {
    if (peerConnection !== peer || generation !== callGeneration) return;
    if (peer.connectionState === 'failed') {
      params.onConnectionFailed();
    }
  };

  for (const track of stream.getTracks()) {
    peer.addTrack(track, stream);
  }

  stopRingtone();
  stopRingback();
  startCallAudio(params.kind);

  const queued = pendingSignals.splice(0);
  for (const signal of queued) {
    enqueueSignal(params, generation, signal);
  }

  if (isInitiator) {
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    const offerSdp =
      (offer as { sdp?: string } | null)?.sdp ??
      peer.localDescription?.sdp ??
      '';
    if (offerSdp && generation === callGeneration) {
      params.sendSignal({ type: 'offer', sdp: offerSdp });
    }
  }
  return stream;
}

let signalSender: ((data: CommunicationSignalData) => void) | null = null;

function enqueueSignal(
  params: BeginCallMediaParams,
  generation: number,
  data: CommunicationSignalData,
): void {
  signalChain = signalChain
    .then(() =>
      applySignal(params.callId, data, generation, params.sendSignal),
    )
    .catch(() => undefined);
}

/**
 * Routes an inbound offer/answer/candidate from the signaling socket. Signals
 * that arrive before peer/media setup are queued (bounded) and replayed.
 */
export function handleIncomingMediaSignal(
  callId: string,
  data: CommunicationSignalData,
  sendSignal?: (data: CommunicationSignalData) => void,
): void {
  signalSender = sendSignal ?? signalSender;
  if (activeCallId !== null && activeCallId !== callId) return;
  if (!peerConnection) {
    if (pendingSignals.length < 50) pendingSignals.push(data);
    return;
  }
  if (!signalSender) return;
  signalChain = signalChain
    .then(() => applySignal(callId, data, callGeneration, signalSender!))
    .catch(() => undefined);
}

export function activateCallMediaId(callId: string): void {
  activeCallId = callId;
}

export { WEBRTC_UNAVAILABLE };
