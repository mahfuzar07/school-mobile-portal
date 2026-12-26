export interface ResolvedTenantBranding {
  motto: string | null;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  locale: string;
  timezone: string;
  defaultLanguage?: 'en' | 'bn';
  defaultTheme?: 'light' | 'dark' | 'system';
}

export interface ResolvedTenantWorkspace {
  id: string;
  slug: string;
  code: string;
  name: string;
  status: string;
  area?: string | null;
  primaryDomain: string | null;
  branding: ResolvedTenantBranding;
}

export interface MobileEntitlementSnapshot {
  tenantId: string;
  subscriptionStatus: string | null;
  planCode: string | null;
  planName: string | null;
  isReadOnly: boolean;
  features: Record<string, boolean>;
  limits: Record<string, number | null>;
  usage: Record<string, number>;
}
