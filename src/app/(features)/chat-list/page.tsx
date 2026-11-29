"use client";

import { useEffect, useState } from "react";
import ChatList from "./myChartList";
import api from "@/lib/axios";
import { useRouter } from "next/navigation";
import { AuthData } from "@/types/authData";
import Loader from "@/components/loader";
import { useChatStore } from "@/stores/useChatStore";

const ChatPage = () => {
  const { chatLists, setChatLists, setTotalUnreadCount } = useChatStore();
  const [loading, setLoading] = useState(chatLists.length === 0);
  const router = useRouter();

  useEffect(() => {
    const raw = localStorage.getItem("authData");
    if (!raw) {
      router.push("/login");
      return;
    }
    const user: AuthData = JSON.parse(raw);
    if (!user) {
      router.push("/login");
      return;
    }

    // Always sync latest chat list on mount; only show loader if store is empty
    const hasCached = useChatStore.getState().chatLists.length > 0;
    if (hasCached) {
      setLoading(false);
    }

    api
      .get(`/api/users/chat-list?t=${Date.now()}`)
      .then((res) => {
        if (res.data.success && Array.isArray(res.data.data)) {
          setChatLists(res.data.data);
          const total = res.data.data.reduce(
            (sum: number, c: any) => sum + (c.unreadCount || 0),
            0
          );
          setTotalUnreadCount(total);
          document.title = total > 0 ? `(${total}) ConnectUs` : "ConnectUs";
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, [router, setChatLists, setTotalUnreadCount]);

  return loading ? (
    <Loader type="chat-list" />
  ) : (
    <ChatList
      chatLists={chatLists}
      onChatOpen={(participantId) => {
        const targetId = String(participantId);
        setChatLists((prev) =>
          prev.map((chat) =>
            String(chat.participant.id || (chat.participant as any)._id) ===
            targetId
              ? { ...chat, unreadCount: 0 }
              : chat
          )
        );
      }}
    />
  );
};

export default ChatPage;
