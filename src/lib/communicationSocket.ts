import { io, type Socket } from 'socket.io-client';
import { FULL_BASE_API_URL } from '@/config/config';
import { ensureFreshAccessToken } from '@/lib/apiClient';

export interface CommunicationSocketAck<T = unknown> {
  ok: boolean;
  errorCode?: string;
  errorParams?: Record<string, unknown>;
  message?: string;
  [key: string]: unknown;
  data?: T;
}

export class CommunicationSocketOfflineError extends Error {
  constructor() {
    super('Communication connection is offline.');
    this.name = 'CommunicationSocketOfflineError';
  }
}

let activeSocket: Socket | null = null;

function resolveSocketOrigin(): string {
  try {
    return new URL(FULL_BASE_API_URL).origin;
  } catch {
    return FULL_BASE_API_URL.replace(/\/api(\/v\d+)?$/i, '');
  }
}

/** Exposes the shared socket to screens that only need to listen/emit. */
export function getCommunicationSocket(): Socket | null {
  return activeSocket;
}

export function isCommunicationSocketConnected(): boolean {
  return Boolean(activeSocket?.connected);
}

/**
 * Builds the authenticated `/communication` socket but leaves connection to
 * the realtime runtime so listeners are attached before the first handshake.
 * The auth callback resolves the current access token on every (re)connect.
 */
export function createCommunicationSocket(): Socket {
  disconnectCommunicationSocket();
  const socket = io(`${resolveSocketOrigin()}/communication`, {
    autoConnect: false,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1200,
    reconnectionDelayMax: 8000,
    timeout: 12_000,
    auth: (cb) => {
      void ensureFreshAccessToken()
        .then((token) => cb({ token: token ?? '' }))
        .catch(() => cb({ token: '' }));
    },
  });
  activeSocket = socket;
  return socket;
}

export function connectCommunicationSocket(): void {
  activeSocket?.connect();
}

export function disconnectCommunicationSocket(): void {
  if (!activeSocket) return;
  const socket = activeSocket;
  activeSocket = null;
  socket.removeAllListeners();
  socket.io.removeAllListeners();
  socket.disconnect();
}

/**
 * Emits a Socket.IO event expecting a server ack. Rejects when the socket is
 * offline or the ack does not arrive before the timeout so callers can fall
 * back to REST or surface a clear error.
 */
export function emitCommunicationAck<T = Record<string, unknown>>(
  event: string,
  payload: unknown,
  timeoutMs = 8000,
): Promise<CommunicationSocketAck<T>> {
  const socket = activeSocket;
  if (!socket?.connected) {
    return Promise.reject(new CommunicationSocketOfflineError());
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Request timed out.'));
    }, timeoutMs);
    socket.emit(
      event,
      payload,
      (ack: CommunicationSocketAck<T> | undefined) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!ack || typeof ack !== 'object') {
          reject(new Error('Invalid server response.'));
          return;
        }
        resolve(ack);
      },
    );
  });
}

/** Best-effort emit used for non-critical signaling/state updates. */
export function emitCommunicationFireAndForget(
  event: string,
  payload: unknown,
): void {
  const socket = activeSocket;
  if (!socket?.connected) return;
  socket.emit(event, payload);
}
