import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatClassGradeLabel,
  getTextbookCacheFileName,
  hasPdfMagicBytes,
  resolveMobilePdfViewerUrl,
  resolveMobileTextbookDownloadUrl,
  resolveMobileTextbookExternalViewUrl,
} from './textbook-helpers.ts';

describe('textbook-helpers', () => {
  it('uses Google Drive preview URL directly on Android, iOS, and web', () => {
    const book = {
      pdfUrl: 'https://drive.google.com/file/d/ABC123/view',
      embedUrl: 'https://drive.google.com/file/d/ABC123/preview',
      isGoogleDrive: true,
    };
    assert.equal(
      resolveMobilePdfViewerUrl(book, 'android', 'https://api.example.com'),
      'https://drive.google.com/file/d/ABC123/preview',
    );
    assert.equal(
      resolveMobilePdfViewerUrl(book, 'ios', 'https://api.example.com'),
      'https://drive.google.com/file/d/ABC123/preview',
    );
    assert.equal(
      resolveMobilePdfViewerUrl(book, 'web', 'https://api.example.com'),
      'https://drive.google.com/file/d/ABC123/preview',
    );
  });

  it('normalizes legacy Google Drive download URLs to confirm=t usercontent endpoint', () => {
    assert.equal(
      resolveMobileTextbookDownloadUrl(
        'https://drive.google.com/uc?export=download&id=DRIVE_XYZ_1',
        'https://api.example.com',
      ),
      'https://drive.usercontent.google.com/download?id=DRIVE_XYZ_1&export=download&confirm=t',
    );
    assert.equal(
      resolveMobileTextbookExternalViewUrl(
        {
          pdfUrl: 'https://drive.google.com/file/d/DRIVE_XYZ_1/view?usp=drive_link',
          embedUrl: 'https://drive.google.com/file/d/DRIVE_XYZ_1/preview',
          downloadUrl: 'https://drive.google.com/uc?export=download&id=DRIVE_XYZ_1',
          isGoogleDrive: true,
        },
        'https://api.example.com',
      ),
      'https://drive.google.com/file/d/DRIVE_XYZ_1/view',
    );
  });

  it('wraps direct PDFs with Google Docs Viewer on Android and keeps direct on iOS/web', () => {
    const book = {
      pdfUrl: '/static/uploads/tenants/tenant_default/platform/textbooks/pdfs/math6.pdf',
      embedUrl: '/static/uploads/tenants/tenant_default/platform/textbooks/pdfs/math6.pdf',
      isGoogleDrive: false,
    };
    const expectedDirect =
      'https://api.example.com/static/uploads/tenants/tenant_default/platform/textbooks/pdfs/math6.pdf';
    assert.equal(
      resolveMobilePdfViewerUrl(book, 'ios', 'https://api.example.com'),
      expectedDirect,
    );
    assert.equal(
      resolveMobilePdfViewerUrl(book, 'web', 'https://api.example.com'),
      expectedDirect,
    );
    assert.equal(
      resolveMobilePdfViewerUrl(book, 'android', 'https://api.example.com'),
      `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(expectedDirect)}`,
    );
  });

  it('formats EN/BN class grade labels and safe PDF cache filenames', () => {
    assert.equal(formatClassGradeLabel(0, 'en'), 'Pre-Primary');
    assert.equal(formatClassGradeLabel(6, 'en'), 'Class 6');
    assert.equal(formatClassGradeLabel(6, 'bn'), '৬ষ্ঠ শ্রেণি');
    assert.equal(
      getTextbookCacheFileName({
        id: 'tb_1',
        classGrade: 6,
        academicYear: 2026,
        title: 'Mathematics (Class 6)!',
      }),
      'nctb-c6-2026-mathematics-class-6.pdf',
    );
  });

  it('validates %PDF- magic bytes and rejects HTML/truncated responses', () => {
    const encoder = new TextEncoder();
    assert.equal(hasPdfMagicBytes(encoder.encode('%PDF-1.6\n')), true);
    assert.equal(hasPdfMagicBytes(encoder.encode('<!DOCTYPE html>')), false);
    assert.equal(hasPdfMagicBytes(encoder.encode('%PD')), false);
    assert.equal(hasPdfMagicBytes(null), false);
  });
});
