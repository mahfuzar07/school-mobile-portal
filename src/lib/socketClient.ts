import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '@/config/env';
import { getAccessToken } from '@/lib/apiClient';

let activeSocket: Socket | null = null;

function resolveSocketOrigin() {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return API_BASE_URL.replace(/\/api(\/v\d+)?$/i, '');
  }
}

export function disconnectSchoolChatSocket() {
  if (activeSocket) {
    activeSocket.removeAllListeners();
    activeSocket.disconnect();
    activeSocket = null;
  }
}

export async function connectSchoolChatSocket(): Promise<Socket> {
  disconnectSchoolChatSocket();
  const token = await getAccessToken();
  const origin = resolveSocketOrigin();
  const socket = io(`${origin}/school-chat`, {
    transports: ['websocket', 'polling'],
    auth: { token },
  });
  activeSocket = socket;
  return socket;
}
