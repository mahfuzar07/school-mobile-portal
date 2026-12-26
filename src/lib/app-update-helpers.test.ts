import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANDROID_APK_MIME_TYPE,
  ANDROID_GRANT_READ_URI_PERMISSION,
  ANDROID_VIEW_INTENT_ACTION,
  FALLBACK_APK_DOWNLOAD_URL,
  UPDATE_APK_FILE_NAME,
  extractGitHubReleaseUpdate,
  getUpdateApkFileName,
  isApkFileSizeValid,
  isNewerVersion,
  parseSemver,
  toDownloadPercent,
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
            size: 142233548,
            browser_download_url: 'https://example.com/projuktik-school.apk',
          },
        ],
      },
      '0.2.0',
    );
    assert.equal(update?.version, '0.3.0');
    assert.equal(update?.downloadUrl, 'https://example.com/projuktik-school.apk');
    assert.equal(update?.assetSize, 142233548);
    assert.equal(update?.notes, 'Bug fixes and speed improvements.');
  });

  it('falls back to latest APK download URL when assets are missing', () => {
    const update = extractGitHubReleaseUpdate(
      { tag_name: 'v0.2.5', assets: [] },
      '0.2.0',
    );
    assert.equal(update?.version, '0.2.5');
    assert.equal(update?.assetSize, null);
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

  it('computes clamped download progress percentages', () => {
    assert.equal(toDownloadPercent(0, 100), 0);
    assert.equal(toDownloadPercent(47, 100), 47);
    assert.equal(toDownloadPercent(150, 100), 100);
    assert.equal(toDownloadPercent(-5, 100), 0);
    assert.equal(toDownloadPercent(50, 0), null);
    assert.equal(toDownloadPercent(50, -1), null);
    assert.equal(toDownloadPercent(Number.NaN, 100), null);
    assert.equal(toDownloadPercent(50, Number.POSITIVE_INFINITY), null);
  });

  it('validates downloaded APK file sizes and install intent constants', () => {
    assert.equal(isApkFileSizeValid(1024), true);
    assert.equal(isApkFileSizeValid(141406429), true);
    assert.equal(isApkFileSizeValid(142233548, 142233548), true);
    assert.equal(isApkFileSizeValid(142233540, 142233548), false);
    assert.equal(isApkFileSizeValid(1024, null), true);
    assert.equal(isApkFileSizeValid(1023), false);
    assert.equal(isApkFileSizeValid(0), false);
    assert.equal(isApkFileSizeValid(null), false);
    assert.equal(isApkFileSizeValid(undefined), false);
    assert.equal(isApkFileSizeValid(Number.NaN), false);

    assert.equal(getUpdateApkFileName('1.0.1'), 'projuktik-school-v1.0.1.apk');
    assert.equal(getUpdateApkFileName(' 1.0.2/beta '), 'projuktik-school-v1.0.2beta.apk');
    assert.equal(getUpdateApkFileName('   '), UPDATE_APK_FILE_NAME);
    assert.equal(UPDATE_APK_FILE_NAME.endsWith('.apk'), true);
    assert.equal(ANDROID_APK_MIME_TYPE, 'application/vnd.android.package-archive');
    assert.equal(ANDROID_VIEW_INTENT_ACTION, 'android.intent.action.VIEW');
    assert.equal(ANDROID_GRANT_READ_URI_PERMISSION, 1);
  });
});
