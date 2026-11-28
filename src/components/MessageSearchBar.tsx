"use client";

/**
 * Message Search Bar Component
 * Search for messages in current conversation
 */

import React, { useState, useCallback } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import clsx from "clsx";

interface MessageSearchBarProps {
  onSearch: (query: string) => Promise<void>;
  onClear?: () => void;
  loading?: boolean;
  resultCount?: number;
  currentResult?: number;
}

export const MessageSearchBar: React.FC<MessageSearchBarProps> = ({
  onSearch,
  onClear,
  loading = false,
  resultCount = 0,
  currentResult = 0,
}) => {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = useCallback(
    async (value: string) => {
      setQuery(value);
      if (value.trim().length < 2) {
        onClear?.();
        return;
      }

      setIsSearching(true);
      try {
        await onSearch(value);
      } finally {
        setIsSearching(false);
      }
    },
    [onSearch, onClear]
  );

  const handleClear = () => {
    setQuery("");
    onClear?.();
  };

  return (
    <div className={clsx(
      "flex items-center gap-2 px-4 py-2",
      "bg-white dark:bg-slate-900",
      "border-b border-slate-200 dark:border-slate-700"
    )}>
      <Search className="w-5 h-5 text-slate-400" />
      
      <div className="flex-1 relative">
        <input
          type="text"
          placeholder="Search messages..."
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          className={clsx(
            "w-full px-3 py-2 bg-transparent",
            "text-slate-900 dark:text-white",
            "placeholder-slate-500 dark:placeholder-slate-400",
            "outline-none border-none"
          )}
          disabled={loading || isSearching}
        />

        {query && (
          <button
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
            aria-label="Clear search"
          >
            <X className="w-4 h-4 text-slate-400" />
          </button>
        )}
      </div>

      {/* Loading indicator */}
      {(loading || isSearching) && (
        <Spinner size="sm" variant="primary" />
      )}

      {/* Result counter */}
      {query && resultCount > 0 && !loading && !isSearching && (
        <span className="text-sm text-slate-600 dark:text-slate-400 whitespace-nowrap">
          {currentResult} of {resultCount}
        </span>
      )}
    </div>
  );
};

MessageSearchBar.displayName = "MessageSearchBar";
