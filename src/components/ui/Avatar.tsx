/**
 * Avatar component with image or initials fallback
 */

import React from "react";
import clsx from "clsx";
import { generateInitialsAvatar } from "@/lib/imageOptimization";

export type AvatarSize = "sm" | "md" | "lg" | "xl";

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  firstName?: string;
  lastName?: string;
  size?: AvatarSize;
  status?: "online" | "away" | "offline";
}

const sizeStyles: Record<AvatarSize, { container: string; text: string }> = {
  sm: { container: "w-8 h-8", text: "text-xs" },
  md: { container: "w-10 h-10", text: "text-sm" },
  lg: { container: "w-12 h-12", text: "text-base" },
  xl: { container: "w-16 h-16", text: "text-lg" },
};

const statusStyles: Record<string, string> = {
  online: "bg-emerald-500",
  away: "bg-amber-500",
  offline: "bg-slate-400",
};

export const Avatar = React.forwardRef<HTMLDivElement, AvatarProps>(
  (
    {
      src,
      alt = "Avatar",
      firstName = "U",
      lastName = "S",
      size = "md",
      status,
      className,
      ...props
    },
    ref
  ) => {
    const initials = `${firstName?.[0]?.toUpperCase() || ""}${
      lastName?.[0]?.toUpperCase() || ""
    }`;
    const defaultAvatar = generateInitialsAvatar(firstName, lastName, 48);

    return (
      <div
        ref={ref}
        className={clsx(
          "relative inline-flex items-center justify-center rounded-full overflow-hidden bg-gradient-to-br flex-shrink-0",
          sizeStyles[size].container,
          className
        )}
        {...props}
      >
        {src ? (
          <img src={src} alt={alt} className="w-full h-full object-cover" />
        ) : (
          <img src={defaultAvatar} alt={initials} className="w-full h-full" />
        )}

        {status && (
          <div
            className={clsx(
              "absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900",
              statusStyles[status]
            )}
          />
        )}
      </div>
    );
  }
);

Avatar.displayName = "Avatar";
