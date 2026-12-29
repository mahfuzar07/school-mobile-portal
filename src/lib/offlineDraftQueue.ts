import AsyncStorage from '@react-native-async-storage/async-storage';

export type OfflineDraftKind = 'attendance-register' | 'exam-marks';

export interface OfflineDraftItem<T = Record<string, unknown>> {
  id: string;
  kind: OfflineDraftKind;
  label: string;
  endpoint: string;
  method: 'POST' | 'PATCH';
  payload: T;
  createdAt: string;
}

const STORAGE_KEY = 'educore-offline-drafts-v1';

async function readAll(): Promise<OfflineDraftItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as OfflineDraftItem[]) : [];
  } catch {
    return [];
  }
}

async function writeAll(items: OfflineDraftItem[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export async function listOfflineDrafts(
  kind?: OfflineDraftKind,
): Promise<OfflineDraftItem[]> {
  const all = await readAll();
  return kind ? all.filter((item) => item.kind === kind) : all;
}

export async function saveOfflineDraft<T = Record<string, unknown>>(params: {
  id: string;
  kind: OfflineDraftKind;
  label: string;
  endpoint: string;
  method?: 'POST' | 'PATCH';
  payload: T;
}): Promise<OfflineDraftItem<T>> {
  const all = await readAll();
  const item: OfflineDraftItem<T> = {
    id: params.id,
    kind: params.kind,
    label: params.label,
    endpoint: params.endpoint,
    method: params.method ?? 'POST',
    payload: params.payload,
    createdAt: new Date().toISOString(),
  };
  const next = [item, ...all.filter((existing) => existing.id !== params.id)].slice(
    0,
    40,
  );
  await writeAll(next as OfflineDraftItem[]);
  return item;
}

export async function removeOfflineDraft(id: string): Promise<void> {
  const all = await readAll();
  await writeAll(all.filter((item) => item.id !== id));
}

export async function clearOfflineDrafts(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Non-fatal cleanup during sign-out.
  }
}

/**
 * Replays queued offline drafts through the provided API sender. Successfully
 * sent items are removed; failed ones stay queued for the next retry.
 */
export async function syncOfflineDrafts(
  kind: OfflineDraftKind,
  send: (item: OfflineDraftItem) => Promise<unknown>,
): Promise<{ synced: number; failed: number }> {
  const drafts = await listOfflineDrafts(kind);
  let synced = 0;
  let failed = 0;
  for (const draft of drafts) {
    try {
      await send(draft);
      await removeOfflineDraft(draft.id);
      synced += 1;
    } catch {
      failed += 1;
    }
  }
  return { synced, failed };
}

export function isLikelyNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /network|fetch failed|timed out|timeout|offline|failed to connect|econn/i.test(
    msg,
  );
}
