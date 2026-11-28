/**
 * React hook for searching messages in a conversation
 */

import { useState, useCallback } from "react";
import api from "@/lib/axios";
import { logger } from "@/lib/logger";
import { Message } from "@/types/message";

interface SearchResult {
  success: boolean;
  data: Message[];
  pagination: {
    total: number;
    limit: number;
    skip: number;
    hasMore: boolean;
  };
}

interface UseMessageSearchProps {
  receiverId: string | null;
}

export const useMessageSearch = ({ receiverId }: UseMessageSearchProps) => {
  const [results, setResults] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentQuery, setCurrentQuery] = useState("");
  const [pagination, setPagination] = useState({
    total: 0,
    limit: 50,
    skip: 0,
    hasMore: false,
  });

  /**
   * Search messages
   */
  const search = useCallback(
    async (query: string, skip = 0) => {
      if (!query.trim() || !receiverId) {
        setResults([]);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        setCurrentQuery(query);

        const response = await api.get<SearchResult>("/api/messages/search", {
          params: {
            q: query,
            receiverId,
            skip,
            limit: 50,
          },
        });

        if (response.data.success) {
          setResults(response.data.data || []);
          setPagination(response.data.pagination);
          logger.debug("Message search completed", {
            query,
            resultCount: response.data.data?.length,
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Search failed";
        setError(message);
        logger.error("Message search error", err as Error);
      } finally {
        setLoading(false);
      }
    },
    [receiverId]
  );

  /**
   * Load more results
   */
  const loadMore = useCallback(() => {
    if (!pagination.hasMore || loading) return;
    search(currentQuery, pagination.skip + pagination.limit);
  }, [search, currentQuery, pagination, loading]);

  /**
   * Clear search
   */
  const clear = useCallback(() => {
    setResults([]);
    setError(null);
    setCurrentQuery("");
    setPagination({ total: 0, limit: 50, skip: 0, hasMore: false });
  }, []);

  return {
    results,
    loading,
    error,
    pagination,
    search,
    loadMore,
    clear,
  };
};
