import { useCallback, useEffect, useMemo, useState } from "react";

type GuardedLoadResult<T> = {
  request: {
    load: () => Promise<T | undefined>;
    enabled: boolean;
  };
  data: T | undefined;
  loading: boolean;
  failed: boolean;
};

export function useGuardedLoad<T>(
  load: () => Promise<T | undefined>,
  enabled = true,
): {
  data: T | undefined;
  loading: boolean;
  failed: boolean;
  setData: (data: T | undefined) => void;
} {
  const request = useMemo(() => ({ load, enabled }), [enabled, load]);
  const [result, setResult] = useState<GuardedLoadResult<T>>({
    request,
    data: undefined,
    loading: true,
    failed: false,
  });
  const setData = useCallback((data: T | undefined) => {
    setResult((current) => ({ ...current, data }));
  }, []);

  useEffect(() => {
    let active = true;

    if (request.enabled) {
      void request
        .load()
        .then((data) => {
          if (!active) return;
          setResult({
            request,
            data,
            loading: false,
            failed: data === undefined,
          });
        })
        .catch(() => {
          if (!active) return;
          setResult({ request, data: undefined, loading: false, failed: true });
        });
    }

    return () => {
      active = false;
    };
  }, [request]);

  const isCurrentLoad = result.request === request;
  return {
    data: request.enabled && isCurrentLoad ? result.data : undefined,
    loading: request.enabled && (!isCurrentLoad || result.loading),
    failed: request.enabled && isCurrentLoad && result.failed,
    setData,
  };
}
