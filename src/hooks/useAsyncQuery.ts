import { useCallback, useEffect, useRef, useState } from 'react';

export type QueryStatus = 'loading' | 'empty' | 'error' | 'success';

export interface UseAsyncQueryOptions<T> {
  /** Key or dependency signature; changing it triggers a fetch while optionally keeping previous data. */
  queryKey: string;
  fetcher: (signal: AbortSignal) => Promise<T>;
  /** Preserve previously loaded data while refetching on queryKey change (stale-while-revalidate). */
  keepPreviousData?: boolean;
  isEmpty?: (data: T) => boolean;
}

export interface UseAsyncQueryResult<T> {
  data: T | undefined;
  status: QueryStatus;
  error: string | null;
  isInitialLoading: boolean;
  isRefetching: boolean;
  refetch: () => void;
}

export function useAsyncQuery<T>({
  queryKey,
  fetcher,
  keepPreviousData = true,
  isEmpty,
}: UseAsyncQueryOptions<T>): UseAsyncQueryResult<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [isFetching, setIsFetching] = useState<boolean>(true);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  const dataRef = useRef<T | undefined>(undefined);
  dataRef.current = data;

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const isEmptyRef = useRef(isEmpty);
  isEmptyRef.current = isEmpty;

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    if (!keepPreviousData) {
      setData(undefined);
      dataRef.current = undefined;
    }

    setIsFetching(true);
    setError(null);

    fetcherRef
      .current(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError(null);
        setIsFetching(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : 'Unable to load data.';
        setError(message);
        setIsFetching(false);
      });

    return () => {
      controller.abort();
    };
  }, [queryKey, refreshTick, keepPreviousData]);

  const hasData = data !== undefined;
  const isInitialLoading = isFetching && !hasData;
  const isRefetching = isFetching && hasData;

  let status: QueryStatus = 'loading';
  if (isInitialLoading) {
    status = 'loading';
  } else if (error && !hasData) {
    status = 'error';
  } else if (hasData && isEmptyRef.current?.(data)) {
    status = 'empty';
  } else if (hasData) {
    status = 'success';
  }

  return {
    data,
    status,
    error,
    isInitialLoading,
    isRefetching,
    refetch,
  };
}
