"use client";

import { useEffect, useState } from "react";
import ChatList from "./myChartList";
import api from "@/lib/axios";
import { useRouter } from "next/navigation";
import { AuthData } from "@/types/authData";
import Loader from "@/components/loader";
import { useChatStore } from "@/stores/useChatStore";

const ChatPage = () => {
  const { chatLists, setChatLists } = useChatStore();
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

    // Initial fetch if store doesn't have chat lists yet
    if (chatLists.length === 0) {
      api
        .get(`/api/users/chat-list?t=${Date.now()}`)
        .then((res) => {
          if (res.data.success && Array.isArray(res.data.data)) {
            setChatLists(res.data.data);
          }
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, [router, setChatLists, chatLists.length]);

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
