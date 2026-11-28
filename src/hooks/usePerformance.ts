/**
 * React hook for performance monitoring
 */

import { useEffect } from "react";
import { performanceMonitor, usePerformanceMonitoring } from "@/lib/performance";
import { logger } from "@/lib/logger";

/**
 * Initialize performance monitoring on app load
 */
export const useInitializePerformanceMonitoring = () => {
  useEffect(() => {
    usePerformanceMonitoring();

    // Report metrics after a delay to allow all metrics to be collected
    const timer = setTimeout(() => {
      const metrics = performanceMonitor.getMetrics();
      logger.info("Performance Metrics", metrics);

      // Report to analytics endpoint (if needed)
      if (process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT) {
        performanceMonitor.reportMetrics(
          process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT
        );
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, []);
};

/**
 * Measure component render time
 */
export const useMeasureRender = (componentName: string) => {
  useEffect(() => {
    const startMark = `${componentName}-render-start`;
    const endMark = `${componentName}-render-end`;

    performanceMonitor.mark(startMark);

    return () => {
      performanceMonitor.mark(endMark);
      performanceMonitor.measure(
        `${componentName}-render`,
        startMark,
        endMark
      );
    };
  }, [componentName]);
};
