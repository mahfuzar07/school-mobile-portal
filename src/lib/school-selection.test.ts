import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractSessionTokens,
  SchoolSelectionRequiredError,
} from './school-selection.ts';

test('extractSessionTokens returns the token pair for a signed-in session', () => {
  const tokens = extractSessionTokens({
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
  });
  assert.deepEqual(tokens, {
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
  });
});

test('extractSessionTokens surfaces verified schools when the API asks the user to choose', () => {
  const schools = [
    {
      id: 'tenant_a',
      slug: 'alpha-school',
      code: 'ALP-1',
      name: 'Alpha High School',
      status: 'ACTIVE',
      area: 'Dhaka',
      primaryDomain: null,
      branding: {
        motto: null,
        logoUrl: null,
        logoDarkUrl: null,
        faviconUrl: null,
        locale: 'en',
        timezone: 'Asia/Dhaka',
      },
    },
  ];

  assert.throws(
    () =>
      extractSessionTokens({
        requiresSchoolSelection: true,
        schools,
      }),
    (error: unknown) =>
      error instanceof SchoolSelectionRequiredError &&
      error.schools.length === 1 &&
      error.schools[0].slug === 'alpha-school',
  );
});

test('extractSessionTokens rejects a response that contains neither tokens nor choices', () => {
  assert.throws(
    () => extractSessionTokens({ requiresSchoolSelection: false }),
    /Unable to sign in/,
  );
});
