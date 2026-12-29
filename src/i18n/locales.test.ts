import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOBILE_I18N_NAMESPACES } from './config.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCALES_DIR = path.resolve(__dirname, '../locales');

function extractVars(str: string): string[] {
  const found = new Set<string>();
  const regex = /\{\{\s*-?\s*([a-zA-Z0-9_.-]+)(?:,\s*[^}]+)?\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(str)) !== null) {
    found.add(match[1]);
  }
  return [...found].sort();
}

describe('Mobile i18n EN/BN domain JSON resources', () => {
  it('keeps EN and BN namespaces, keys, placeholders synchronized with zero cross-namespace duplicates', () => {
    const enFiles = fs
      .readdirSync(path.join(LOCALES_DIR, 'en'))
      .filter((f) => f.endsWith('.json'))
      .sort();
    const bnFiles = fs
      .readdirSync(path.join(LOCALES_DIR, 'bn'))
      .filter((f) => f.endsWith('.json'))
      .sort();

    assert.deepEqual(enFiles, bnFiles);
    assert.deepEqual(
      enFiles.map((f) => f.replace(/\.json$/, '')).sort(),
      [...MOBILE_I18N_NAMESPACES].sort(),
    );

    const seenKeys = new Map<string, string>();
    for (const file of enFiles) {
      const enData = JSON.parse(
        fs.readFileSync(path.join(LOCALES_DIR, 'en', file), 'utf8'),
      ) as Record<string, string>;
      const bnData = JSON.parse(
        fs.readFileSync(path.join(LOCALES_DIR, 'bn', file), 'utf8'),
      ) as Record<string, string>;

      assert.deepEqual(
        Object.keys(enData).sort(),
        Object.keys(bnData).sort(),
        `Key mismatch in ${file}`,
      );

      for (const [key, enVal] of Object.entries(enData)) {
        assert.equal(
          seenKeys.has(key),
          false,
          `Duplicate key "${key}" in ${seenKeys.get(key)} and ${file}`,
        );
        seenKeys.set(key, file);

        const bnVal = bnData[key];
        assert.ok(
          typeof enVal === 'string' && enVal.trim().length > 0,
          `Empty EN string at ${file}:${key}`,
        );
        assert.ok(
          typeof bnVal === 'string' && bnVal.trim().length > 0,
          `Empty BN string at ${file}:${key}`,
        );
        assert.deepEqual(
          extractVars(enVal),
          extractVars(bnVal),
          `Interpolation mismatch at ${file}:${key}`,
        );
      }
    }
  });
});
