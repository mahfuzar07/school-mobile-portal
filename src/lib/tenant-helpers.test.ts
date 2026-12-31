import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTenantResolveFallbackPath,
  buildTenantResolvePath,
  buildTenantSearchPath,
  doesSessionMatchTenant,
  extractSchoolFromDeepLink,
  getSchoolInitials,
  parseSchoolLookupInput,
  resolvePlatformRootDomain,
} from './tenant-helpers.ts';

const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
process.env.EXPO_PUBLIC_API_URL = 'https://api.edu.projuktik.com';

describe('tenant-helpers', () => {
  it('classifies school codes, slugs, and hosts accurately', () => {
    assert.deepEqual(parseSchoolLookupInput('SCH-1001'), {
      kind: 'code',
      value: 'SCH-1001',
    });
    assert.deepEqual(parseSchoolLookupInput('sch2026'), {
      kind: 'code',
      value: 'SCH2026',
    });
    assert.deepEqual(parseSchoolLookupInput('Greenfield-High'), {
      kind: 'slug',
      value: 'greenfield-high',
    });
    assert.deepEqual(
      parseSchoolLookupInput('https://greenfield.edu.projuktik.com/about'),
      {
        kind: 'host',
        value: 'greenfield.edu.projuktik.com',
      },
    );
    assert.equal(parseSchoolLookupInput('   '), null);
  });

  it('builds resolve and fallback API paths with URL encoding', () => {
    assert.equal(
      buildTenantResolvePath('SCH-1001'),
      '/saas/tenants/resolve?code=SCH-1001',
    );
    assert.equal(
      buildTenantResolveFallbackPath('SCH-1001'),
      '/saas/tenants/resolve?slug=sch-1001',
    );
    assert.equal(
      buildTenantResolvePath('greenfield'),
      '/saas/tenants/resolve?slug=greenfield',
    );
    assert.equal(
      buildTenantResolveFallbackPath('greenfield'),
      '/saas/tenants/resolve?code=GREENFIELD',
    );
    assert.equal(
      buildTenantResolvePath('school.example.edu'),
      '/saas/tenants/resolve?host=school.example.edu',
    );
    assert.equal(buildTenantResolveFallbackPath('school.example.edu'), null);
  });

  it('builds public school search paths only for meaningful queries', () => {
    assert.equal(buildTenantSearchPath('a'), null);
    assert.equal(buildTenantSearchPath('   '), null);
    assert.equal(
      buildTenantSearchPath(' Greenfield High '),
      '/saas/tenants/search?q=Greenfield%20High',
    );
  });

  it('extracts school lookup hints from onboarding deep links', () => {
    assert.equal(
      extractSchoolFromDeepLink('projuktik://join?school=greenfield-high'),
      'greenfield-high',
    );
    assert.equal(
      extractSchoolFromDeepLink('https://app.edu.projuktik.com/join?code=SCH-1001'),
      'SCH-1001',
    );
    assert.equal(
      extractSchoolFromDeepLink('https://greenfield.edu.projuktik.com/app'),
      'greenfield',
    );
    assert.equal(
      extractSchoolFromDeepLink('https://admin.edu.projuktik.com/schools'),
      null,
    );
    assert.equal(extractSchoolFromDeepLink(null), null);
  });

  it('formats school initials cleanly', () => {
    assert.equal(getSchoolInitials('Greenfield High School'), 'GH');
    assert.equal(getSchoolInitials('Dhaka'), 'DH');
    assert.equal(getSchoolInitials(''), 'PS');
    assert.equal(getSchoolInitials(null), 'PS');
  });

  it('validates session vs selected tenant match', () => {
    assert.equal(doesSessionMatchTenant('tenant_a', 'tenant_a'), true);
    assert.equal(doesSessionMatchTenant('tenant_a', 'tenant_b'), false);
    assert.equal(doesSessionMatchTenant(undefined, 'tenant_a'), true);
    assert.equal(doesSessionMatchTenant('tenant_a', null), true);
  });

  it('derives platform root domain from EXPO_PUBLIC_API_URL without hardcoding', () => {
    assert.equal(
      resolvePlatformRootDomain('https://api.school.example.org/api/v1'),
      'school.example.org',
    );
    assert.equal(resolvePlatformRootDomain('http://localhost:4000'), 'localhost');
    assert.equal(resolvePlatformRootDomain(''), 'localhost');
  });
});
