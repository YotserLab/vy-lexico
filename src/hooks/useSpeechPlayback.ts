import { useCallback, useEffect, useRef, useState } from 'react';
import { speechService } from '../services/speechService';

export function useSpeechPlayback() {
  const [loadingKeys, setLoadingKeys] = useState<ReadonlySet<string>>(new Set());
  const requestIdsRef = useRef(new Map<string, number>());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const speak = useCallback((key: string, text: string, rate?: number) => {
    const requestId = (requestIdsRef.current.get(key) ?? 0) + 1;
    requestIdsRef.current.set(key, requestId);
    setLoadingKeys((current) => {
      if (current.has(key)) return current;
      const next = new Set(current);
      next.add(key);
      return next;
    });

    const finishLoading = () => {
      if (!mountedRef.current) return;
      if (requestIdsRef.current.get(key) !== requestId) return;
      setLoadingKeys((current) => {
        if (!current.has(key)) return current;
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    };

    void speechService.speakEnglish(text, rate).then(finishLoading, finishLoading);
  }, []);

  const isLoading = useCallback(
    (key: string) => loadingKeys.has(key),
    [loadingKeys],
  );

  return { speak, isLoading };
}
