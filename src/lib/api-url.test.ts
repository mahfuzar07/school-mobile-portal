import assert from 'node:assert/strict';
import test from 'node:test';
import {
  API_PREFIX,
  buildFullApiBaseUrl,
  normalizeApiOrigin,
} from '../config/config.ts';

test('builds the full /api/v1 base URL from a bare API origin', () => {
  assert.equal(API_PREFIX, '/api/v1');
  assert.equal(
    buildFullApiBaseUrl('http://192.168.0.104:5000'),
    'http://192.168.0.104:5000/api/v1',
  );
  assert.equal(
    buildFullApiBaseUrl('https://api.projuktik-school.com/'),
    'https://api.projuktik-school.com/api/v1',
  );
});

test('does not duplicate /api/v1 when a legacy env value still includes it', () => {
  assert.equal(
    normalizeApiOrigin('http://192.168.0.104:5000/api/v1'),
    'http://192.168.0.104:5000',
  );
  assert.equal(
    buildFullApiBaseUrl('http://192.168.0.104:5000/api/v1/'),
    'http://192.168.0.104:5000/api/v1',
  );
});

test('falls back to the local API origin when no env value is set', () => {
  assert.equal(buildFullApiBaseUrl(undefined), 'http://localhost:5000/api/v1');
  assert.equal(buildFullApiBaseUrl('   '), 'http://localhost:5000/api/v1');
});
