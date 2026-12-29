#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const LOCALES_DIR = path.join(ROOT_DIR, 'src', 'locales');
const CONFIG_FILE = path.join(ROOT_DIR, 'src', 'i18n', 'config.ts');
const SRC_DIR = path.join(ROOT_DIR, 'src');

const LANGUAGES = ['en', 'bn'];
const errors = [];

function addError(msg) {
  errors.push(msg);
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    addError(`Invalid/unreadable JSON ${path.relative(ROOT_DIR, filePath)}: ${err.message}`);
    return null;
  }
}

function extractVars(str) {
  const found = new Set();
  const regex = /\{\{\s*-?\s*([a-zA-Z0-9_.-]+)(?:,\s*[^}]+)?\s*\}\}/g;
  let m;
  while ((m = regex.exec(str)) !== null) {
    found.add(m[1]);
  }
  return [...found].sort();
}

function parseRegisteredNamespaces() {
  const src = fs.readFileSync(CONFIG_FILE, 'utf8');
  const block = src.match(/MOBILE_I18N_NAMESPACES\s*=\s*\[([\s\S]*?)\]\s*as const/);
  const out = [];
  const regex = /'([a-zA-Z0-9_-]+)'/g;
  let m;
  while ((m = regex.exec(block?.[1] ?? '')) !== null) {
    out.push(m[1]);
  }
  return out;
}

function walkSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['locales', 'node_modules', '.expo', 'dist', 'build-output', 'assets'].includes(entry.name)) {
        continue;
      }
      walkSourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

const registered = parseRegisteredNamespaces().sort();
const enKeyOwner = new Map();
const allEnKeys = new Set();
let totalKeys = 0;

for (const lang of LANGUAGES) {
  const dir = path.join(LOCALES_DIR, lang);
  if (!fs.existsSync(dir)) {
    addError(`Missing locale directory: ${path.relative(ROOT_DIR, dir)}`);
    continue;
  }
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''))
    .sort();
  if (JSON.stringify(files) !== JSON.stringify(registered)) {
    addError(
      `Namespace mismatch for "${lang}": found [${files.join(', ')}] vs config [${registered.join(', ')}]`,
    );
  }
}

for (const ns of registered) {
  const en = readJson(path.join(LOCALES_DIR, 'en', `${ns}.json`));
  const bn = readJson(path.join(LOCALES_DIR, 'bn', `${ns}.json`));
  if (!en || !bn) continue;

  const enKeys = Object.keys(en).sort();
  const bnKeys = Object.keys(bn).sort();

  const missingBn = enKeys.filter((k) => !Object.prototype.hasOwnProperty.call(bn, k));
  const extraBn = bnKeys.filter((k) => !Object.prototype.hasOwnProperty.call(en, k));
  if (missingBn.length) addError(`${ns}.json missing in BN: ${missingBn.join(', ')}`);
  if (extraBn.length) addError(`${ns}.json extra in BN: ${extraBn.join(', ')}`);

  for (const key of enKeys) {
    if (enKeyOwner.has(key)) {
      addError(`Duplicate key "${key}" found in both ${enKeyOwner.get(key)}.json and ${ns}.json`);
    } else {
      enKeyOwner.set(key, ns);
    }
    allEnKeys.add(key);
    totalKeys += 1;

    const enVal = en[key];
    const bnVal = bn[key];
    if (typeof enVal !== 'string' || !enVal.trim()) {
      addError(`Empty/non-string EN value at ${ns}.json -> "${key}"`);
      continue;
    }
    if (typeof bnVal !== 'string' || !bnVal.trim()) {
      addError(`Empty/non-string BN value at ${ns}.json -> "${key}"`);
      continue;
    }
    const enVars = extractVars(enVal);
    const bnVars = extractVars(bnVal);
    if (JSON.stringify(enVars) !== JSON.stringify(bnVars)) {
      addError(
        `Placeholder mismatch at ${ns}.json -> "${key}": EN=${JSON.stringify(enVars)} vs BN=${JSON.stringify(bnVars)}`,
      );
    }
  }
}

// Verify static t('...') and i18n.t('...') calls exist in some namespace
const sourceFiles = walkSourceFiles(SRC_DIR);
const appTsx = path.join(ROOT_DIR, 'App.tsx');
if (fs.existsSync(appTsx)) sourceFiles.push(appTsx);

const missingUsed = new Map();
for (const file of sourceFiles) {
  const txt = fs.readFileSync(file, 'utf8');
  const matches = [...txt.matchAll(/\b(?:i18n\.)?t\(\s*(['"])((?:\\.|(?!\1).)*)\1/g)];
  for (const m of matches) {
    const key = m[2].replace(/\\(['"])/g, '$1');
    if (!allEnKeys.has(key)) {
      if (!missingUsed.has(key)) missingUsed.set(key, path.relative(ROOT_DIR, file));
    }
  }
}

for (const [key, rel] of missingUsed.entries()) {
  addError(`Missing translation key "${key}" referenced in ${rel}`);
}

if (errors.length > 0) {
  console.error(`[i18n:check] FAILED with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `[i18n:check] OK — ${registered.length} namespaces, ${totalKeys} unique keys, ${sourceFiles.length} source files checked, 0 errors.`,
);
