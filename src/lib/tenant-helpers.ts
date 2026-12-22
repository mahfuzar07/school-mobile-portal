export type SchoolLookupKind = 'code' | 'slug' | 'host';

export interface ParsedSchoolLookup {
  kind: SchoolLookupKind;
  value: string;
}

const SCHOOL_CODE_PATTERN = /^[A-Za-z]{2,6}-\d{3,}$/;
const SCH_PREFIX_PATTERN = /^SCH[A-Z0-9-]*\d/i;

/**
 * Classifies user input (school code, slug, or hostname/URL) into the query
 * parameter expected by `GET /saas/tenants/resolve`.
 */
export function parseSchoolLookupInput(raw: string): ParsedSchoolLookup | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withoutProtocol = trimmed.replace(/^https?:\/\//i, '');
  const hostCandidate = withoutProtocol.split('/')[0]?.split('?')[0]?.split('#')[0]?.split(':')[0] ?? '';

  if (hostCandidate.includes('.')) {
    const normalizedHost = hostCandidate.toLowerCase().replace(/\.$/, '');
    if (!/^[a-z0-9.-]+$/.test(normalizedHost) || normalizedHost.startsWith('.') || normalizedHost.endsWith('.')) {
      return null;
    }
    return { kind: 'host', value: normalizedHost };
  }

  const token = hostCandidate.trim();
  if (!token) return null;

  if (SCHOOL_CODE_PATTERN.test(token) || SCH_PREFIX_PATTERN.test(token)) {
    return { kind: 'code', value: token.toUpperCase() };
  }

  const slug = token.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
  if (!slug) return null;

  return { kind: 'slug', value: slug };
}

export function buildTenantResolvePath(raw: string): string | null {
  const parsed = parseSchoolLookupInput(raw);
  if (!parsed) return null;
  return `/saas/tenants/resolve?${parsed.kind}=${encodeURIComponent(parsed.value)}`;
}

export function buildTenantResolveFallbackPath(raw: string): string | null {
  const parsed = parseSchoolLookupInput(raw);
  if (!parsed || parsed.kind === 'host') return null;

  if (parsed.kind === 'code') {
    const slug = parsed.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
    return slug ? `/saas/tenants/resolve?slug=${encodeURIComponent(slug)}` : null;
  }

  return `/saas/tenants/resolve?code=${encodeURIComponent(parsed.value.toUpperCase())}`;
}

export function buildTenantSearchPath(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 2) return null;
  return `/saas/tenants/search?q=${encodeURIComponent(trimmed)}`;
}

const PLATFORM_ROOT_DOMAIN = 'projuktik-school.com';
const RESERVED_SUBDOMAINS = new Set(['www', 'admin', 'app', 'api']);

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Extracts a school lookup token from onboarding links such as
 * `projuktik://join?school=greenfield`, `https://app.projuktik-school.com/join?code=SCH-1001`,
 * or `https://greenfield.projuktik-school.com/app`.
 */
export function extractSchoolFromDeepLink(url?: string | null): string | null {
  const raw = url?.trim();
  if (!raw) return null;

  const queryStart = raw.indexOf('?');
  if (queryStart >= 0) {
    const query = raw.slice(queryStart + 1).split('#')[0] ?? '';
    const params = new Map<string, string>();
    for (const pair of query.split('&')) {
      const [rawKey, ...rest] = pair.split('=');
      if (!rawKey) continue;
      params.set(safeDecode(rawKey).toLowerCase(), safeDecode(rest.join('=')).trim());
    }
    const explicit =
      params.get('school') ||
      params.get('tenant') ||
      params.get('slug') ||
      params.get('code') ||
      params.get('host');
    if (explicit) return explicit;
  }

  const hostMatch = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i.exec(raw);
  if (!hostMatch) return null;
  const host = hostMatch[1].split(':')[0]?.toLowerCase().replace(/\.$/, '');
  if (!host) return null;

  if (host.startsWith('admin.') || host.startsWith('app.') || host.startsWith('api.')) {
    const rest = host.slice(host.indexOf('.') + 1);
    if (rest === PLATFORM_ROOT_DOMAIN) return null;
  }

  if (host.endsWith(`.${PLATFORM_ROOT_DOMAIN}`)) {
    const slug = host.slice(0, -`.${PLATFORM_ROOT_DOMAIN}`.length);
    if (slug && !slug.includes('.') && !RESERVED_SUBDOMAINS.has(slug)) {
      return slug;
    }
  }

  return null;
}

export function getSchoolInitials(name?: string | null): string {
  const parts = (name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function doesSessionMatchTenant(
  userTenantId?: string | null,
  selectedTenantId?: string | null,
): boolean {
  if (!userTenantId || !selectedTenantId) return true;
  return userTenantId === selectedTenantId;
}
