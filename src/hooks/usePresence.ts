/**
 * React hook for managing user online presence and status
 */

import { useEffect, useRef } from "react";
import api from "@/lib/axios";
import { logger } from "@/lib/logger";

type UserStatus = "online" | "away" | "offline";

interface UsePresenceProps {
  userId: string | null;
  enabled?: boolean;
  heartbeatInterval?: number; // ms
  awayAfter?: number; // ms of inactivity
}

export const usePresence = ({
  userId,
  enabled = true,
  heartbeatInterval = 30000, // 30 seconds
  awayAfter = 15 * 60 * 1000, // 15 minutes
}: UsePresenceProps) => {
  const heartbeatRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const inactivityRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const statusRef = useRef<UserStatus>("online");
  const lastActivityRef = useRef<number>(Date.now());

  /**
   * Update user presence on server
   */
  const updatePresence = async (status: UserStatus) => {
    if (!userId) return;

    try {
      statusRef.current = status;
      await api.post("/api/presence", {
        userId,
        status,
      });

      logger.debug("Presence updated", { userId, status });
    } catch (error) {
      logger.error("Failed to update presence", error as Error);
    }
  };

  /**
   * Heartbeat to keep presence alive
   */
  const startHeartbeat = () => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
    }

    heartbeatRef.current = setInterval(() => {
      if (statusRef.current === "online") {
        updatePresence("online");
      }
    }, heartbeatInterval);
  };

  /**
   * Handle user activity
   */
  const handleActivity = () => {
    lastActivityRef.current = Date.now();

    if (statusRef.current === "away") {
      updatePresence("online");
    }

    // Reset inactivity timer
    if (inactivityRef.current) {
      clearTimeout(inactivityRef.current);
    }

    inactivityRef.current = setTimeout(() => {
      if (statusRef.current === "online") {
        updatePresence("away");
      }
    }, awayAfter);
  };

  /**
   * Handle page visibility change
   */
  const handleVisibilityChange = () => {
    if (document.hidden) {
      // Page is hidden, pause heartbeat
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
      }
    } else {
      // Page is visible, resume heartbeat
      startHeartbeat();
      handleActivity();
    }
  };

  /**
   * Initialize presence tracking
   */
  useEffect(() => {
    if (!enabled || !userId) return;

    // Set initial status
    updatePresence("online");

    // Start heartbeat
    startHeartbeat();

    // Add event listeners for activity
    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    events.forEach((event) => {
      document.addEventListener(event, handleActivity, true);
    });

    // Add visibility change listener
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Cleanup
    return () => {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
      }
      if (inactivityRef.current) {
        clearTimeout(inactivityRef.current);
      }

      events.forEach((event) => {
        document.removeEventListener(event, handleActivity, true);
      });

      document.removeEventListener("visibilitychange", handleVisibilityChange);

      // Set status to offline on unmount
      updatePresence("offline");
    };
  }, [userId, enabled]);

  return {
    updatePresence,
    currentStatus: statusRef.current,
  };
};
