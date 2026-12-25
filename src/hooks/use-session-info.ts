import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import {
  getSessionInfo,
  type PersistedSessionInfo,
} from '@/lib/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Session metadata stored in SecureStore. It is a display-only helper for
 * Settings / drawer; the API remains the authority on whether a session is
 * still valid.
 */
export function useSessionInfo(): PersistedSessionInfo | null {
  const status = useAuthStore((s) => s.status);
  const [info, setInfo] = useState<PersistedSessionInfo | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (status !== 'authenticated') {
        if (active) setInfo(null);
        return;
      }
      const next = await getSessionInfo().catch(() => null);
      if (active) setInfo(next);
    };
    void load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [status]);

  return info;
}
