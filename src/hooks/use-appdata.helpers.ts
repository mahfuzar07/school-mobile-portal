import type { QueryKey } from '@tanstack/react-query';

export type Id = string | number;
export type QueryParams = Record<string, string | number | boolean | null | undefined>;
export type RouteParams = Record<string, string | number>;

export function normalizeKey(key: string | QueryKey): readonly unknown[] {
  return Array.isArray(key) ? key : [key];
}

export function buildUrl(
  path: string,
  routeParams?: RouteParams,
  queryParams?: QueryParams,
): string {
  let resolved = path;
  if (routeParams) {
    for (const [k, v] of Object.entries(routeParams)) {
      resolved = resolved.replace(`:${k}`, encodeURIComponent(String(v)));
    }
  }

  if (!queryParams) return resolved;

  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(queryParams)) {
    if (v !== undefined && v !== null && v !== '') {
      search.set(k, String(v));
    }
  }
  const qs = search.toString();
  if (!qs) return resolved;
  return resolved.includes('?') ? `${resolved}&${qs}` : `${resolved}?${qs}`;
}

export function unwrapPayload<T>(raw: unknown): T {
  if (raw && typeof raw === 'object' && 'payload' in raw) {
    return (raw as { payload: T }).payload;
  }
  if (raw && typeof raw === 'object' && 'data' in raw) {
    return (raw as { data: T }).data;
  }
  return raw as T;
}
