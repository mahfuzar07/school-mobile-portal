import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FALLBACK_APK_DOWNLOAD_URL,
  extractGitHubReleaseUpdate,
  isNewerVersion,
  parseSemver,
} from './app-update-helpers.ts';

describe('app-update-helpers', () => {
  it('parses valid semver strings with or without leading v', () => {
    assert.deepEqual(parseSemver('v0.2.0'), [0, 2, 0]);
    assert.deepEqual(parseSemver('1.12.3'), [1, 12, 3]);
    assert.deepEqual(parseSemver('v2.0.1-beta.1'), [2, 0, 1]);
    assert.equal(parseSemver('latest'), null);
    assert.equal(parseSemver('1.2'), null);
    assert.equal(parseSemver(null), null);
  });

  it('compares major, minor, and patch versions accurately', () => {
    assert.equal(isNewerVersion('v0.2.1', '0.2.0'), true);
    assert.equal(isNewerVersion('v0.3.0', '0.2.9'), true);
    assert.equal(isNewerVersion('v1.0.0', '0.9.9'), true);
    assert.equal(isNewerVersion('v0.2.0', '0.2.0'), false);
    assert.equal(isNewerVersion('v0.1.9', '0.2.0'), false);
    assert.equal(isNewerVersion('bad', '0.2.0'), false);
  });

  it('extracts a newer release preferring projuktik-school.apk', () => {
    const update = extractGitHubReleaseUpdate(
      {
        tag_name: 'v0.3.0',
        name: 'Projuktik School v0.3.0',
        body: 'Bug fixes and speed improvements.',
        html_url: 'https://github.com/mahfuzar07/school-mobile-portal/releases/tag/v0.3.0',
        assets: [
          {
            name: 'other.apk',
            browser_download_url: 'https://example.com/other.apk',
          },
          {
            name: 'projuktik-school.apk',
            browser_download_url: 'https://example.com/projuktik-school.apk',
          },
        ],
      },
      '0.2.0',
    );
    assert.equal(update?.version, '0.3.0');
    assert.equal(update?.downloadUrl, 'https://example.com/projuktik-school.apk');
    assert.equal(update?.notes, 'Bug fixes and speed improvements.');
  });

  it('falls back to latest APK download URL when assets are missing', () => {
    const update = extractGitHubReleaseUpdate(
      { tag_name: 'v0.2.5', assets: [] },
      '0.2.0',
    );
    assert.equal(update?.version, '0.2.5');
    assert.equal(update?.downloadUrl, FALLBACK_APK_DOWNLOAD_URL);
  });

  it('ignores same, older, draft, and prerelease entries', () => {
    assert.equal(
      extractGitHubReleaseUpdate({ tag_name: 'v0.2.0' }, '0.2.0'),
      null,
    );
    assert.equal(
      extractGitHubReleaseUpdate({ tag_name: 'v0.1.0' }, '0.2.0'),
      null,
    );
    assert.equal(
      extractGitHubReleaseUpdate({ tag_name: 'v0.3.0', draft: true }, '0.2.0'),
      null,
    );
    assert.equal(
      extractGitHubReleaseUpdate({ tag_name: 'v0.3.0', prerelease: true }, '0.2.0'),
      null,
    );
  });
});
