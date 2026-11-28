// app/chat/page.tsx
"use client";

import { useEffect, useState } from "react";
import ChatList from "./myChartList";
import api from "@/lib/axios";
import { useRouter } from "next/navigation";
import { AuthData } from "@/types/authData";
import Pusher from "pusher-js";
import { IChatList } from "@/types/message";
import Loader from "@/components/loader";
import { useChatStore } from "@/stores/useChatStore";

const ChatPage = () => {
  const [chatLists, setChatLists] = useState<IChatList[]>([]);
  const [loading, setLoading] = useState(true);
  const setTotalUnreadCount = useChatStore((s) => s.setTotalUnreadCount);

  const router = useRouter();

  useEffect(() => {
    getChatList();
    const user: AuthData = JSON.parse(localStorage.getItem("authData")!);

    if (!user) {
      router.push("/login");
      return;
    }
  }, []);

  useEffect(() => {
    const total = chatLists.reduce(
      (sum, chat) => sum + (chat.unreadCount || 0),
      0
    );
    setTotalUnreadCount(total);
    document.title = total > 0 ? `(${total}) ContactUs` : "ContactUs";
  }, [chatLists, setTotalUnreadCount]);

  useEffect(() => {
    const raw = localStorage.getItem("authData");
    if (!raw) return;
    const user: AuthData = JSON.parse(raw);

    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      authEndpoint: "/api/pusher/auth",
    });

    const channelName = `private-chat-${user.id}`;
    const channel = pusher.subscribe(channelName);

    channel.bind("chat-list", (data: IChatList) => {
      setChatLists((prev) => {
        const existingChat = prev.find(
          (chat) => chat.participant.id === data.participant.id
        );
        if (existingChat) {
          const updated = {
            ...data,
            unreadCount: (existingChat.unreadCount || 0) + 1,
          };
          return [
            updated,
            ...prev.filter(
              (chat) => chat.participant.id !== data.participant.id
            ),
          ];
        }
        return [data, ...prev];
      });
    });

    // When THIS user reads messages from a sender, clear that chat's unread badge
    channel.bind("chat-read", (data: { senderId: string }) => {
      setChatLists((prev) =>
        prev.map((chat) =>
          String(chat.participant.id) === String(data.senderId)
            ? { ...chat, unreadCount: 0 }
            : chat
        )
      );
    });

    channel.bind("message-read", (messageIds: string[]) => {
      setChatLists((prev) =>
        prev.map((chat) =>
          chat.lastMessage?._id && messageIds.includes(chat.lastMessage._id)
            ? {
                ...chat,
                lastMessage: {
                  ...chat.lastMessage,
                  isRead: true,
                  isDelivered: true,
                },
              }
            : chat
        )
      );
    });

    channel.bind("message-delivered", (messageIds: string[]) => {
      setChatLists((prev) =>
        prev.map((chat) =>
          chat.lastMessage?._id && messageIds.includes(chat.lastMessage._id)
            ? {
                ...chat,
                lastMessage: { ...chat.lastMessage, isDelivered: true },
              }
            : chat
        )
      );
    });

    const presenceChannel = pusher.subscribe("presence-channel");
    presenceChannel.bind(
      "user-status-changed",
      (data: { userId: string; status: string }) => {
        setChatLists((prev) =>
          prev.map((chat) =>
            String(chat.participant.id) === String(data.userId)
              ? {
                  ...chat,
                  participant: { ...chat.participant, status: data.status },
                }
              : chat
          )
        );
      }
    );

    return () => {
      channel.unbind_all();
      channel.unsubscribe();
      presenceChannel.unbind_all();
      presenceChannel.unsubscribe();
      pusher.disconnect();
    };
  }, []);

  const getChatList = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/users/chat-list");

      const { data, message, success } = res.data;

      if (success) {
        setChatLists(data);
      } else {
        alert(message);
      }
    } catch (err) {
    } finally {
      setLoading(false);
    }
  };

  return loading ? <Loader type="chat-list" /> : <ChatList chatLists={chatLists} onChatOpen={(participantId) => {
    setChatLists((prev) =>
      prev.map((chat) =>
        String(chat.participant.id) === String(participantId)
          ? { ...chat, unreadCount: 0 }
          : chat
      )
    );
  }} />;
};

export default ChatPage;
