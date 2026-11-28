/**
 * React hook for using the caching system
 */

import { useEffect, useState } from "react";
import { cache, CACHE_TTL, CACHE_KEYS } from "@/lib/cache";
import { logger } from "@/lib/logger";

interface UseCacheOptions {
  ttl?: number;
  enabled?: boolean;
}

/**
 * Hook to cache API calls
 */
export const useCachedFetch = <T,>(
  key: string,
  fetcher: () => Promise<T>,
  options: UseCacheOptions = {}
) => {
  const { ttl = CACHE_TTL.MEDIUM, enabled = true } = options;
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const cachedData = cache.get<T>(key);
        if (cachedData !== null) {
          setData(cachedData);
          setLoading(false);
          return;
        }

        const result = await fetcher();
        cache.set(key, result, ttl);
        setData(result);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
        logger.error("Cache fetch failed", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [key, fetcher, ttl, enabled]);

  return { data, loading, error };
};

/**
 * Hook to invalidate cache entries
 */
export const useCacheInvalidation = () => {
  const invalidate = (key: string) => {
    cache.remove(key);
    logger.debug("Cache invalidated", { key });
  };

  const invalidateByPrefix = (prefix: string) => {
    // This would require tracking keys by prefix
    // For now, just clear all cache
    cache.clear();
    logger.debug("Cache cleared");
  };

  const clearAll = () => {
    cache.clear();
    logger.debug("All cache cleared");
  };

  return { invalidate, invalidateByPrefix, clearAll };
};
