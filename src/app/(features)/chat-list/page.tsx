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

    const getParticipantId = (p: any) => String(p?.id || p?._id || "");

    channel.bind("chat-list", (data: IChatList) => {
      setChatLists((prev) => {
        const dataPartId = getParticipantId(data.participant);
        const existingChat = prev.find(
          (chat) => getParticipantId(chat.participant) === dataPartId
        );
        const newUnreadCount =
          typeof data.unreadCount === "number" && data.unreadCount > 0
            ? data.unreadCount
            : (existingChat?.unreadCount || 0) + 1;

        const updated: IChatList = {
          ...data,
          unreadCount: newUnreadCount,
        };
        const rest = prev.filter(
          (chat) => getParticipantId(chat.participant) !== dataPartId
        );
        return [updated, ...rest];
      });
      getChatList(false);
    });

    // When THIS user reads messages from a sender, clear that chat's unread badge
    channel.bind("chat-read", (data: { senderId: string }) => {
      const targetSenderId = String(data.senderId);
      setChatLists((prev) =>
        prev.map((chat) =>
          getParticipantId(chat.participant) === targetSenderId
            ? { ...chat, unreadCount: 0 }
            : chat
        )
      );
    });

    channel.bind("message-read", (messageIds: string[]) => {
      const idSet = new Set((messageIds || []).map((id) => String(id)));
      setChatLists((prev) =>
        prev.map((chat) => {
          const msgId = String(chat.lastMessage?._id || (chat.lastMessage as any)?.id || "");
          return msgId && idSet.has(msgId)
            ? {
                ...chat,
                lastMessage: {
                  ...chat.lastMessage,
                  isRead: true,
                  isDelivered: true,
                },
              }
            : chat;
        })
      );
    });

    channel.bind("message-delivered", (messageIds: string[]) => {
      const idSet = new Set((messageIds || []).map((id) => String(id)));
      setChatLists((prev) =>
        prev.map((chat) => {
          const msgId = String(chat.lastMessage?._id || (chat.lastMessage as any)?.id || "");
          return msgId && idSet.has(msgId)
            ? {
                ...chat,
                lastMessage: { ...chat.lastMessage, isDelivered: true },
              }
            : chat;
        })
      );
    });

    const presenceChannel = pusher.subscribe("presence-channel");
    presenceChannel.bind(
      "user-status-changed",
      (data: { userId: string; status: string }) => {
        const targetId = String(data.userId);
        setChatLists((prev) =>
          prev.map((chat) =>
            getParticipantId(chat.participant) === targetId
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

  const getChatList = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const res = await api.get(`/api/users/chat-list?t=${Date.now()}`);

      const { data, message, success } = res.data;

      if (success) {
        setChatLists(data);
      } else if (showLoader) {
        alert(message);
      }
    } catch (err) {
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  return loading ? <Loader type="chat-list" /> : <ChatList chatLists={chatLists} onChatOpen={(participantId) => {
    const targetId = String(participantId);
    setChatLists((prev) =>
      prev.map((chat) =>
        String(chat.participant.id || (chat.participant as any)._id) === targetId
          ? { ...chat, unreadCount: 0 }
          : chat
      )
    );
  }} />;
};

export default ChatPage;
