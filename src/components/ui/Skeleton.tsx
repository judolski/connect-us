/**
 * Skeleton loader component for loading states
 */

import React from "react";
import clsx from "clsx";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "circular" | "rectangular";
  animation?: "pulse" | "wave";
  count?: number;
}

export const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  (
    {
      variant = "rectangular",
      animation = "pulse",
      count = 1,
      className,
      style,
      ...props
    },
    ref
  ) => {
    const baseClass =
      "bg-slate-200 dark:bg-slate-700 rounded " +
      (animation === "pulse" ? "animate-pulse" : "animate-shimmer");

    const variantClass: Record<string, string> = {
      text: "h-4 w-full",
      circular: "w-10 h-10 rounded-full",
      rectangular: "h-10 w-full",
    };

    if (count > 1) {
      return (
        <div className="space-y-2" ref={ref}>
          {Array.from({ length: count }).map((_, i) => (
            <div
              key={i}
              className={clsx(baseClass, variantClass[variant], className)}
              style={style}
              {...props}
            />
          ))}
        </div>
      );
    }

    return (
      <div
        ref={ref}
        className={clsx(baseClass, variantClass[variant], className)}
        style={style}
        {...props}
      />
    );
  }
);

Skeleton.displayName = "Skeleton";

/**
 * Shimmer animation CSS (add to globals.css or Tailwind config)
 * @keyframes shimmer {
 *   0% { background-position: -1000px 0; }
 *   100% { background-position: 1000px 0; }
 * }
 * .animate-shimmer {
 *   animation: shimmer 2s infinite;
 *   background: linear-gradient(to right, #f1f5f9 8%, #e2e8f0 18%, #f1f5f9 33%);
 *   background-size: 800px 104px;
 * }
 */
