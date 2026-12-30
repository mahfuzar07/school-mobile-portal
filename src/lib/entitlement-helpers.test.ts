import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { MobileEntitlementSnapshot } from '../types/saas.ts';
import {
  filterTabsByEntitlements,
  isFeatureAllowed,
  isTabEnabledByEntitlements,
  parseEntitlementApiError,
} from './entitlement-helpers.ts';

const snapshot: MobileEntitlementSnapshot = {
  tenantId: 'tenant_a',
  subscriptionStatus: 'ACTIVE',
  planCode: 'starter',
  planName: 'Starter',
  isReadOnly: false,
  features: {
    live_chat: false,
    finance: false,
    school_fees: true,
    notices: false,
    school_calendar: true,
  },
  limits: { MAX_STUDENTS: 500 },
  usage: { MAX_STUDENTS: 120 },
};

describe('entitlement-helpers', () => {
  it('defaults to allowed when snapshot is not yet loaded', () => {
    assert.equal(isFeatureAllowed(null, 'live_chat'), true);
    assert.equal(isTabEnabledByEntitlements('message', undefined), true);
  });

  it('enforces false feature flags while preserving core tabs', () => {
    assert.equal(isFeatureAllowed(snapshot, 'live_chat'), false);
    assert.equal(isFeatureAllowed(snapshot, 'school_fees'), true);
    assert.equal(isTabEnabledByEntitlements('fees', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('fees', { ...snapshot, features: { ...snapshot.features, school_fees: false } }), false);
    assert.equal(isTabEnabledByEntitlements('message', snapshot), false);
    assert.equal(isTabEnabledByEntitlements('notices', snapshot), false);
    assert.equal(isTabEnabledByEntitlements('calendar', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('home', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('academic', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('profile', snapshot), true);
  });

  it('filters bottom tabs based on entitlement snapshot', () => {
    const tabs = [
      { key: 'home' },
      { key: 'message' },
      { key: 'calendar' },
      { key: 'notices' },
      { key: 'profile' },
    ];
    assert.deepEqual(filterTabsByEntitlements(tabs, snapshot), [
      { key: 'home' },
      { key: 'calendar' },
      { key: 'profile' },
    ]);
  });

  it('parses 402 and 403 entitlement errors accurately', () => {
    const parsed403 = parseEntitlementApiError(403, {
      code: 'FEATURE_NOT_ENTITLED',
      featureKey: 'live_chat',
      requiredPlan: 'Professional',
      message: 'Upgrade required.',
    });
    assert.equal(parsed403.isEntitlementError, true);
    assert.equal(parsed403.code, 'FEATURE_NOT_ENTITLED');
    assert.equal(parsed403.requiredPlan, 'Professional');

    const parsed402 = parseEntitlementApiError(402, {
      message: 'Payment required.',
    });
    assert.equal(parsed402.isEntitlementError, true);

    const normal403 = parseEntitlementApiError(403, {
      code: 'FORBIDDEN_ROLE',
      message: 'Permission denied.',
    });
    assert.equal(normal403.isEntitlementError, false);

    const pending403 = parseEntitlementApiError(403, {
      code: 'TENANT_PENDING_APPROVAL',
      message: 'School pending approval.',
    });
    assert.equal(pending403.isEntitlementError, true);
    assert.equal(pending403.code, 'TENANT_PENDING_APPROVAL');

    const canonical403 = parseEntitlementApiError(403, {
      errorCode: 'FEATURE_NOT_IN_PLAN',
      featureKey: 'live_chat',
      minimumPlan: 'Growth',
      message: 'Upgrade required.',
    });
    assert.equal(canonical403.isEntitlementError, true);
    assert.equal(canonical403.code, 'FEATURE_NOT_IN_PLAN');
    assert.equal(canonical403.requiredPlan, 'Growth');

    const quota429 = parseEntitlementApiError(429, {
      errorCode: 'PLAN_LIMIT_EXCEEDED',
      minimumPlan: 'Enterprise',
      message: 'Limit exceeded.',
    });
    assert.equal(quota429.isEntitlementError, true);
    assert.equal(quota429.code, 'PLAN_LIMIT_EXCEEDED');
    assert.equal(quota429.requiredPlan, 'Enterprise');
  });

  it('maps new student and teacher routes to expected entitlement features', () => {
    assert.equal(isTabEnabledByEntitlements('learning', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('leaves', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('campus', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('teacher-attendance', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('teacher-homework', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('teacher-leaves', snapshot), true);
    assert.equal(isTabEnabledByEntitlements('teacher-exams', snapshot), true);
  });
});
