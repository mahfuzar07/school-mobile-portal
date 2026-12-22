import * as SecureStore from 'expo-secure-store';
import { FULL_BASE_API_URL } from '../config/config';
import { apiEndpoint } from './constants/apiEndpoint';
import { parseEntitlementApiError } from './entitlement-helpers';

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  featureKey?: string;
  requiredPlan?: string;
  isEntitlementError: boolean;

  constructor(
    message: string,
    opts: {
      status: number;
      code?: string;
      featureKey?: string;
      requiredPlan?: string;
      isEntitlementError?: boolean;
    },
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = opts.status;
    this.code = opts.code;
    this.featureKey = opts.featureKey;
    this.requiredPlan = opts.requiredPlan;
    this.isEntitlementError = Boolean(opts.isEntitlementError);
  }
}

const ACCESS_KEY = 'educore_access_token';
const REFRESH_KEY = 'educore_refresh_token';
const AUTH_SCOPE_KEY = 'educore_auth_scope';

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
  ]);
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
        await clearTokens();
        sessionExpiredHandler?.();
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

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOnAuth = true,
): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(`${FULL_BASE_API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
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
    throw new ApiRequestError(message, {
      status: res.status,
      code: parsed.code,
      featureKey: parsed.featureKey,
      requiredPlan: parsed.requiredPlan,
      isEntitlementError: parsed.isEntitlementError,
    });
  }
  return (json?.payload ?? json) as T;
}
