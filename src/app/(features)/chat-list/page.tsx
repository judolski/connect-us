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

const ChatPage = () => {
  const [chatLists, setChatLists] = useState<IChatList[]>([]);
  const [loading, setLoading] = useState(true);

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

    channel.bind("message-read", (messageIds: string[]) => {
      setChatLists((prev) =>
        prev.map((chat) =>
          chat.lastMessage?._id && messageIds.includes(chat.lastMessage._id)
            ? {
                ...chat,
                lastMessage: { ...chat.lastMessage, isRead: true },
              }
            : chat
        )
      );
    });

    return () => {
      channel.unbind_all();
      channel.unsubscribe();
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

  return loading ? <Loader type="chat-list" /> : <ChatList chatLists={chatLists} />;
};

export default ChatPage;
