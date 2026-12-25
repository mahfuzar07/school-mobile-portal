import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ensureFreshAccessToken } from '@/lib/apiClient';
import {
  ensureCommunicationRealtimeConnected,
  startCommunicationRealtime,
  stopCommunicationRealtime,
} from '@/lib/communicationRealtime';

/**
 * Mounted only inside the authenticated shell: owns the communication socket
 * lifecycle and reconnects/revalidates when the app returns to foreground.
 */
export default function CommunicationRuntime() {
  useEffect(() => {
    let stopped = false;
    startCommunicationRealtime();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || stopped) return;
      void ensureFreshAccessToken();
      ensureCommunicationRealtimeConnected();
    });
    return () => {
      stopped = true;
      subscription.remove();
      stopCommunicationRealtime();
    };
  }, []);
  return null;
}
