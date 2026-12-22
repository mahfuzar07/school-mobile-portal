import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/apiClient';
import { buildTenantSearchPath } from '../lib/tenant-helpers';
import type { ResolvedTenantWorkspace } from '../types/saas';

export function useTenantSearch(query: string) {
  const [results, setResults] = useState<ResolvedTenantWorkspace[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    const path = buildTenantSearchPath(trimmed);
    if (!path) {
      setResults([]);
      setSearching(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setSearching(true);
    setError(null);

    const timer = setTimeout(() => {
      apiRequest<ResolvedTenantWorkspace[]>(path, { method: 'GET' }, false)
        .then((response) => {
          if (cancelled) return;
          setResults(Array.isArray(response) ? response : []);
          setSearching(false);
        })
        .catch((err) => {
          if (cancelled) return;
          setResults([]);
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to search schools right now.',
          );
          setSearching(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return { results, searching, error };
}
