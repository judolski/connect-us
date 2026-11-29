"use client";

import { useEffect } from "react";
import api from "@/lib/axios";
import Pusher from "pusher-js";
import { useChatStore } from "@/stores/useChatStore";
import { IChatList } from "@/types/message";
import {
  showIncomingMessageNotification,
  requestNotificationPermission,
} from "@/utils/notification";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerWebPush(): Promise<{ ok: boolean; reason?: string }> {
  if (typeof window === "undefined") return { ok: false, reason: "ssr" };
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { ok: false, reason: "unsupported" };
  }
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return { ok: false, reason: "not-granted" };
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    if (existing) {
      // Already subscribed — ensure it's saved server-side
      await api
        .post("/api/push/subscribe", { subscription: existing.toJSON() })
        .catch(() => {});
      return { ok: true };
    }

    // Fetch VAPID public key and subscribe
    const keyRes = await api.get("/api/push/vapid-public-key");
    const vapidPublicKey: string = keyRes.data?.publicKey || "";
    if (!vapidPublicKey) return { ok: false, reason: "missing-vapid-key" };

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as unknown as ArrayBuffer,
    });

    await api
      .post("/api/push/subscribe", { subscription: subscription.toJSON() })
      .catch(() => {});
    return { ok: true };
  } catch (err: any) {
    return { ok: false, reason: err?.message || "subscribe-failed" };
  }
}

export function useGlobalUnreadSync(userId: string | null | undefined, enabled: boolean) {
  const setTotalUnreadCount = useChatStore((s) => s.setTotalUnreadCount);
  const setChatLists = useChatStore((s) => s.setChatLists);

  useEffect(() => {
    if (!enabled || !userId) return;

    const getParticipantId = (p: any) => String(p?.id || p?._id || "");

    // Request notification permission once if user hasn't made a choice yet (works on Android/Desktop; iOS requires user tap)
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      requestNotificationPermission()
        .then(() => registerWebPush())
        .catch(() => {});
    } else if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      // Already granted — subscribe/refresh Web Push silently
      registerWebPush().catch(() => {});
    }

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        registerWebPush().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Helper to refresh global unread count and full chat list
    const refreshCount = async () => {
      try {
        const res = await api.get(`/api/users/chat-list?t=${Date.now()}`);
        if (res.data.success && Array.isArray(res.data.data)) {
          const chats: IChatList[] = res.data.data;
          setChatLists(chats);
          const total = chats.reduce(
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
    channel.bind("chat-list", (data: IChatList) => {
      if (data && data.participant) {
        // Play notification chime and show popup if page is in background
        const senderName =
          [data.participant.firstName, data.participant.lastName]
            .filter(Boolean)
            .join(" ") || "New Message";
        const messageText = data.lastMessage?.message || "Sent you a message";
        showIncomingMessageNotification(senderName, messageText);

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
          const nextList = [updated, ...rest];
          const newTotal = nextList.reduce(
            (sum, c) => sum + (c.unreadCount || 0),
            0
          );
          setTotalUnreadCount(newTotal);
          document.title = newTotal > 0 ? `(${newTotal}) ConnectUs` : "ConnectUs";
          return nextList;
        });
      }
      refreshCount();
    });

    // Whenever this user removes a conversation from their chat list
    channel.bind("chat-list-removed", (data: { chatId?: string; withUserId?: string }) => {
      setChatLists((prev) => {
        const nextList = prev.filter(
          (chat) =>
            chat.id !== data?.chatId &&
            getParticipantId(chat.participant) !== String(data?.withUserId || "")
        );
        const newTotal = nextList.reduce(
          (sum, c) => sum + (c.unreadCount || 0),
          0
        );
        setTotalUnreadCount(newTotal);
        document.title = newTotal > 0 ? `(${newTotal}) ConnectUs` : "ConnectUs";
        return nextList;
      });
    });

    // Whenever this user marks messages as read
    channel.bind("chat-read", (data: { senderId: string }) => {
      if (data?.senderId) {
        const targetId = String(data.senderId);
        setChatLists((prev) => {
          const nextList = prev.map((chat) =>
            getParticipantId(chat.participant) === targetId
              ? { ...chat, unreadCount: 0 }
              : chat
          );
          const newTotal = nextList.reduce(
            (sum, c) => sum + (c.unreadCount || 0),
            0
          );
          setTotalUnreadCount(newTotal);
          document.title = newTotal > 0 ? `(${newTotal}) ConnectUs` : "ConnectUs";
          return nextList;
        });
      }
      refreshCount();
    });

    // Message ticks update in real time
    channel.bind("message-read", (messageIds: string[]) => {
      const idSet = new Set((messageIds || []).map((id) => String(id)));
      setChatLists((prev) =>
        prev.map((chat) => {
          const msgId = String(
            chat.lastMessage?._id || (chat.lastMessage as any)?.id || ""
          );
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
          const msgId = String(
            chat.lastMessage?._id || (chat.lastMessage as any)?.id || ""
          );
          return msgId && idSet.has(msgId)
            ? {
                ...chat,
                lastMessage: { ...chat.lastMessage, isDelivered: true },
              }
            : chat;
        })
      );
    });

    // Forward incoming WebRTC call signals to the global CallManager
    channel.bind("call-signal", (data: any) => {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("connectus-call-signal", { detail: data })
        );
      }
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
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      channel.unbind_all();
      channel.unsubscribe();
      presenceChannel.unbind_all();
      presenceChannel.unsubscribe();
      pusher.disconnect();
    };
  }, [userId, enabled, setTotalUnreadCount, setChatLists]);
}
