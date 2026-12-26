export const GITHUB_RELEASE_REPO = 'mahfuzar07/school-mobile-portal';
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_RELEASE_REPO}/releases/latest`;
export const FALLBACK_APK_DOWNLOAD_URL = `https://github.com/${GITHUB_RELEASE_REPO}/releases/latest/download/projuktik-school.apk`;
export const UPDATE_CHECK_COOLDOWN_MS = 30 * 60 * 1000;
export const UPDATE_APK_FILE_NAME = 'projuktik-school-update.apk';
export const ANDROID_APK_MIME_TYPE = 'application/vnd.android.package-archive';
export const ANDROID_VIEW_INTENT_ACTION = 'android.intent.action.VIEW';
export const ANDROID_GRANT_READ_URI_PERMISSION = 0x00000001;
const MIN_APK_FILE_SIZE_BYTES = 1024;

export interface ReleaseUpdateInfo {
  version: string;
  tagName: string;
  title: string;
  notes: string | null;
  downloadUrl: string;
  assetSize: number | null;
  releaseUrl: string;
}

export function getUpdateApkFileName(version: string): string {
  const safe = version.trim().replace(/[^0-9A-Za-z._-]/g, '');
  return safe ? `projuktik-school-v${safe}.apk` : UPDATE_APK_FILE_NAME;
}

export function parseSemver(raw: string | null | undefined): [number, number, number] | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^v/i, '');
  const match = cleaned.match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) {
    return null;
  }
  return [major, minor, patch];
}

export function isNewerVersion(
  latestRaw: string | null | undefined,
  currentRaw: string | null | undefined,
): boolean {
  const latest = parseSemver(latestRaw);
  const current = parseSemver(currentRaw);
  if (!latest || !current) return false;
  for (let i = 0; i < 3; i += 1) {
    if (latest[i] > current[i]) return true;
    if (latest[i] < current[i]) return false;
  }
  return false;
}

function trimNotes(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized) return null;
  return normalized.length > 280 ? `${normalized.slice(0, 277).trimEnd()}…` : normalized;
}

export function extractGitHubReleaseUpdate(
  payload: unknown,
  currentVersion: string,
): ReleaseUpdateInfo | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  if (record.draft === true || record.prerelease === true) return null;

  const tagName = typeof record.tag_name === 'string' ? record.tag_name.trim() : '';
  if (!isNewerVersion(tagName, currentVersion)) return null;

  const parsed = parseSemver(tagName);
  if (!parsed) return null;
  const version = `${parsed[0]}.${parsed[1]}.${parsed[2]}`;

  const assets = Array.isArray(record.assets) ? record.assets : [];
  let preferredUrl: string | null = null;
  let preferredSize: number | null = null;
  let anyApkUrl: string | null = null;
  let anyApkSize: number | null = null;
  for (const item of assets) {
    if (!item || typeof item !== 'object') continue;
    const asset = item as Record<string, unknown>;
    const name = typeof asset.name === 'string' ? asset.name.toLowerCase() : '';
    const url =
      typeof asset.browser_download_url === 'string' ? asset.browser_download_url : '';
    const size =
      typeof asset.size === 'number' && Number.isFinite(asset.size) && asset.size > 0
        ? asset.size
        : null;
    if (!url) continue;
    if (name === 'projuktik-school.apk') {
      preferredUrl = url;
      preferredSize = size;
      break;
    }
    if (!anyApkUrl && name.endsWith('.apk')) {
      anyApkUrl = url;
      anyApkSize = size;
    }
  }

  const releaseUrl =
    typeof record.html_url === 'string' && record.html_url.trim()
      ? record.html_url.trim()
      : `https://github.com/${GITHUB_RELEASE_REPO}/releases/tag/${encodeURIComponent(tagName)}`;

  return {
    version,
    tagName,
    title:
      typeof record.name === 'string' && record.name.trim()
        ? record.name.trim()
        : `Projuktik School v${version}`,
    notes: trimNotes(record.body),
    downloadUrl: preferredUrl ?? anyApkUrl ?? FALLBACK_APK_DOWNLOAD_URL,
    assetSize: preferredUrl ? preferredSize : anyApkSize,
    releaseUrl,
  };
}

export function toDownloadPercent(
  bytesWritten: number,
  totalBytes: number,
): number | null {
  if (
    !Number.isFinite(bytesWritten) ||
    !Number.isFinite(totalBytes) ||
    totalBytes <= 0
  ) {
    return null;
  }
  const ratio = Math.min(1, Math.max(0, bytesWritten / totalBytes));
  return Math.round(ratio * 100);
}

export function isApkFileSizeValid(
  size: number | null | undefined,
  expectedSize?: number | null,
): boolean {
  if (
    typeof size !== 'number' ||
    !Number.isFinite(size) ||
    size < MIN_APK_FILE_SIZE_BYTES
  ) {
    return false;
  }
  if (
    typeof expectedSize === 'number' &&
    Number.isFinite(expectedSize) &&
    expectedSize >= MIN_APK_FILE_SIZE_BYTES
  ) {
    return size === expectedSize;
  }
  return true;
}
