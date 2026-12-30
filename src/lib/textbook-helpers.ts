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
 * Selects the most reliable in-app WebView PDF URL per mobile OS:
 * - Google Drive `/preview` links work directly on both iOS and Android.
 * - On iOS, WKWebView renders direct PDFs natively.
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
