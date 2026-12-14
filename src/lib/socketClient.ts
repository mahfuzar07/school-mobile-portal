import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '@/config/env';
import { getAccessToken } from '@/lib/apiClient';

function resolveSocketOrigin() {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return API_BASE_URL.replace(/\/api(\/v\d+)?$/i, '');
  }
}

export async function connectSchoolChatSocket(): Promise<Socket> {
  const token = await getAccessToken();
  const origin = resolveSocketOrigin();
  return io(`${origin}/school-chat`, {
    transports: ['websocket', 'polling'],
    auth: { token },
  });
}
