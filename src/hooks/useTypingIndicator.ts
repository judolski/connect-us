/**
 * React hook for handling typing indicators
 * Debounces typing events and manages UI state
 */

import { useEffect, useRef, useState } from "react";
import api from "@/lib/axios";
import { logger } from "@/lib/logger";

interface UseTypingIndicatorProps {
  senderId: string | null;
  receiverId: string | null;
  socketId: string | null;
  debounceMs?: number;
}

interface TypingStatus {
  [userId: string]: boolean;
}

export const useTypingIndicator = ({
  senderId,
  receiverId,
  socketId,
  debounceMs = 300,
}: UseTypingIndicatorProps) => {
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const lastEmitRef = useRef<number>(0);

  /**
   * Emit typing indicator to server
   */
  const emitTyping = async () => {
    if (!senderId || !receiverId || !socketId) return;

    try {
      // Throttle to avoid too many API calls
      const now = Date.now();
      if (now - lastEmitRef.current < debounceMs) {
        return;
      }

      lastEmitRef.current = now;

      await api.post("/api/typing", {
        senderId,
        receiverId,
        socketId,
      });

      logger.debug("Typing indicator emitted", { senderId, receiverId });
    } catch (error) {
      logger.error("Failed to emit typing indicator", error as Error);
    }
  };

  /**
   * Handle typing event with debounce
   */
  const handleTyping = () => {
    setIsTyping(true);

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Emit typing indicator
    emitTyping();

    // Reset typing status after debounce period
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
    }, debounceMs);
  };

  /**
   * Stop typing
   */
  const stopTyping = () => {
    setIsTyping(false);
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  return {
    isTyping,
    handleTyping,
    stopTyping,
  };
};
