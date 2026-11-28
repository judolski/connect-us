/**
 * React hook for managing user blocking functionality
 */

import { useCallback, useState } from "react";
import api from "@/lib/axios";
import { logger } from "@/lib/logger";
import { IUser } from "@/types/user";

interface BlockedUser extends Partial<IUser> {
  _id: string;
  blockedUserId?: (IUser & { _id?: string }) | string;
  reason?: string;
  blockedAt?: string;
  createdAt?: string;
}

interface UseUserBlockingProps {
  onBlockSuccess?: (userId: string) => void;
  onUnblockSuccess?: (userId: string) => void;
}

export const useUserBlocking = ({
  onBlockSuccess,
  onUnblockSuccess,
}: UseUserBlockingProps = {}) => {
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetch list of blocked users
   */
  const fetchBlockedUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await api.get<{ success: boolean; data: BlockedUser[] }>(
        "/api/users/blocked"
      );

      if (response.data.success) {
        setBlockedUsers(response.data.data || []);
        logger.debug("Blocked users fetched", {
          count: response.data.data?.length,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch blocked users";
      setError(message);
      logger.error("Fetch blocked users error", err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Block a user
   */
  const blockUser = useCallback(
    async (userId: string, reason = "other") => {
      try {
        setError(null);

        const response = await api.post("/api/users/block", {
          blockedUserId: userId,
          reason,
        });

        if (response.data.success) {
          logger.info("User blocked", { userId });
          onBlockSuccess?.(userId);
          // Refresh blocked users list
          await fetchBlockedUsers();
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to block user";
        setError(message);
        logger.error("Block user error", err as Error);
      }
    },
    [fetchBlockedUsers, onBlockSuccess]
  );

  /**
   * Unblock a user
   */
  const unblockUser = useCallback(
    async (userId: string) => {
      try {
        setError(null);

        const response = await api.delete("/api/users/unblock", {
          params: { blockedUserId: userId },
        });

        if (response.data.success) {
          setBlockedUsers((prev) =>
            prev.filter((u) => {
              const targetId =
                typeof u.blockedUserId === "object"
                  ? u.blockedUserId?._id || u.blockedUserId?.id
                  : u.blockedUserId;
              return u._id !== userId && targetId !== userId;
            })
          );
          logger.info("User unblocked", { userId });
          onUnblockSuccess?.(userId);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to unblock user";
        setError(message);
        logger.error("Unblock user error", err as Error);
      }
    },
    [onUnblockSuccess]
  );

  /**
   * Check if a user is blocked
   */
  const isUserBlocked = useCallback(
    (userId: string) => {
      return blockedUsers.some((u) => {
        const targetId =
          typeof u.blockedUserId === "object"
            ? u.blockedUserId?._id || u.blockedUserId?.id
            : u.blockedUserId;
        return u._id === userId || targetId === userId;
      });
    },
    [blockedUsers]
  );

  return {
    blockedUsers,
    loading,
    error,
    fetchBlockedUsers,
    blockUser,
    unblockUser,
    isUserBlocked,
  };
};
