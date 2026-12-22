export const API_VERSION = 'v1';
export const API_PREFIX = `/api/${API_VERSION}`;

const DEFAULT_API_ORIGIN = 'http://localhost:5000';

/**
 * Accepts either a bare API origin (`https://api.projuktik-school.com`) or a
 * legacy value that still ends with `/api/v1`, so `.env` never needs the path.
 */
export function normalizeApiOrigin(rawOrigin?: string | null): string {
  const trimmed = (rawOrigin ?? '').trim() || DEFAULT_API_ORIGIN;
  return trimmed.replace(/\/+$/, '').replace(/\/api\/v\d+$/i, '');
}

export function buildFullApiBaseUrl(rawOrigin?: string | null): string {
  return `${normalizeApiOrigin(rawOrigin)}${API_PREFIX}`;
}

export const API_ORIGIN = normalizeApiOrigin(process.env.EXPO_PUBLIC_API_URL);
export const FULL_BASE_API_URL = `${API_ORIGIN}${API_PREFIX}`;
