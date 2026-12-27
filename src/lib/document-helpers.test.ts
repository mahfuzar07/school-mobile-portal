import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractDocumentNameFromUrl,
  formatDocumentSize,
  getDocumentTypeMeta,
  resolvePublicAssetUrl,
  safeDownloadFileName,
} from './document-helpers.ts';

describe('document-helpers', () => {
  it('resolves relative backend upload paths to static served URLs', () => {
    assert.equal(
      resolvePublicAssetUrl(
        'public/uploads/tenants/t1/notices/attachments/routine.pdf',
        'https://api.projuktik-school.com/',
      ),
      'https://api.projuktik-school.com/static/uploads/tenants/t1/notices/attachments/routine.pdf',
    );
    assert.equal(
      resolvePublicAssetUrl(
        '/static/uploads/tenants/t1/calendar/a.png',
        'http://localhost:5000',
      ),
      'http://localhost:5000/static/uploads/tenants/t1/calendar/a.png',
    );
    assert.equal(
      resolvePublicAssetUrl(
        'https://cdn.example.com/file.pdf',
        'http://localhost:5000',
      ),
      'https://cdn.example.com/file.pdf',
    );
    assert.equal(resolvePublicAssetUrl(null, 'http://localhost:5000'), '');
  });

  it('classifies document types accurately for badges and icons', () => {
    const pdf = getDocumentTypeMeta('exam-routine.pdf', 'application/pdf');
    assert.equal(pdf.category, 'pdf');
    assert.equal(pdf.extLabel, 'PDF');

    const sheet = getDocumentTypeMeta('marks.xlsx', null);
    assert.equal(sheet.category, 'spreadsheet');
    assert.equal(sheet.extLabel, 'XLSX');

    const doc = getDocumentTypeMeta('circular.docx', null);
    assert.equal(doc.category, 'word');
    assert.equal(doc.extLabel, 'DOCX');

    const img = getDocumentTypeMeta('poster.jpeg', 'image/jpeg');
    assert.equal(img.category, 'image');
    assert.equal(img.extLabel, 'JPG');

    const unknown = getDocumentTypeMeta('file.bin', 'application/octet-stream');
    assert.equal(unknown.category, 'file');
    assert.equal(unknown.extLabel, 'BIN');
  });

  it('sanitizes filenames and formats byte sizes cleanly', () => {
    assert.equal(safeDownloadFileName('exam:routine/2026?.pdf'), 'exam_routine_2026_.pdf');
    assert.equal(safeDownloadFileName('   '), 'attachment');
    assert.equal(formatDocumentSize(0), '');
    assert.equal(formatDocumentSize(512), '512 B');
    assert.equal(formatDocumentSize(2048), '2.0 KB');
    assert.equal(formatDocumentSize(2 * 1024 * 1024), '2.00 MB');
    assert.equal(
      extractDocumentNameFromUrl('https://cdn.example.com/a/My%20Routine.pdf?v=1'),
      'My Routine.pdf',
    );
  });
});
