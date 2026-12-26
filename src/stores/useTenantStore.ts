import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { applySchoolDefaultLanguage } from '../i18n';
import { ApiRequestError, apiRequest } from '../lib/apiClient';
import {
  buildTenantResolveFallbackPath,
  buildTenantResolvePath,
} from '../lib/tenant-helpers';
import type { ResolvedTenantWorkspace } from '../types/saas';
import { useThemeStore } from './useThemeStore';

function applyTenantClientDefaults(tenant: ResolvedTenantWorkspace | null) {
  if (!tenant?.branding) return;
  useThemeStore.getState().applySchoolDefault(tenant.branding.defaultTheme);
  void applySchoolDefaultLanguage(tenant.branding.defaultLanguage);
}

const SELECTED_TENANT_KEY = 'educore_selected_tenant';

interface TenantState {
  tenant: ResolvedTenantWorkspace | null;
  hydrated: boolean;
  resolving: boolean;
  error: string | null;
  hydrate: () => Promise<ResolvedTenantWorkspace | null>;
  resolveSchool: (rawInput: string) => Promise<ResolvedTenantWorkspace>;
  setTenant: (tenant: ResolvedTenantWorkspace | null) => Promise<void>;
  clearTenant: () => Promise<void>;
  clearError: () => void;
}

function isValidTenant(value: unknown): value is ResolvedTenantWorkspace {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<ResolvedTenantWorkspace>;
  return Boolean(item.id && item.slug && item.name);
}

export const useTenantStore = create<TenantState>((set) => ({
  tenant: null,
  hydrated: false,
  resolving: false,
  error: null,

  hydrate: async () => {
    try {
      const raw = await SecureStore.getItemAsync(SELECTED_TENANT_KEY);
      if (!raw) {
        set({ tenant: null, hydrated: true });
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      if (isValidTenant(parsed)) {
        applyTenantClientDefaults(parsed);
        set({ tenant: parsed, hydrated: true });
        return parsed;
      }
      await SecureStore.deleteItemAsync(SELECTED_TENANT_KEY);
      set({ tenant: null, hydrated: true });
      return null;
    } catch {
      set({ tenant: null, hydrated: true });
      return null;
    }
  },

  resolveSchool: async (rawInput: string) => {
    const primaryPath = buildTenantResolvePath(rawInput);
    if (!primaryPath) {
      const msg = 'Enter a valid school code, slug, or domain.';
      set({ error: msg });
      throw new Error(msg);
    }

    set({ resolving: true, error: null });
    try {
      let resolved: ResolvedTenantWorkspace;
      try {
        resolved = await apiRequest<ResolvedTenantWorkspace>(
          primaryPath,
          { method: 'GET' },
          false,
        );
      } catch (err) {
        const fallbackPath = buildTenantResolveFallbackPath(rawInput);
        if (err instanceof ApiRequestError && err.status === 404 && fallbackPath) {
          resolved = await apiRequest<ResolvedTenantWorkspace>(
            fallbackPath,
            { method: 'GET' },
            false,
          );
        } else {
          throw err;
        }
      }

      await SecureStore.setItemAsync(SELECTED_TENANT_KEY, JSON.stringify(resolved));
      applyTenantClientDefaults(resolved);
      set({ tenant: resolved, resolving: false, error: null });
      return resolved;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not find a school workspace matching that code or slug.';
      set({ resolving: false, error: msg });
      throw err instanceof Error ? err : new Error(msg);
    }
  },

  setTenant: async (tenant) => {
    if (!tenant) {
      await SecureStore.deleteItemAsync(SELECTED_TENANT_KEY).catch(() => {});
      set({ tenant: null, error: null });
      return;
    }
    await SecureStore.setItemAsync(SELECTED_TENANT_KEY, JSON.stringify(tenant));
    applyTenantClientDefaults(tenant);
    set({ tenant, error: null });
  },

  clearTenant: async () => {
    await SecureStore.deleteItemAsync(SELECTED_TENANT_KEY).catch(() => {});
    set({ tenant: null, error: null });
  },

  clearError: () => set({ error: null }),
}));
