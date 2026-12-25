import * as SecureStore from 'expo-secure-store';
import { FULL_BASE_API_URL } from '../config/config';
import { apiEndpoint } from './constants/apiEndpoint';
import { parseEntitlementApiError } from './entitlement-helpers';

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  featureKey?: string;
  requiredPlan?: string;
  errorParams?: Record<string, unknown>;
  isEntitlementError: boolean;

  constructor(
    message: string,
    opts: {
      status: number;
      code?: string;
      featureKey?: string;
      requiredPlan?: string;
      errorParams?: Record<string, unknown>;
      isEntitlementError?: boolean;
    },
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = opts.status;
    this.code = opts.code;
    this.featureKey = opts.featureKey;
    this.requiredPlan = opts.requiredPlan;
    this.errorParams = opts.errorParams;
    this.isEntitlementError = Boolean(opts.isEntitlementError);
  }
}

const ACCESS_KEY = 'educore_access_token';
const REFRESH_KEY = 'educore_refresh_token';
const AUTH_SCOPE_KEY = 'educore_auth_scope';
const SESSION_STARTED_KEY = 'educore_session_started';
const SESSION_REFRESH_SKEW_MS = 60_000;

let refreshPromise: Promise<string | null> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setOnSessionExpired(handler: () => void) {
  sessionExpiredHandler = handler;
}

export async function saveTokens(
  accessToken: string,
  refreshToken: string,
  scope: 'portal' | 'staff' = 'portal',
) {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, accessToken),
    SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
    SecureStore.setItemAsync(AUTH_SCOPE_KEY, scope),
  ]);
}

export async function getAuthScope(): Promise<'portal' | 'staff'> {
  const scope = await SecureStore.getItemAsync(AUTH_SCOPE_KEY);
  return scope === 'staff' ? 'staff' : 'portal';
}

export async function clearTokens() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
    SecureStore.deleteItemAsync(AUTH_SCOPE_KEY),
    SecureStore.deleteItemAsync(SESSION_STARTED_KEY),
  ]);
}

/** Records when this device session began; survives token rotation until sign-out. */
export async function beginSession() {
  await SecureStore.setItemAsync(SESSION_STARTED_KEY, new Date().toISOString());
}

export async function getSessionStartedAt(): Promise<string | null> {
  return SecureStore.getItemAsync(SESSION_STARTED_KEY).catch(() => null);
}

function decodeBase64(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const decoder = (globalThis as { atob?: (value: string) => string }).atob;
    return decoder ? decoder(padded) : null;
  } catch {
    return null;
  }
}

/** Reads the `exp` claim without trusting it for authorization. */
export function readTokenExpiry(token: string | null | undefined): Date | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const decoded = decodeBase64(parts[1]);
  if (!decoded) return null;
  try {
    const payload = JSON.parse(decoded) as { exp?: unknown };
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      return null;
    }
    return new Date(payload.exp * 1000);
  } catch {
    return null;
  }
}

export interface PersistedSessionInfo {
  startedAt: string | null;
  expiresAt: string | null;
}

/** Session metadata for the Settings screen (read from SecureStore). */
export async function getSessionInfo(): Promise<PersistedSessionInfo> {
  const [startedAt, refreshToken] = await Promise.all([
    getSessionStartedAt(),
    getRefreshToken(),
  ]);
  const expiresAt = readTokenExpiry(refreshToken);
  return {
    startedAt,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  };
}

export async function getAccessToken() {
  return SecureStore.getItemAsync(ACCESS_KEY);
}

export async function getRefreshToken() {
  return SecureStore.getItemAsync(REFRESH_KEY);
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const [refreshToken, scope] = await Promise.all([getRefreshToken(), getAuthScope()]);
      if (!refreshToken) return null;
      const refreshPath =
        scope === 'staff' ? apiEndpoint.employeeAuth.refresh : apiEndpoint.auth.refresh;
      const res = await fetch(`${FULL_BASE_API_URL}${refreshPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-type': 'mobile',
        },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        // Only a rejected refresh token ends the local session. Server or
        // network problems must not sign a user out of a still-valid session.
        if (res.status === 401 || res.status === 403) {
          await clearTokens();
          sessionExpiredHandler?.();
        }
        return null;
      }
      const json = await res.json();
      const data = json?.payload ?? json;
      if (data?.accessToken && data?.refreshToken) {
        await saveTokens(data.accessToken, data.refreshToken, scope);
        return data.accessToken as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function refreshSession(): Promise<string | null> {
  return refreshAccessToken();
}

/**
 * Refreshes the access token when it is expired or about to expire. Called
 * when the app returns to the foreground so a long-lived session stays warm.
 */
export async function ensureFreshAccessToken(): Promise<string | null> {
  const token = await getAccessToken();
  if (!token) {
    const refreshToken = await getRefreshToken();
    return refreshToken ? refreshAccessToken() : null;
  }
  const expiresAt = readTokenExpiry(token);
  if (!expiresAt) return token;
  if (expiresAt.getTime() - Date.now() > SESSION_REFRESH_SKEW_MS) return token;
  return refreshAccessToken();
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOnAuth = true,
): Promise<T> {
  const token = await getAccessToken();
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;
  const res = await fetch(`${FULL_BASE_API_URL}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      'x-client-type': 'mobile',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  if (res.status === 401 && retryOnAuth) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return apiRequest<T>(path, options, false);
    }
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = parseEntitlementApiError(res.status, json);
    const fallbackMessage =
      (Array.isArray(json?.message) ? json.message[0] : json?.message) ||
      `Request failed (${res.status})`;
    const message =
      parsed.isEntitlementError && parsed.requiredPlan
        ? `${parsed.message ?? fallbackMessage} (Required plan: ${parsed.requiredPlan})`
        : (parsed.message ?? fallbackMessage);
    const explicitCode =
      typeof json?.errorCode === 'string' ? json.errorCode : undefined;
    const rawParams = json?.errorParams;
    const errorParams =
      rawParams && typeof rawParams === 'object' && !Array.isArray(rawParams)
        ? (rawParams as Record<string, unknown>)
        : undefined;
    throw new ApiRequestError(message, {
      status: res.status,
      code: parsed.code ?? explicitCode,
      featureKey: parsed.featureKey,
      requiredPlan: parsed.requiredPlan,
      errorParams,
      isEntitlementError: parsed.isEntitlementError,
    });
  }
  return (json?.payload ?? json) as T;
}
