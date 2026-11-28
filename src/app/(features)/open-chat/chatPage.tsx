"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/axios";
import { useRouter } from "next/navigation";
import Pusher from "pusher-js";
import { AuthData } from "@/types/authData";
import { Message } from "@/types/message";
import { useChatStore } from "@/stores/useChatStore";
import { formatDateTime } from "@/utils/formatters";
import BackButton from "@/components/backButton";
import { CheckCircle, Circle, XCircle, Search, Ban } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import Loader from "@/components/loader";
import { OnlineStatus } from "@/components/OnlineStatus";
import { TypingIndicator } from "@/components/TypingIndicator";
import { MessageSearchBar } from "@/components/MessageSearchBar";
import { BlockUserDialog } from "@/components/BlockUserDialog";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";
import { useMessageSearch } from "@/hooks/useMessageSearch";
import { useUserBlocking } from "@/hooks/useUserBlocking";
import { toast } from "@/components/ui/Toast";

export default function ChatPage() {
  const bottomRef = useRef<HTMLDivElement>(null);
  const receiverTypingTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const [message, setText] = useState("");
  const [receiverId, setReceiverId] = useState<string | null>(null);
  const [senderId, setsenderId] = useState<string | null>(null);
  const [receiverName, setReceiverName] = useState<string>("");
  const [receiverStatus, setReceiverStatus] = useState<"online" | "away" | "offline">("offline");
  const [receiverLastSeen, setReceiverLastSeen] = useState<string | undefined>(undefined);
  const [isReceiverTyping, setIsReceiverTyping] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [loading, setLoading] = useState(false);

  const {
    messages,
    setMessages,
    addMessage,
    updateReadStatus,
    socketId,
    setSocketId,
  } = useChatStore();

  const router = useRouter();

  const { handleTyping, stopTyping } = useTypingIndicator({
    senderId,
    receiverId,
    socketId,
  });

  const {
    results: searchResults,
    loading: searchLoading,
    search: searchMessages,
    clear: clearSearch,
  } = useMessageSearch({ receiverId });

  const {
    fetchBlockedUsers,
    blockUser,
    unblockUser,
    isUserBlocked,
  } = useUserBlocking();

  const isReceiverBlocked = receiverId ? isUserBlocked(receiverId) : false;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "instant" });
  }, [messages, isReceiverTyping]);

  useEffect(() => {
    const receiverRaw = localStorage.getItem("receiverData");
    if (!receiverRaw) {
      router.push("/chat-list");
      return;
    }

    const sender: AuthData = useAuthStore.getState().authDataValue as AuthData;
    const receiver: AuthData & { status?: string; lastSeen?: string } = JSON.parse(receiverRaw);
    if (!sender) {
      router.push("/login");
      return;
    }

    setReceiverId(receiver.id);
    setsenderId(sender.id);
    setReceiverName(receiver.firstName);
    if (receiver.status === "online" || receiver.status === "away" || receiver.status === "offline") {
      setReceiverStatus(receiver.status);
    }
    if (receiver.lastSeen) {
      setReceiverLastSeen(receiver.lastSeen);
    }

    fetchBlockedUsers();

    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      authEndpoint: "/api/pusher/auth",
    });

    pusher.connection.bind("connected", () => {
      const socket_Id = pusher.connection.socket_id;
      setSocketId(socket_Id);
    });

    const sortedIds = [String(sender.id), String(receiver.id)].sort();
    const channelName = `private-chat-${sortedIds[0]}-${sortedIds[1]}`;

    const readMessages = (
      messageIds: string[],
      sId: string,
      rId: string,
      currentSocketId: string
    ) => {
      api.post("/api/messages/read-message", {
        messageIds,
        senderId: sId,
        receiverId: rId,
        socketId: currentSocketId,
      });
    };

    const channel = pusher.subscribe(channelName);
    channel.bind("new-message", (data: Message) => {
      addMessage(data);
      setIsReceiverTyping(false);
      readMessages(
        [data.id],
        data.senderId?.id,
        data.receiverId?.id,
        pusher.connection.socket_id
      );
    });

    channel.bind("message-read", (messageIds: string[]) => {
      updateReadStatus(messageIds);
    });

    channel.bind("user-typing", (data: { userId: string }) => {
      if (String(data.userId) === String(receiver.id)) {
        setIsReceiverTyping(true);
        if (receiverTypingTimeoutRef.current) {
          clearTimeout(receiverTypingTimeoutRef.current);
        }
        receiverTypingTimeoutRef.current = setTimeout(() => {
          setIsReceiverTyping(false);
        }, 2500);
      }
    });

    const presenceChannel = pusher.subscribe("presence-channel");
    presenceChannel.bind(
      "user-status-changed",
      (data: { userId: string; status: "online" | "away" | "offline"; lastSeen?: string }) => {
        if (String(data.userId) === String(receiver.id)) {
          setReceiverStatus(data.status);
          if (data.lastSeen) setReceiverLastSeen(data.lastSeen);
        }
      }
    );

    setLoading(true);
    api
      .get("/api/messages", { params: { receiverId: receiver.id } })
      .then((res) => {
        setLoading(false);
        if (res.data.success) {
          setMessages(res.data.data || []);
          const unreadMsgIds = res.data.data
            .filter(
              (msg: Message) =>
                !msg.isRead && receiver.id === msg.senderId.id
            )
            .map((msg: Message) => msg.id);
          if (unreadMsgIds.length > 0) {
            readMessages(
              unreadMsgIds,
              sender.id,
              receiver.id,
              pusher.connection.socket_id
            );
          }
        } else {
          toast.error(res.data.message || "Failed to load messages");
        }
      });

    // Cleanup
    return () => {
      if (receiverTypingTimeoutRef.current) {
        clearTimeout(receiverTypingTimeoutRef.current);
      }
      channel.unbind_all();
      channel.unsubscribe();
      presenceChannel.unbind_all();
      presenceChannel.unsubscribe();
      pusher.disconnect();
    };
  }, []);

  const sendMessage = async () => {
    if (isReceiverBlocked) {
      toast.error("Unblock this user to send messages");
      return;
    }

    const tempChart = {
      createdAt: new Date().toISOString(),
      id: "",
      isRead: false,
      message: message,
      receiverId: { _id: receiverId, id: receiverId },
      senderId: { _id: senderId, id: senderId },
      _id: "",
    };

    if (message.trim() === "") return;

    stopTyping();
    addMessage(tempChart as any);
    setText("");

    const response = await api.post(
      "/api/messages",
      JSON.stringify({
        socketId,
        receiverId,
        senderId,
        message,
      })
    );

    const data = await response.data;
    if (data.success) {
      addMessage(data.data);
    } else {
      addMessage({ ...tempChart, id: "failed" } as any);
    }
  };

  return loading ? (
    <Loader type="line" />
  ) : (
    senderId && (
      <div className="flex flex-col w-full sm:h-[90vh] h-[92vh] rounded-t-lg shadow-md overflow-hidden bg-white dark:bg-slate-900">
        <div className="w-full border-b gap-2 flex items-center justify-between p-2 border-gray-300 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <BackButton url={"/chat-list"} />
            <div className="w-10 h-10 text-[18px] rounded-full bg-indigo-500 text-white flex items-center justify-center text-xs font-semibold">
              {receiverName[0]}
            </div>
            <div className="flex flex-col">
              <div className="font-semibold text-[18px] text-slate-900 dark:text-white leading-tight">
                {receiverName}
              </div>
              <OnlineStatus
                status={receiverStatus}
                lastSeen={receiverLastSeen}
                size="sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) clearSearch();
              }}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
              aria-label="Search messages"
              title="Search messages"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                if (isReceiverBlocked && receiverId) {
                  unblockUser(receiverId).then(() =>
                    toast.success(`${receiverName} unblocked`)
                  );
                } else {
                  setShowBlockDialog(true);
                }
              }}
              className={`p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
                isReceiverBlocked
                  ? "text-red-500"
                  : "text-slate-600 dark:text-slate-300"
              }`}
              aria-label={isReceiverBlocked ? "Unblock user" : "Block user"}
              title={isReceiverBlocked ? "Unblock user" : "Block user"}
            >
              <Ban className="w-5 h-5" />
            </button>
          </div>
        </div>

        {showSearch && (
          <div>
            <MessageSearchBar
              onSearch={async (q) => {
                await searchMessages(q);
              }}
              onClear={clearSearch}
              loading={searchLoading}
              resultCount={searchResults.length}
              currentResult={searchResults.length > 0 ? 1 : 0}
            />
            {searchResults.length > 0 && (
              <div className="max-h-40 overflow-y-auto border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 divide-y divide-slate-200 dark:divide-slate-700">
                {searchResults.map((res, i) => (
                  <div
                    key={res.id || res._id || i}
                    className="px-4 py-2 text-sm text-slate-800 dark:text-slate-200 flex justify-between gap-2"
                  >
                    <span className="truncate">{res.message}</span>
                    {res.createdAt && (
                      <span className="text-xs text-slate-500 shrink-0">
                        {formatDateTime(res.createdAt)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-3 flex flex-col">
          {messages?.map((msg) => {
            return (
              <div key={msg.date}>
                <div className="text-center w-full">
                  <span className="w-fit py-1 px-2 rounded-full text-sm bg-blue-100">
                    {msg.date}
                  </span>{" "}
                </div>

                {msg.chats?.map(
                  ({ senderId, createdAt, message, isRead, id }, idx) => {
                    const user: AuthData = useAuthStore.getState()
                      .authDataValue as AuthData;
                    const isMine = senderId?.id === user.id;

                    return (
                      <div
                        key={idx}
                        className={`flex w-full items-end my-2 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}>
                        <div className="flex flex-col justify-start">
                          <div
                            className={`max-w-sm px-2 py-1 flex flex-col rounded-lg text-base break-words ${
                              isMine
                                ? "bg-blue-500 text-white rounded-br-none ml-8"
                                : "bg-gray-200 text-gray-800 rounded-bl-none mr-8"
                            }`}>
                            {message}
                            <span
                              className={`${
                                isMine ? "text-right" : "text-left"
                              } text-[10px]`}>
                              {formatDateTime(createdAt!)}
                            </span>
                          </div>

                          {isMine && (
                            <div className="flex justify-end items-center">
                              {id ? (
                                <>
                                  {id === "failed" ? (
                                    <XCircle color={"red"} width={15} />
                                  ) : (
                                    <CheckCircle
                                      color={!isRead ? "grey" : "#90EE90"}
                                      width={15}
                                    />
                                  )}
                                </>
                              ) : (
                                <Circle color={"grey"} width={15} />
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            );
          })}
          <TypingIndicator userName={receiverName} isVisible={isReceiverTyping} />
          <div ref={bottomRef} />
        </div>

        {isReceiverBlocked ? (
          <div className="p-3 border-t border-gray-200 dark:border-slate-700 bg-red-50 dark:bg-red-950/40 text-center text-sm text-red-700 dark:text-red-300">
            You blocked {receiverName}.{" "}
            <button
              onClick={() =>
                receiverId &&
                unblockUser(receiverId).then(() =>
                  toast.success(`${receiverName} unblocked`)
                )
              }
              className="underline font-semibold"
            >
              Unblock
            </button>
          </div>
        ) : (
          <div className="flex items-center p-2 border-t border-gray-200 dark:border-slate-700">
            <input
              value={message}
              onChange={(e) => {
                setText(e.target.value);
                if (e.target.value.trim()) handleTyping();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Type a message"
              className="flex-1 px-3 py-2 h-[45px] outline-none bg-transparent text-slate-900 dark:text-white"
            />
            <button onClick={sendMessage} aria-label="Send message">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-6 h-6 text-blue-500"
                fill="currentColor"
                viewBox="0 0 24 24">
                <path d="M2 21l21-9L2 3v7l15 2-15 2z" />
              </svg>
            </button>
          </div>
        )}

        <BlockUserDialog
          isOpen={showBlockDialog}
          onClose={() => setShowBlockDialog(false)}
          userName={receiverName}
          onConfirm={async (reason) => {
            if (receiverId) {
              await blockUser(receiverId, reason);
            }
          }}
        />
      </div>
    )
  );
}
