"use client";

/**
 * Online Status Component
 * Shows user's online status with last seen info
 */

import React from "react";
import { formatDistanceToNow } from "date-fns";
import clsx from "clsx";

type UserStatus = "online" | "away" | "offline" | string;

interface OnlineStatusProps {
  status: UserStatus;
  lastSeen?: Date | string;
  showLabel?: boolean;
  size?: "sm" | "md";
}

const statusConfig: Record<string, { color: string; label: string }> = {
  online: { color: "bg-emerald-500", label: "Online" },
  away: { color: "bg-amber-500", label: "Away" },
  offline: { color: "bg-slate-400", label: "Offline" },
};

const DEFAULT_CONFIG = { color: "bg-slate-400", label: "Offline" };

export const OnlineStatus: React.FC<OnlineStatusProps> = ({
  status,
  lastSeen,
  showLabel = true,
  size = "md",
}) => {
  const config = statusConfig[status] ?? DEFAULT_CONFIG;

  const sizeClasses = {
    sm: "w-2 h-2",
    md: "w-3 h-3",
  };

  const getLastSeenText = () => {
    if (!lastSeen) return "Last seen unknown";

    const date = typeof lastSeen === "string" ? new Date(lastSeen) : lastSeen;
    return `Last seen ${formatDistanceToNow(date, { addSuffix: true })}`;
  };

  return (
    <div className="flex items-center gap-2">
      <div
        className={clsx("rounded-full", sizeClasses[size], config.color)}
        title={getLastSeenText()}
      />
      {showLabel && (
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {config.label}
        </span>
      )}
    </div>
  );
};

OnlineStatus.displayName = "OnlineStatus";

/**
 * Online Status Badge
 * Shows status with more details
 */
interface OnlineStatusBadgeProps extends OnlineStatusProps {
  compact?: boolean;
}

export const OnlineStatusBadge: React.FC<OnlineStatusBadgeProps> = ({
  status,
  lastSeen,
  compact = false,
}) => {
  const config = statusConfig[status] ?? DEFAULT_CONFIG;

  const getStatusText = () => {
    if (status === "online") return "Online now";
    if (status === "away") return "Away";

    if (!lastSeen) return "Offline";
    const date = typeof lastSeen === "string" ? new Date(lastSeen) : lastSeen;
    return `Last seen ${formatDistanceToNow(date, { addSuffix: true })}`;
  };

  return (
    <div
      className={clsx(
        "flex items-center gap-2 px-3 py-1 rounded-full",
        "bg-slate-100 dark:bg-slate-800",
        "text-slate-700 dark:text-slate-300 text-sm"
      )}
    >
      <div className={clsx("w-2 h-2 rounded-full", config.color)} />
      {!compact && <span>{getStatusText()}</span>}
    </div>
  );
};

OnlineStatusBadge.displayName = "OnlineStatusBadge";
