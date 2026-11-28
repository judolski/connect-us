/**
 * Card component with header, body, footer sections
 */

import React from "react";
import clsx from "clsx";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "elevated" | "outlined";
  hoverable?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ variant = "default", hoverable = false, className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={clsx(
          "rounded-lg transition-all duration-200",
          {
            "default": "bg-white dark:bg-slate-900 shadow-sm",
            "elevated": "bg-white dark:bg-slate-900 shadow-lg",
            "outlined": "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700",
          }[variant],
          hoverable && "hover:shadow-lg cursor-pointer",
          className
        )}
        {...props}
      />
    );
  }
);

Card.displayName = "Card";

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}

export const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={clsx("px-6 py-4 border-b border-slate-200 dark:border-slate-700", className)}
      {...props}
    />
  )
);

CardHeader.displayName = "CardHeader";

export interface CardBodyProps extends React.HTMLAttributes<HTMLDivElement> {}

export const CardBody = React.forwardRef<HTMLDivElement, CardBodyProps>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={clsx("px-6 py-4", className)} {...props} />
  )
);

CardBody.displayName = "CardBody";

export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {}

export const CardFooter = React.forwardRef<HTMLDivElement, CardFooterProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={clsx(
        "px-6 py-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-b-lg",
        className
      )}
      {...props}
    />
  )
);

CardFooter.displayName = "CardFooter";
