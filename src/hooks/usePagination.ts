/**
 * React hook for managing pagination state
 */

import { useState, useCallback } from "react";

export interface PaginationState {
  currentPage: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

interface UsePaginationProps {
  initialLimit?: number;
  initialPage?: number;
}

export const usePagination = ({
  initialLimit = 20,
  initialPage = 1,
}: UsePaginationProps = {}) => {
  const [pagination, setPagination] = useState<PaginationState>({
    currentPage: initialPage,
    limit: initialLimit,
    total: 0,
    hasMore: false,
  });

  /**
   * Update pagination state from API response
   */
  const setPaginationData = useCallback(
    (data: { total: number; limit: number; skip: number }) => {
      const currentPage = Math.floor(data.skip / data.limit) + 1;
      const hasMore = data.skip + data.limit < data.total;

      setPagination({
        currentPage,
        limit: data.limit,
        total: data.total,
        hasMore,
      });
    },
    []
  );

  /**
   * Go to next page
   */
  const nextPage = useCallback(() => {
    if (pagination.hasMore) {
      setPagination((prev) => ({
        ...prev,
        currentPage: prev.currentPage + 1,
      }));
    }
  }, [pagination.hasMore]);

  /**
   * Go to previous page
   */
  const prevPage = useCallback(() => {
    if (pagination.currentPage > 1) {
      setPagination((prev) => ({
        ...prev,
        currentPage: prev.currentPage - 1,
      }));
    }
  }, [pagination.currentPage]);

  /**
   * Go to specific page
   */
  const goToPage = useCallback((page: number) => {
    if (page >= 1) {
      setPagination((prev) => ({
        ...prev,
        currentPage: page,
      }));
    }
  }, []);

  /**
   * Reset pagination
   */
  const reset = useCallback(() => {
    setPagination({
      currentPage: initialPage,
      limit: initialLimit,
      total: 0,
      hasMore: false,
    });
  }, [initialPage, initialLimit]);

  /**
   * Calculate skip value for API
   */
  const getSkip = useCallback(() => {
    return (pagination.currentPage - 1) * pagination.limit;
  }, [pagination.currentPage, pagination.limit]);

  /**
   * Get total pages
   */
  const getTotalPages = useCallback(() => {
    return Math.ceil(pagination.total / pagination.limit);
  }, [pagination.total, pagination.limit]);

  return {
    ...pagination,
    setPaginationData,
    nextPage,
    prevPage,
    goToPage,
    reset,
    getSkip,
    getTotalPages,
  };
};
