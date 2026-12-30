import type { PortalTextbook } from '../types/portal-academics.ts';

const BN_CLASS_LABELS: Record<number, string> = {
  0: 'প্রাক-প্রাথমিক',
  1: '১ম শ্রেণি',
  2: '২য় শ্রেণি',
  3: '৩য় শ্রেণি',
  4: '৪র্থ শ্রেণি',
  5: '৫ম শ্রেণি',
  6: '৬ষ্ঠ শ্রেণি',
  7: '৭ম শ্রেণি',
  8: '৮ম শ্রেণি',
  9: '৯ম শ্রেণি',
  10: '১০ম শ্রেণি',
  11: '১১শ শ্রেণি',
  12: '১২শ শ্রেণি',
};

const DRIVE_ID_PATTERNS: RegExp[] = [
  /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i,
  /drive\.google\.com\/open\?[^#]*\bid=([a-zA-Z0-9_-]+)/i,
  /drive\.google\.com\/uc\?[^#]*\bid=([a-zA-Z0-9_-]+)/i,
  /drive\.usercontent\.google\.com\/download\?[^#]*\bid=([a-zA-Z0-9_-]+)/i,
];

function extractDriveId(url: string): string | null {
  for (const pattern of DRIVE_ID_PATTERNS) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function formatClassGradeLabel(grade: number, locale?: string): string {
  if (locale?.startsWith('bn')) {
    return BN_CLASS_LABELS[grade] ?? `শ্রেণি ${grade}`;
  }
  return grade <= 0 ? 'Pre-Primary' : `Class ${grade}`;
}

export function resolveMobileTextbookPdfUrl(
  rawUrl: string | null | undefined,
  apiOrigin: string,
): string {
  const value = (rawUrl ?? '').trim();
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  const cleanOrigin = apiOrigin.trim().replace(/\/+$/, '').replace(/\/api\/v\d+$/i, '');
  if (!cleanOrigin) return value;
  return `${cleanOrigin}${value.startsWith('/') ? value : `/${value}`}`;
}

/**
 * Ensures Google Drive downloads bypass the virus-scan HTML interstitial page
 * by using `drive.usercontent.google.com/download?id=...&export=download&confirm=t`.
 */
export function resolveMobileTextbookDownloadUrl(
  rawUrl: string | null | undefined,
  apiOrigin: string,
): string {
  const resolved = resolveMobileTextbookPdfUrl(rawUrl, apiOrigin);
  if (!resolved) return '';
  const driveId = extractDriveId(resolved);
  if (driveId) {
    return `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`;
  }
  return resolved;
}

/**
 * Best URL to open externally in the device browser or Google Drive app.
 */
export function resolveMobileTextbookExternalViewUrl(
  book: Pick<PortalTextbook, 'pdfUrl' | 'embedUrl' | 'downloadUrl' | 'isGoogleDrive'>,
  apiOrigin: string,
): string {
  const candidate = book.isGoogleDrive
    ? book.embedUrl || book.pdfUrl
    : book.pdfUrl || book.embedUrl || book.downloadUrl;
  const resolved = resolveMobileTextbookPdfUrl(candidate, apiOrigin);
  const driveId = extractDriveId(resolved);
  if (driveId) {
    return `https://drive.google.com/file/d/${driveId}/view`;
  }
  return resolved;
}

/**
 * Selects the most reliable in-app PDF viewer URL per platform:
 * - Google Drive `/preview` links work directly on web (`<iframe>`), iOS, and Android.
 * - Direct PDFs render natively on iOS (`WKWebView`) and web (`<iframe>`).
 * - On Android, WebView lacks a built-in PDF engine, so public direct PDFs
 *   are rendered through Google Docs Viewer (`gview?embedded=true`).
 */
export function resolveMobilePdfViewerUrl(
  book: Pick<PortalTextbook, 'pdfUrl' | 'embedUrl' | 'isGoogleDrive'>,
  platformOS: string,
  apiOrigin: string,
): string {
  if (book.isGoogleDrive && book.embedUrl) {
    return book.embedUrl;
  }
  const direct = resolveMobileTextbookPdfUrl(book.embedUrl || book.pdfUrl, apiOrigin);
  if (!direct) return '';
  const driveId = extractDriveId(direct);
  if (driveId) {
    return `https://drive.google.com/file/d/${driveId}/preview`;
  }
  if (platformOS === 'android' && /^https?:\/\//i.test(direct)) {
    return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(direct)}`;
  }
  return direct;
}

export function getTextbookCacheFileName(
  book: Pick<PortalTextbook, 'id' | 'classGrade' | 'title' | 'academicYear'>,
): string {
  const slug = book.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `nctb-c${book.classGrade}-${book.academicYear}-${slug || book.id}.pdf`;
}

/**
 * Verifies the first 5 bytes of a downloaded file match the `%PDF-` signature
 * so HTML interstitials or error pages are never handed to the native PDF engine.
 */
export function hasPdfMagicBytes(bytes: Uint8Array | null | undefined): boolean {
  if (!bytes || bytes.length < 5) return false;
  return (
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}
