import { io, type Socket } from 'socket.io-client';
import { FULL_BASE_API_URL } from '@/config/config';
import { getAccessToken } from '@/lib/apiClient';

let activeSocket: Socket | null = null;

function resolveSocketOrigin() {
  try {
    return new URL(FULL_BASE_API_URL).origin;
  } catch {
    return FULL_BASE_API_URL.replace(/\/api(\/v\d+)?$/i, '');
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
