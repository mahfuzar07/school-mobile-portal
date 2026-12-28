import {
  connectCommunicationSocket,
  createCommunicationSocket,
  disconnectCommunicationSocket,
  getCommunicationSocket,
} from './communicationSocket';
import { communicationEvents } from './communicationEvents';
import {
  handleAcceptedCallEvent,
  handleCallSignalEvent,
  handleCallSocketDisconnected,
  handleEndedCallEvent,
  handleIncomingCallEvent,
  handleRejectedCallEvent,
  handleRemoteCallStateEvent,
  resetCommunicationCall,
} from './communicationCallManager';
import { useCommunicationPresenceStore } from '@/stores/useCommunicationPresenceStore';
import type {
  CommunicationMessageView,
  CommunicationSeenReceipt,
  CommunicationTypingEvent,
} from '@/types/communication';

let started = false;

interface PresencePayload {
  actorKey: string;
  online: boolean;
  lastSeenAt: string | null;
}

/**
 * Connects the shared `/communication` socket and fans events out to screens
 * (via the client event bus), the presence store and the WebRTC call manager.
 */
export function startCommunicationRealtime(): void {
  if (started) return;
  started = true;
  const socket = createCommunicationSocket();

  socket.on('connect', () => {
    communicationEvents.emit('socket:connected');
  });

  socket.on('disconnect', () => {
    communicationEvents.emit('socket:disconnected');
    handleCallSocketDisconnected();
  });

  socket.on('connect_error', (error: Error) => {
    communicationEvents.emit('socket:error', error?.message ?? 'Connection failed.');
  });

  socket.on('chat:message', (message: CommunicationMessageView) => {
    communicationEvents.emit('chat:message', message);
    communicationEvents.emit('conversations:changed');
  });

  socket.on('chat:message:updated', (message: CommunicationMessageView) => {
    communicationEvents.emit('chat:message:updated', message);
  });

  socket.on('chat:typing', (event: CommunicationTypingEvent) => {
    communicationEvents.emit('chat:typing', event);
  });

  socket.on('group:updated', (payload: unknown) => {
    communicationEvents.emit('group:updated', payload);
    communicationEvents.emit('conversations:changed');
  });

  socket.on('chat:seen', (receipt: CommunicationSeenReceipt) => {
    communicationEvents.emit('chat:seen', receipt);
    communicationEvents.emit('conversations:changed');
  });

  socket.on('notification:new', (payload: unknown) => {
    communicationEvents.emit('notification:new', payload);
  });

  socket.on('notification:read', (payload: unknown) => {
    communicationEvents.emit('notification:read', payload);
  });

  socket.on('transport:location', (payload: unknown) => {
    communicationEvents.emit('transport:location', payload);
  });

  socket.on('presence:update', (payload: PresencePayload) => {
    if (!payload?.actorKey) return;
    useCommunicationPresenceStore.getState().setPresence(payload);
    communicationEvents.emit('presence:update', payload);
  });

  socket.on('call:incoming', (payload: unknown) => {
    handleIncomingCallEvent(payload);
    communicationEvents.emit('call:update');
  });
  socket.on('call:accepted', (payload: unknown) => {
    handleAcceptedCallEvent(payload);
    communicationEvents.emit('call:update');
  });
  socket.on('call:rejected', (payload: unknown) => {
    handleRejectedCallEvent(payload);
    communicationEvents.emit('call:update');
  });
  socket.on('call:ended', (payload: unknown) => {
    handleEndedCallEvent(payload);
    communicationEvents.emit('call:update');
  });
  socket.on('call:signal', (payload: unknown) => {
    handleCallSignalEvent(payload);
  });
  socket.on('call:state', (payload: unknown) => {
    handleRemoteCallStateEvent(payload);
  });

  connectCommunicationSocket();
}

export function stopCommunicationRealtime(): void {
  started = false;
  disconnectCommunicationSocket();
}

/** Reconnects an existing runtime (or starts it) after foreground resume. */
export function ensureCommunicationRealtimeConnected(): void {
  if (!started) {
    startCommunicationRealtime();
    return;
  }
  const socket = getCommunicationSocket();
  if (!socket) {
    started = false;
    startCommunicationRealtime();
    return;
  }
  if (!socket.connected && !socket.active) {
    socket.connect();
  }
}

/** Clears session-scoped call/socket/presence state on logout/expiry. */
export function resetCommunicationClient(): void {
  stopCommunicationRealtime();
  resetCommunicationCall();
  useCommunicationPresenceStore.getState().reset();
}
