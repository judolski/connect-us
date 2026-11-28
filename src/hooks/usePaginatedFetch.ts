/**
 * React hook for paginated API calls with caching
 */

import { useCallback, useState, useEffect } from "react";
import { usePagination } from "./usePagination";
import { logger } from "@/lib/logger";

interface UsePaginatedFetchProps<T> {
  fetcher: (skip: number, limit: number) => Promise<{
    data: T[];
    pagination: {
      total: number;
      limit: number;
      skip: number;
      hasMore: boolean;
    };
  }>;
  initialLimit?: number;
  cacheKey?: string;
}

export const usePaginatedFetch = <T,>({
  fetcher,
  initialLimit = 20,
  cacheKey,
}: UsePaginatedFetchProps<T>) => {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pagination = usePagination({ initialLimit });

  /**
   * Fetch data for current page
   */
  const fetchPage = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const skip = pagination.getSkip();
      const response = await fetcher(skip, pagination.limit);

      setData(response.data);
      pagination.setPaginationData(response.pagination);

      logger.debug("Paginated data fetched", {
        page: pagination.currentPage,
        itemCount: response.data.length,
        total: response.pagination.total,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch data";
      setError(message);
      logger.error("Paginated fetch error", err as Error);
    } finally {
      setLoading(false);
    }
  }, [fetcher, pagination]);

  /**
   * Fetch on page change
   */
  useEffect(() => {
    fetchPage();
  }, [pagination.currentPage]);

  /**
   * Refetch current page
   */
  const refetch = useCallback(() => {
    fetchPage();
  }, [fetchPage]);

  return {
    data,
    loading,
    error,
    ...pagination,
    refetch,
  };
};
