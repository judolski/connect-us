"use client";

import { useEffect } from "react";
import api from "@/lib/axios";
import Pusher from "pusher-js";
import { useChatStore } from "@/stores/useChatStore";

export function useGlobalUnreadSync(userId: string | null | undefined, enabled: boolean) {
  const setTotalUnreadCount = useChatStore((s) => s.setTotalUnreadCount);

  useEffect(() => {
    if (!enabled || !userId) return;

    // Helper to refresh global unread count
    const refreshCount = async () => {
      try {
        const res = await api.get(`/api/users/chat-list?t=${Date.now()}`);
        if (res.data.success && Array.isArray(res.data.data)) {
          const total = res.data.data.reduce(
            (sum: number, chat: any) => sum + (chat.unreadCount || 0),
            0
          );
          setTotalUnreadCount(total);
          document.title = total > 0 ? `(${total}) ConnectUs` : "ConnectUs";
        }
      } catch {
        // Ignore network / auth errors silently
      }
    };

    // Initial fetch on mount or login
    refreshCount();

    const pusherKey = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const pusherCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!pusherKey || !pusherCluster) return;

    const pusher = new Pusher(pusherKey, {
      cluster: pusherCluster,
      authEndpoint: "/api/pusher/auth",
    });

    const channelName = `private-chat-${userId}`;
    const channel = pusher.subscribe(channelName);

    // Whenever a new message or chat update arrives for this user
    channel.bind("chat-list", () => {
      refreshCount();
    });

    // Whenever this user marks messages as read
    channel.bind("chat-read", () => {
      refreshCount();
    });

    return () => {
      channel.unbind_all();
      channel.unsubscribe();
      pusher.disconnect();
    };
  }, [userId, enabled, setTotalUnreadCount]);
}
