"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/axios";
import { useRouter } from "next/navigation";
import Pusher from "pusher-js";
import { AuthData } from "@/types/authData";
import { Attachment, Message } from "@/types/message";
import { useChatStore } from "@/stores/useChatStore";
import { formatDateTime } from "@/utils/formatters";
import BackButton from "@/components/backButton";
import {
  Check,
  CheckCheck,
  Clock,
  XCircle,
  Search,
  Ban,
  Paperclip,
  Send,
  FileText,
  Download,
  X,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import Loader from "@/components/loader";
import { OnlineStatus } from "@/components/OnlineStatus";
import { TypingIndicator } from "@/components/TypingIndicator";
import { MessageSearchBar } from "@/components/MessageSearchBar";
import { BlockUserDialog } from "@/components/BlockUserDialog";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";
import { useMessageSearch } from "@/hooks/useMessageSearch";
import { useUserBlocking } from "@/hooks/useUserBlocking";
import { useFileUpload } from "@/hooks/useFileUpload";
import { formatFileSize } from "@/lib/uploadHandler";
import { toast } from "@/components/ui/Toast";

export default function ChatPage() {
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const receiverTypingTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const [message, setText] = useState("");
  const [receiverId, setReceiverId] = useState<string | null>(null);
  const [senderId, setsenderId] = useState<string | null>(null);
  const [receiverName, setReceiverName] = useState<string>("");
  const [receiverStatus, setReceiverStatus] = useState<
    "online" | "away" | "offline"
  >("offline");
  const [receiverLastSeen, setReceiverLastSeen] = useState<string | undefined>(
    undefined
  );
  const [isReceiverTyping, setIsReceiverTyping] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>(
    []
  );
  const [isDragging, setIsDragging] = useState(false);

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

  const { fetchBlockedUsers, blockUser, unblockUser, isUserBlocked } =
    useUserBlocking();

  const {
    uploadImage,
    uploadGenericFile,
    isLoading: isUploading,
    progress: uploadProgress,
  } = useFileUpload({ showToast: true });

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
    const receiver: AuthData & { status?: string; lastSeen?: string } =
      JSON.parse(receiverRaw);
    if (!sender) {
      router.push("/login");
      return;
    }

    setReceiverId(receiver.id);
    setsenderId(sender.id);
    setReceiverName(receiver.firstName);
    if (
      receiver.status === "online" ||
      receiver.status === "away" ||
      receiver.status === "offline"
    ) {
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
      (data: {
        userId: string;
        status: "online" | "away" | "offline";
        lastSeen?: string;
      }) => {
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

  const handleFileSelected = async (file: File) => {
    try {
      const isImg = file.type.startsWith("image/");
      const result = isImg
        ? await uploadImage(file)
        : await uploadGenericFile(file);

      if (!result.url) throw new Error("Upload failed: no URL returned");

      setPendingAttachments((prev) => [
        ...prev,
        {
          url: result.url as string,
          type: result.type,
          name: result.name,
          size: result.size,
        },
      ]);
    } catch {
      // Error toast already handled by useFileUpload
    }
  };

  const sendMessage = async () => {
    if (isReceiverBlocked) {
      toast.error("Unblock this user to send messages");
      return;
    }

    const trimmed = message.trim();
    if (!trimmed && pendingAttachments.length === 0) return;

    const attachmentsToSend = [...pendingAttachments];
    const tempChart = {
      createdAt: new Date().toISOString(),
      id: "",
      isRead: false,
      message: trimmed,
      attachments: attachmentsToSend,
      receiverId: { _id: receiverId, id: receiverId },
      senderId: { _id: senderId, id: senderId },
      _id: "",
    };

    stopTyping();
    addMessage(tempChart as unknown as Message);
    setText("");
    setPendingAttachments([]);

    try {
      const response = await api.post(
        "/api/messages",
        JSON.stringify({
          socketId,
          receiverId,
          senderId,
          message: trimmed,
          attachments: attachmentsToSend,
        })
      );

      const data = await response.data;
      if (data.success) {
        addMessage(data.data);
      } else {
        addMessage({ ...tempChart, id: "failed" } as unknown as Message);
      }
    } catch {
      addMessage({ ...tempChart, id: "failed" } as unknown as Message);
    }
  };

  if (loading) return <Loader type="line" />;
  if (!senderId) return null;

  return (
    <div
      className="flex flex-col flex-1 min-h-0 bg-white dark:bg-slate-900 relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={async (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) await handleFileSelected(file);
      }}
    >
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-indigo-600/15 backdrop-blur-[2px] border-2 border-dashed border-indigo-500 flex items-center justify-center pointer-events-none">
          <div className="px-5 py-3 rounded-2xl bg-white dark:bg-slate-900 shadow-xl text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            Drop file to attach
          </div>
        </div>
      )}

      {/* Header */}
      <header className="shrink-0 w-full border-b border-slate-200/80 dark:border-slate-800 px-3 py-2.5 flex items-center justify-between bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <BackButton url="/chat-list" />
          <div className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-sm font-bold shadow-sm">
            {receiverName[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-base text-slate-900 dark:text-white truncate leading-tight">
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
          <ThemeToggle size="sm" />
          <button
            type="button"
            onClick={() => {
              setShowSearch((prev) => !prev);
              if (showSearch) clearSearch();
            }}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            aria-label="Search messages"
            title="Search messages"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (isReceiverBlocked && receiverId) {
                unblockUser(receiverId).then(() =>
                  toast.success(`${receiverName} unblocked`)
                );
              } else {
                setShowBlockDialog(true);
              }
            }}
            className={`p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
              isReceiverBlocked
                ? "text-red-500"
                : "text-slate-600 dark:text-slate-300"
            }`}
            aria-label={isReceiverBlocked ? "Unblock user" : "Block user"}
            title={isReceiverBlocked ? "Unblock user" : "Block user"}
          >
            <Ban className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Search Bar */}
      {showSearch && (
        <div className="shrink-0">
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
            <div className="max-h-40 overflow-y-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 divide-y divide-slate-200 dark:divide-slate-700">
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

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 bg-slate-50/60 dark:bg-slate-950/40">
        {messages?.map((msg) => (
          <div key={msg.date} className="space-y-2">
            <div className="flex justify-center my-2">
              <span className="px-3 py-1 rounded-full text-[11px] font-medium bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {msg.date}
              </span>
            </div>

            {msg.chats?.map(
              ({ senderId: msgSender, createdAt, message: text, attachments, isRead, id }, idx) => {
                const user: AuthData = useAuthStore.getState()
                  .authDataValue as AuthData;
                const isMine = msgSender?.id === user.id;

                return (
                  <div
                    key={id || idx}
                    className={`flex w-full ${
                      isMine ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] flex flex-col ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`px-3.5 py-2.5 rounded-2xl text-sm shadow-xs break-words space-y-2 ${
                          isMine
                            ? "bg-indigo-600 text-white rounded-br-sm"
                            : "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/70 rounded-bl-sm"
                        }`}
                      >
                        {/* Attachments */}
                        {attachments && attachments.length > 0 && (
                          <div className="space-y-2">
                            {attachments.map((att, aIdx) =>
                              att.type?.startsWith("image/") ? (
                                <a
                                  key={aIdx}
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block overflow-hidden rounded-xl"
                                >
                                  <img
                                    src={att.url}
                                    alt={att.name}
                                    className="max-h-60 w-full object-cover rounded-xl hover:opacity-95 transition-opacity"
                                  />
                                </a>
                              ) : (
                                <a
                                  key={aIdx}
                                  href={att.url}
                                  download={att.name}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                                    isMine
                                      ? "bg-indigo-700/60 border-indigo-400/40 hover:bg-indigo-700 text-white"
                                      : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-200"
                                  }`}
                                >
                                  <FileText className="w-5 h-5 shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-semibold truncate">
                                      {att.name}
                                    </div>
                                    <div className="text-[10px] opacity-75">
                                      {formatFileSize(att.size)}
                                    </div>
                                  </div>
                                  <Download className="w-4 h-4 shrink-0 opacity-80" />
                                </a>
                              )
                            )}
                          </div>
                        )}

                        {text && <p className="leading-relaxed whitespace-pre-wrap">{text}</p>}

                        <div
                          className={`flex items-center gap-1 text-[10px] ${
                            isMine
                              ? "justify-end text-indigo-100/90"
                              : "justify-start text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          <span>{formatDateTime(createdAt!)}</span>
                          {isMine && (
                            <span>
                              {id ? (
                                id === "failed" ? (
                                  <XCircle className="w-3.5 h-3.5 text-red-300" />
                                ) : isRead ? (
                                  <CheckCheck className="w-3.5 h-3.5 text-emerald-300" />
                                ) : (
                                  <Check className="w-3.5 h-3.5 text-indigo-200" />
                                )
                              ) : (
                                <Clock className="w-3 h-3 text-indigo-200" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        ))}

        <TypingIndicator userName={receiverName} isVisible={isReceiverTyping} />
        <div ref={bottomRef} />
      </div>

      {/* Pending Attachments Preview */}
      {(pendingAttachments.length > 0 || isUploading) && (
        <div className="shrink-0 px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap gap-2 items-center">
          {pendingAttachments.map((att, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 pl-2 pr-1.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs max-w-[200px]"
            >
              {att.type.startsWith("image/") ? (
                <img
                  src={att.url}
                  alt={att.name}
                  className="w-8 h-8 rounded-lg object-cover shrink-0"
                />
              ) : (
                <FileText className="w-5 h-5 text-indigo-500 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                  {att.name}
                </div>
                <div className="text-[10px] text-slate-400">
                  {formatFileSize(att.size)}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPendingAttachments((prev) =>
                    prev.filter((_, i) => i !== idx)
                  )
                }
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Remove attachment"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {isUploading && (
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 px-2">
              <span className="w-3.5 h-3.5 border-2 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
              <span>Uploading {uploadProgress}%</span>
            </div>
          )}
        </div>
      )}

      {/* Composer */}
      {isReceiverBlocked ? (
        <div className="shrink-0 p-3 border-t border-slate-200 dark:border-slate-800 bg-red-50 dark:bg-red-950/40 text-center text-sm text-red-700 dark:text-red-300">
          You blocked {receiverName}.{" "}
          <button
            type="button"
            onClick={() =>
              receiverId &&
              unblockUser(receiverId).then(() =>
                toast.success(`${receiverName} unblocked`)
              )
            }
            className="underline font-semibold cursor-pointer"
          >
            Unblock
          </button>
        </div>
      ) : (
        <div className="shrink-0 flex items-center gap-2 p-2.5 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) {
                await handleFileSelected(file);
                e.target.value = "";
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="p-2.5 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Attach file"
            title="Attach image or file"
          >
            <Paperclip className="w-5 h-5" />
          </button>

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
            placeholder="Write a message..."
            className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
          />

          <button
            type="button"
            onClick={sendMessage}
            disabled={
              isUploading ||
              (!message.trim() && pendingAttachments.length === 0)
            }
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white shadow-sm shadow-indigo-500/25 transition-all cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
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
  );
}
