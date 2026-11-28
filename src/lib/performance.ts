/**
 * Performance monitoring utilities
 * Tracks Core Web Vitals and application performance metrics
 */

import { logger } from "./logger";

interface PerformanceMetrics {
  FCP?: number; // First Contentful Paint
  LCP?: number; // Largest Contentful Paint
  CLS?: number; // Cumulative Layout Shift
  FID?: number; // First Input Delay
  TTFB?: number; // Time to First Byte
  DOMContentLoaded?: number;
  LoadComplete?: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetrics = {};
  private startTime = performance.now();

  /**
   * Initialize performance monitoring
   */
  init(): void {
    if (typeof window === "undefined") return;

    // Track Navigation Timing
    window.addEventListener("load", () => {
      this.trackNavigationTiming();
    });

    // Track Web Vitals if available
    if ("PerformanceObserver" in window) {
      this.trackCoreWebVitals();
    }

    // Track long tasks
    this.trackLongTasks();
  }

  /**
   * Track navigation timing (page load metrics)
   */
  private trackNavigationTiming(): void {
    if (typeof window === "undefined") return;

    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    if (!navigation) return;

    this.metrics = {
      ...this.metrics,
      TTFB: navigation.responseStart - navigation.fetchStart,
      DOMContentLoaded: navigation.domContentLoadedEventEnd - navigation.fetchStart,
      LoadComplete: navigation.loadEventEnd - navigation.fetchStart,
    };

    logger.info("Navigation Timing", this.metrics);
  }

  /**
   * Track Core Web Vitals
   */
  private trackCoreWebVitals(): void {
    // FCP (First Contentful Paint)
    const fcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const fcp = entries.find((entry) => entry.name === "first-contentful-paint");
      if (fcp) {
        this.metrics.FCP = fcp.startTime;
      }
    });

    try {
      fcpObserver.observe({ entryTypes: ["paint"] });
    } catch (e) {
      // Paint API not supported
    }

    // LCP (Largest Contentful Paint) & CLS (Cumulative Layout Shift)
    const lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const lastEntry = entries[entries.length - 1];
      this.metrics.LCP = lastEntry.startTime;
    });

    try {
      lcpObserver.observe({ entryTypes: ["largest-contentful-paint"] });
    } catch (e) {
      // LCP API not supported
    }

    // CLS
    interface LayoutShiftEntry extends PerformanceEntry {
      value: number;
      hadRecentInput: boolean;
    }
    let clsValue = 0;
    const clsObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const lsEntry = entry as LayoutShiftEntry;
        if (!lsEntry.hadRecentInput) {
          clsValue += lsEntry.value;
          this.metrics.CLS = clsValue;
        }
      }
    });

    try {
      clsObserver.observe({ entryTypes: ["layout-shift"] });
    } catch (e) {
      // Layout Shift API not supported
    }
  }

  /**
   * Track long tasks (tasks taking > 50ms)
   */
  private trackLongTasks(): void {
    if (typeof PerformanceObserver === "undefined") return;

    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.duration > 50) {
          logger.warn("Long Task Detected", {
            duration: entry.duration,
            name: entry.name,
          });
        }
      }
    });

    try {
      observer.observe({ entryTypes: ["longtask"] });
    } catch (e) {
      // Long Tasks API not supported
    }
  }

  /**
   * Measure custom operation
   */
  measure(operationName: string, startMark: string, endMark: string): number {
    try {
      performance.measure(operationName, startMark, endMark);
      const measure = performance.getEntriesByName(operationName)[0] as PerformanceMeasure;
      
      logger.debug(`Operation: ${operationName}`, {
        duration: `${measure.duration.toFixed(2)}ms`,
      });

      return measure.duration;
    } catch (e) {
      logger.error("Failed to measure operation", e as Error);
      return 0;
    }
  }

  /**
   * Create a performance mark
   */
  mark(name: string): void {
    try {
      performance.mark(name);
    } catch (e) {
      logger.error("Failed to create mark", e as Error);
    }
  }

  /**
   * Get all collected metrics
   */
  getMetrics(): PerformanceMetrics {
    return this.metrics;
  }

  /**
   * Report metrics to analytics service
   */
  reportMetrics(endpoint: string): void {
    if (typeof window === "undefined") return;

    // Use sendBeacon for reliability (data sent even if page unloads)
    const data = new Blob([JSON.stringify(this.metrics)], {
      type: "application/json",
    });

    navigator.sendBeacon(endpoint, data);
  }
}

export const performanceMonitor = new PerformanceMonitor();

/**
 * Hook to initialize performance monitoring
 */
export const usePerformanceMonitoring = (): void => {
  if (typeof window === "undefined") return;

  // Initialize once on mount
  performanceMonitor.init();
};

/**
 * Utility to measure API call duration
 */
export const measureAPICall = async <T>(
  name: string,
  fn: () => Promise<T>
): Promise<T> => {
  const startMark = `${name}-start`;
  const endMark = `${name}-end`;

  performanceMonitor.mark(startMark);

  try {
    const result = await fn();
    performanceMonitor.mark(endMark);
    performanceMonitor.measure(name, startMark, endMark);
    return result;
  } catch (error) {
    performanceMonitor.mark(endMark);
    performanceMonitor.measure(name, startMark, endMark);
    throw error;
  }
};
