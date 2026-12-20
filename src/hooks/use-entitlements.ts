import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../lib/apiClient';
import { apiEndpoint } from '../lib/constants/apiEndpoint';
import {
  isFeatureAllowed,
  isTabEnabledByEntitlements,
} from '../lib/entitlement-helpers';
import { useAuthStore } from '../stores/useAuthStore';
import type { MobileEntitlementSnapshot } from '../types/saas';

export function useMobileEntitlements() {
  const status = useAuthStore((s) => s.status);
  const userId = useAuthStore((s) => s.user?.id);
  const tenantId = useAuthStore((s) => s.user?.tenantId);

  const query = useQuery<MobileEntitlementSnapshot>({
    queryKey: ['mobile-entitlements', userId ?? 'anon', tenantId ?? 'default'],
    queryFn: () =>
      apiRequest<MobileEntitlementSnapshot>(apiEndpoint.saas.entitlementsMe, {
        method: 'GET',
      }),
    enabled: status === 'authenticated' && Boolean(userId),
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });

  const snapshot = query.data ?? null;

  return {
    snapshot,
    isLoading: query.isLoading,
    isError: query.isError,
    planName: snapshot?.planName ?? null,
    planCode: snapshot?.planCode ?? null,
    subscriptionStatus: snapshot?.subscriptionStatus ?? null,
    isReadOnly: Boolean(snapshot?.isReadOnly),
    isFeatureEnabled: (featureKey: string | null | undefined) =>
      isFeatureAllowed(snapshot, featureKey),
    isTabEnabled: (tab: string) => isTabEnabledByEntitlements(tab, snapshot),
    refetch: query.refetch,
  };
}
