import { create } from 'zustand';

interface PresenceEntry {
  online: boolean;
  lastSeenAt: string | null;
}

interface CommunicationPresenceState {
  byKey: Record<string, PresenceEntry>;
  setPresence: (payload: {
    actorKey: string;
    online: boolean;
    lastSeenAt: string | null;
  }) => void;
  reset: () => void;
}

export const useCommunicationPresenceStore =
  create<CommunicationPresenceState>((set) => ({
    byKey: {},
    setPresence: ({ actorKey, online, lastSeenAt }) =>
      set((state) => ({
        byKey: {
          ...state.byKey,
          [actorKey]: { online, lastSeenAt },
        },
      })),
    reset: () => set({ byKey: {} }),
  }));

export function isCommunicationActorOnline(
  byKey: Record<string, PresenceEntry>,
  actorKey: string,
  fallback?: boolean,
): boolean {
  const entry = byKey[actorKey];
  return entry ? entry.online : Boolean(fallback);
}

export function communicationActorLastSeen(
  byKey: Record<string, PresenceEntry>,
  actorKey: string,
  fallback?: string | null,
): string | null {
  const entry = byKey[actorKey];
  return entry ? entry.lastSeenAt : fallback ?? null;
}
