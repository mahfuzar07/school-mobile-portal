import type { MobileEntitlementSnapshot } from '../types/saas';

export const MOBILE_TAB_FEATURE_MAP: Record<string, string | null> = {
  home: null,
  academic: null,
  profile: null,
  notifications: null,
  settings: null,
  message: 'live_chat',
  fees: 'school_fees',
  notices: 'notices',
  calendar: 'school_calendar',
  attendance: null,
  timetable: null,
  results: null,
  homework: null,
  quizzes: null,
  certificates: null,
  learning: 'academics_learning',
  leaves: null,
  campus: null,
  'teacher-attendance': null,
  'teacher-homework': 'academics_learning',
  'teacher-leaves': null,
  'teacher-exams': 'academics_exams',
  'teacher-learning': 'academics_learning',
  'teacher-quizzes': 'academics_learning',
  'teacher-lesson-plans': 'academics_learning',
  ptm: null,
  'teacher-ptm': null,
  'driver-gps': 'transport',
  'ai-assistant': null,
  'admin-home': null,
};

export const ENTITLEMENT_ERROR_CODES = new Set([
  'FEATURE_NOT_IN_PLAN',
  'PLAN_LIMIT_EXCEEDED',
  'FEATURE_NOT_ENTITLED',
  'SUBSCRIPTION_EXPIRED',
  'SUBSCRIPTION_READ_ONLY',
  'QUOTA_EXCEEDED',
  'TENANT_SUSPENDED',
  'TENANT_PENDING_APPROVAL',
]);

export function isFeatureAllowed(
  snapshot: MobileEntitlementSnapshot | null | undefined,
  featureKey: string | null | undefined,
): boolean {
  if (!featureKey) return true;
  if (!snapshot) return true;
  return snapshot.features[featureKey] !== false;
}

export function isTabEnabledByEntitlements(
  tab: string,
  snapshot: MobileEntitlementSnapshot | null | undefined,
): boolean {
  const featureKey = Object.prototype.hasOwnProperty.call(MOBILE_TAB_FEATURE_MAP, tab)
    ? MOBILE_TAB_FEATURE_MAP[tab]
    : null;
  return isFeatureAllowed(snapshot, featureKey);
}

export function filterTabsByEntitlements<T extends { key: string }>(
  tabs: T[],
  snapshot: MobileEntitlementSnapshot | null | undefined,
): T[] {
  return tabs.filter((tab) => isTabEnabledByEntitlements(tab.key, snapshot));
}

export interface ParsedEntitlementApiError {
  isEntitlementError: boolean;
  code?: string;
  featureKey?: string;
  requiredPlan?: string;
  message?: string;
}

export function parseEntitlementApiError(
  status: number,
  body: unknown,
): ParsedEntitlementApiError {
  if (!body || typeof body !== 'object') {
    return { isEntitlementError: status === 402 };
  }

  const record = body as Record<string, unknown>;
  const nestedError =
    record.error && typeof record.error === 'object'
      ? (record.error as Record<string, unknown>)
      : null;

  const rawCode = record.errorCode ?? record.code ?? nestedError?.errorCode ?? nestedError?.code;
  const code = typeof rawCode === 'string' ? rawCode : undefined;

  const rawFeatureKey = record.featureKey ?? record.feature ?? nestedError?.featureKey;
  const featureKey = typeof rawFeatureKey === 'string' ? rawFeatureKey : undefined;

  const rawRequiredPlan =
    record.requiredPlan ??
    record.minimumPlan ??
    nestedError?.requiredPlan ??
    nestedError?.minimumPlan;
  const requiredPlan = typeof rawRequiredPlan === 'string' ? rawRequiredPlan : undefined;

  const rawMessage = record.message ?? nestedError?.message;
  const message = Array.isArray(rawMessage)
    ? rawMessage.find((item): item is string => typeof item === 'string')
    : typeof rawMessage === 'string'
      ? rawMessage
      : undefined;

  const isEntitlementError =
    status === 402 ||
    ((status === 403 || status === 429) &&
      Boolean(code && ENTITLEMENT_ERROR_CODES.has(code)));

  return {
    isEntitlementError,
    code,
    featureKey,
    requiredPlan,
    message,
  };
}
