/**
 * React hook for infinite scroll/lazy loading pagination
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { logger } from "@/lib/logger";

interface UseInfiniteScrollProps<T> {
  fetcher: (skip: number, limit: number) => Promise<{
    data: T[];
    pagination: {
      total: number;
      limit: number;
      skip: number;
      hasMore: boolean;
    };
  }>;
  limit?: number;
  threshold?: number; // pixels from bottom before loading more
}

export const useInfiniteScroll = <T,>({
  fetcher,
  limit = 50,
  threshold = 200,
}: UseInfiniteScrollProps<T>) => {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const skipRef = useRef(0);
  const sentryRef = useRef<HTMLDivElement>(null);

  /**
   * Load more items
   */
  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;

    try {
      setLoading(true);
      setError(null);

      const response = await fetcher(skipRef.current, limit);

      setItems((prev) => [...prev, ...response.data]);
      setHasMore(response.pagination.hasMore);
      skipRef.current += limit;

      logger.debug("Infinite scroll loaded", {
        itemCount: response.data.length,
        total: response.pagination.total,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load more";
      setError(message);
      logger.error("Infinite scroll error", err as Error);
    } finally {
      setLoading(false);
    }
  }, [fetcher, limit, loading, hasMore]);

  /**
   * Setup intersection observer for lazy loading
   */
  useEffect(() => {
    if (!sentryRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !loading && hasMore) {
          loadMore();
        }
      },
      { rootMargin: `${threshold}px` }
    );

    observer.observe(sentryRef.current);

    return () => observer.disconnect();
  }, [loadMore, loading, hasMore, threshold]);

  /**
   * Reload from scratch
   */
  const reload = useCallback(async () => {
    setItems([]);
    skipRef.current = 0;
    setError(null);
    setHasMore(true);
    setLoading(true);

    try {
      const response = await fetcher(0, limit);
      setItems(response.data);
      setHasMore(response.pagination.hasMore);
      skipRef.current = limit;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load";
      setError(message);
      logger.error("Infinite scroll reload error", err as Error);
    } finally {
      setLoading(false);
    }
  }, [fetcher, limit]);

  return {
    items,
    loading,
    error,
    hasMore,
    sentryRef,
    loadMore,
    reload,
  };
};
