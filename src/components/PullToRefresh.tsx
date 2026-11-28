"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ArrowDown, RefreshCw } from "lucide-react";

interface PullToRefreshProps {
  children: React.ReactNode;
  onRefresh?: () => Promise<void> | void;
  threshold?: number;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  children,
  onRefresh,
  threshold = 65,
}) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const touchStartY = useRef<number | null>(null);
  const isPulling = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setPullDistance(threshold);

    try {
      if (onRefresh) {
        await onRefresh();
      } else {
        // Default PWA behavior: reload current page and fetch fresh data
        if (typeof window !== "undefined") {
          window.location.reload();
          return;
        }
      }
    } catch {
      // Fallback
    } finally {
      setTimeout(() => {
        setIsRefreshing(false);
        setPullDistance(0);
      }, 500);
    }
  }, [onRefresh, threshold]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const findScrollableParent = (el: HTMLElement | null): HTMLElement | null => {
      let current = el;
      while (current && current !== container) {
        const overflowY = window.getComputedStyle(current).overflowY;
        if (
          (overflowY === "auto" || overflowY === "scroll") &&
          current.scrollHeight > current.clientHeight
        ) {
          return current;
        }
        current = current.parentElement;
      }
      return null;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isRefreshing) return;
      const scrollable = findScrollableParent(e.target as HTMLElement);
      const scrollTop = scrollable ? scrollable.scrollTop : container.scrollTop;

      if (scrollTop <= 2) {
        touchStartY.current = e.touches[0].clientY;
        isPulling.current = true;
      } else {
        touchStartY.current = null;
        isPulling.current = false;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isPulling.current || touchStartY.current === null || isRefreshing) return;

      const currentY = e.touches[0].clientY;
      const diffY = currentY - touchStartY.current;

      if (diffY > 0) {
        // Apply smooth resistance curve
        const distance = Math.min(Math.pow(diffY, 0.82), threshold * 1.5);
        setPullDistance(distance);

        // Prevent native overscroll gesture from canceling our pull
        if (e.cancelable && diffY > 10) {
          e.preventDefault();
        }

        // Haptic feedback when threshold reached
        if (distance >= threshold && pullDistance < threshold) {
          try {
            navigator.vibrate?.(12);
          } catch {}
        }
      } else {
        setPullDistance(0);
      }
    };

    const onTouchEnd = () => {
      if (!isPulling.current || isRefreshing) return;
      isPulling.current = false;
      touchStartY.current = null;

      if (pullDistance >= threshold) {
        handleRefresh();
      } else {
        setPullDistance(0);
      }
    };

    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
    };
  }, [pullDistance, threshold, isRefreshing, handleRefresh]);

  const rotation = Math.min((pullDistance / threshold) * 180, 180);
  const opacity = Math.min(pullDistance / (threshold * 0.5), 1);
  const isTriggered = pullDistance >= threshold;

  return (
    <div ref={containerRef} className="relative w-full h-full flex flex-col min-h-0 overflow-hidden">
      {/* Pull down indicator pill */}
      <div
        className="absolute top-2 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-transform duration-150 ease-out"
        style={{
          transform: `translate(-50%, ${pullDistance > 0 || isRefreshing ? Math.min(pullDistance, threshold) * 0.8 : -50}px)`,
          opacity: pullDistance > 8 || isRefreshing ? opacity : 0,
        }}
      >
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 dark:bg-slate-800/95 backdrop-blur-md shadow-md border border-slate-200/80 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-200">
          {isRefreshing ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 animate-spin" />
              <span>Refreshing...</span>
            </>
          ) : (
            <>
              <ArrowDown
                className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 transition-transform duration-200"
                style={{ transform: `rotate(${rotation}deg)` }}
              />
              <span>{isTriggered ? "Release to refresh" : "Pull down to refresh"}</span>
            </>
          )}
        </div>
      </div>

      {/* Page content */}
      <div
        className="flex-1 flex flex-col min-h-0 transition-transform duration-150 ease-out"
        style={{
          transform:
            pullDistance > 0 && !isRefreshing
              ? `translateY(${pullDistance * 0.35}px)`
              : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
};
