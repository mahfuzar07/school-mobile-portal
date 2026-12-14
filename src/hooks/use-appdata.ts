import { useCallback, useMemo } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { apiRequest } from '../lib/apiClient';
import {
  buildUrl,
  normalizeKey,
  unwrapPayload,
  type Id,
  type QueryParams,
  type RouteParams,
} from './use-appdata.helpers';

export type Method = 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type ResponseType = 'array' | 'single';

export interface MutateOptions<T> {
  payload?: Partial<T>;
  action?: string;
  id?: Id;
  method?: 'PATCH' | 'PUT';
}

export interface UseAppDataOptions<T, TResponse extends ResponseType> {
  key: string | QueryKey;
  api: string;
  routeParams?: RouteParams;
  queryParams?: QueryParams;
  enabled?: boolean;
  staleTime?: number;
  invalidateKeys?: (string | QueryKey)[];
  responseType: TResponse;
  onSuccess?: (
    data: TResponse extends 'array' ? T[] : T | undefined,
    method: Method,
  ) => void;
  onError?: (error: Error, method?: Method) => void;
}

export interface UseAppDataResult<T, TResponse extends ResponseType> {
  data: TResponse extends 'array' ? T[] | undefined : T | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isMutating: boolean;
  isError: boolean;
  error: Error | null;
  create: (options?: MutateOptions<T>) => Promise<T | undefined>;
  update: (options?: MutateOptions<T>) => Promise<T | undefined>;
  remove: (options?: { id?: Id; action?: string }) => Promise<void>;
  refetch: () => Promise<TResponse extends 'array' ? T[] : T | undefined>;
}

export function useAppData<T, TResponse extends ResponseType = 'array'>(
  options: UseAppDataOptions<T, TResponse>,
): UseAppDataResult<T, TResponse> {
  const {
    key,
    api: path,
    routeParams,
    queryParams,
    enabled = true,
    staleTime = 60 * 1000,
    invalidateKeys = [],
    responseType,
    onSuccess,
    onError,
  } = options;

  const queryClient = useQueryClient();
  const queryKey = useMemo(
    () => [...normalizeKey(key), routeParams ?? null, queryParams ?? null],
    [key, routeParams, queryParams],
  );
  const url = useMemo(
    () => buildUrl(path, routeParams, queryParams),
    [path, routeParams, queryParams],
  );

  const query = useQuery<TResponse extends 'array' ? T[] : T, Error>({
    queryKey,
    enabled,
    staleTime,
    queryFn: async () => {
      const res = await apiRequest<unknown>(url, { method: 'GET' });
      const unwrapped = unwrapPayload<unknown>(res);
      if (responseType === 'array') {
        return (Array.isArray(unwrapped) ? unwrapped : []) as TResponse extends 'array'
          ? T[]
          : T;
      }
      return unwrapped as TResponse extends 'array' ? T[] : T;
    },
  });

  const invalidateAll = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: normalizeKey(key) });
    await Promise.all(
      invalidateKeys.map((k) =>
        queryClient.invalidateQueries({ queryKey: normalizeKey(k) }),
      ),
    );
  }, [queryClient, key, invalidateKeys]);

  const mutation = useMutation<
    T | undefined,
    Error,
    { method: Method; id?: Id; payload?: Partial<T>; action?: string }
  >({
    mutationFn: async ({ method, id, payload, action }) => {
      let targetUrl = buildUrl(path, routeParams);
      if (id !== undefined) targetUrl = `${targetUrl}/${encodeURIComponent(String(id))}`;
      if (action) targetUrl = `${targetUrl}/${action.replace(/^\/+/, '')}`;

      const res = await apiRequest<unknown>(targetUrl, {
        method,
        ...(payload ? { body: JSON.stringify(payload) } : {}),
      });
      return unwrapPayload<T>(res);
    },
    onSuccess: async (result, vars) => {
      await invalidateAll();
      onSuccess?.(
        result as TResponse extends 'array' ? T[] : T | undefined,
        vars.method,
      );
    },
    onError: (err, vars) => {
      onError?.(err, vars.method);
    },
  });

  const create = useCallback(
    (opts?: MutateOptions<T>) =>
      mutation.mutateAsync({
        method: 'POST',
        payload: opts?.payload,
        action: opts?.action,
        id: opts?.id,
      }),
    [mutation],
  );

  const update = useCallback(
    (opts?: MutateOptions<T>) =>
      mutation.mutateAsync({
        method: opts?.method ?? 'PATCH',
        id: opts?.id,
        payload: opts?.payload,
        action: opts?.action,
      }),
    [mutation],
  );

  const remove = useCallback(
    async (opts?: { id?: Id; action?: string }) => {
      await mutation.mutateAsync({
        method: 'DELETE',
        id: opts?.id,
        action: opts?.action,
      });
    },
    [mutation],
  );

  const refetch = useCallback(async () => {
    const res = await query.refetch();
    return res.data as TResponse extends 'array' ? T[] : T | undefined;
  }, [query]);

  return {
    data: query.data as TResponse extends 'array' ? T[] | undefined : T | undefined,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isMutating: mutation.isPending,
    isError: query.isError,
    error: query.error ?? null,
    create,
    update,
    remove,
    refetch,
  };
}
