export type DocumentCategory =
  | 'image'
  | 'pdf'
  | 'word'
  | 'spreadsheet'
  | 'file';

export interface DocumentTypeMeta {
  extLabel: string;
  category: DocumentCategory;
  accentColor: string;
  badgeBgLight: string;
}

export function extractDocumentNameFromUrl(
  url: string | null | undefined,
  fallback = 'Document',
): string {
  if (!url) return fallback;
  if (url.startsWith('blob:') || url.startsWith('data:')) return fallback;
  const clean = url.split('?')[0].split('#')[0];
  const segment = clean.split('/').pop() || '';
  if (!segment) return fallback;
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Resolves a backend attachment path (`public/uploads/...`, `static/uploads/...`,
 * `/uploads/...`, or absolute URL) against the configured API origin.
 */
export function resolvePublicAssetUrl(
  urlOrPath: string | null | undefined,
  apiOrigin: string,
): string {
  const raw = (urlOrPath ?? '').trim();
  if (!raw) return '';
  if (
    raw.startsWith('http://') ||
    raw.startsWith('https://') ||
    raw.startsWith('file://') ||
    raw.startsWith('content://') ||
    raw.startsWith('data:')
  ) {
    return raw;
  }
  const base = apiOrigin.replace(/\/+$/, '');
  const withoutLeading = raw.replace(/^\/+/, '');
  const served = withoutLeading.startsWith('public/uploads/')
    ? withoutLeading.replace(/^public\//, 'static/')
    : withoutLeading;
  return `${base}/${served}`;
}

export function safeDownloadFileName(
  fileName: string | null | undefined,
  fallback = 'attachment',
): string {
  const cleaned = String(fileName ?? '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 140) return cleaned;
  const dot = cleaned.lastIndexOf('.');
  const extension = dot > 0 ? cleaned.slice(dot) : '';
  return `${cleaned.slice(0, 140 - extension.length)}${extension}`;
}

export function formatDocumentSize(bytes?: number | null): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getDocumentTypeMeta(
  fileName?: string | null,
  mimeType?: string | null,
): DocumentTypeMeta {
  const name = (fileName ?? '').trim().toLowerCase();
  const mime = (mimeType ?? '').trim().toLowerCase();

  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return {
      extLabel: 'PDF',
      category: 'pdf',
      accentColor: '#e11d48',
      badgeBgLight: 'rgba(225,29,72,0.12)',
    };
  }

  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime === 'text/csv' ||
    /\.(xlsx|xls|csv)$/i.test(name)
  ) {
    const extLabel = name.endsWith('.csv') || mime === 'text/csv'
      ? 'CSV'
      : name.endsWith('.xls')
        ? 'XLS'
        : 'XLSX';
    return {
      extLabel,
      category: 'spreadsheet',
      accentColor: '#059669',
      badgeBgLight: 'rgba(5,150,105,0.12)',
    };
  }

  if (
    mime.includes('msword') ||
    mime.includes('wordprocessingml') ||
    /\.(doc|docx)$/i.test(name)
  ) {
    return {
      extLabel: name.endsWith('.docx') || mime.includes('wordprocessingml') ? 'DOCX' : 'DOC',
      category: 'word',
      accentColor: '#2563eb',
      badgeBgLight: 'rgba(37,99,235,0.12)',
    };
  }

  if (
    mime.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|gif|bmp|avif)$/i.test(name)
  ) {
    const dot = name.lastIndexOf('.');
    const rawExt = dot > 0 ? name.slice(dot + 1).toUpperCase() : '';
    const extLabel =
      rawExt && rawExt.length <= 4
        ? rawExt === 'JPEG'
          ? 'JPG'
          : rawExt
        : mime === 'image/png'
          ? 'PNG'
          : mime === 'image/webp'
            ? 'WEBP'
            : 'IMG';
    return {
      extLabel,
      category: 'image',
      accentColor: '#ea580c',
      badgeBgLight: 'rgba(234,88,12,0.12)',
    };
  }

  const dot = name.lastIndexOf('.');
  const rawExt = dot > 0 ? name.slice(dot + 1).toUpperCase() : '';
  return {
    extLabel: rawExt && rawExt.length <= 5 && /^[A-Z0-9]+$/.test(rawExt) ? rawExt : 'FILE',
    category: 'file',
    accentColor: '#475569',
    badgeBgLight: 'rgba(71,85,105,0.12)',
  };
}
