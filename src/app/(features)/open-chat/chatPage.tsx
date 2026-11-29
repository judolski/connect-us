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
  Info,
  Phone,
  Video,
  Mail,
  Calendar,
  Sparkles,
  Trash2,
  Reply,
  CornerDownRight,
  Pencil,
  ChevronDown,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { useCallStore } from "@/stores/useCallStore";
import Loader from "@/components/loader";
import { OnlineStatus } from "@/components/OnlineStatus";
import { TypingIndicator } from "@/components/TypingIndicator";
import { MessageSearchBar } from "@/components/MessageSearchBar";
import { BlockUserDialog } from "@/components/BlockUserDialog";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ImageLightbox } from "@/components/ImageLightbox";
import {
  showIncomingMessageNotification,
  playNotificationSound,
} from "@/utils/notification";
import { ChatWallpaperModal } from "@/components/ChatWallpaperModal";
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
  const [receiverProfile, setReceiverProfile] = useState<
    (AuthData & { status?: string; lastSeen?: string; createdAt?: string }) | null
  >(null);
  const [receiverStatus, setReceiverStatus] = useState<
    "online" | "away" | "offline"
  >("offline");
  const [receiverLastSeen, setReceiverLastSeen] = useState<string | undefined>(
    undefined
  );
  const [isReceiverTyping, setIsReceiverTyping] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showContactInfo, setShowContactInfo] = useState(false);
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>(
    []
  );
  const [isDragging, setIsDragging] = useState(false);
  const [chatWallpaper, setChatWallpaper] = useState<string | null>(null);
  const [showWallpaperModal, setShowWallpaperModal] = useState(false);
  const [previewProfileImage, setPreviewProfileImage] = useState<string | null>(null);
  const [callAgainPrompt, setCallAgainPrompt] = useState<{
    type: "audio" | "video";
  } | null>(null);

  const {
    messages,
    setMessages,
    addMessage,
    updateReadStatus,
    updateDeliveredStatus,
    deleteMessage,
    removeMessage,
    updateMessage,
    socketId,
    setSocketId,
  } = useChatStore();

  // Reply, Delete, and Edit state
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [confirmDeleteMsg, setConfirmDeleteMsg] = useState<Message | null>(null);
  const [activeMenuMsgId, setActiveMenuMsgId] = useState<string | null>(null);
  const [swipedMsgId, setSwipedMsgId] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState<{ [id: string]: number }>({});
  const swipeStartX = useRef<number>(0);
  const swipeStartY = useRef<number>(0);
  const swipeLocked = useRef<boolean>(false);
  const swipeIsHoriz = useRef<boolean>(false);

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
  const startOutgoingCall = useCallStore((s) => s.startOutgoingCall);

  const handleStartCall = (type: "audio" | "video") => {
    if (!receiverId || !receiverProfile) return;
    if (isReceiverBlocked) {
      toast.error("Unblock this user to place a call");
      return;
    }
    startOutgoingCall(
      {
        id: receiverId,
        firstName: receiverProfile.firstName || receiverName || "User",
        lastName: receiverProfile.lastName || "",
        profileImage: receiverProfile.profileImage ?? null,
      },
      type
    );
  };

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
    const receiver: AuthData & {
      status?: string;
      lastSeen?: string;
      createdAt?: string;
    } = JSON.parse(receiverRaw);
    if (!sender) {
      router.push("/login");
      return;
    }

    const targetReceiverId = String(receiver.id || (receiver as any)._id || "");
    const targetSenderId = String(sender.id || (sender as any)._id || "");

    setReceiverId(targetReceiverId);
    setsenderId(targetSenderId);
    setReceiverProfile({
      ...receiver,
      id: targetReceiverId,
    });

    const savedBg = localStorage.getItem(`chat_wallpaper_${targetReceiverId}`);
    if (savedBg) {
      setChatWallpaper(savedBg);
    } else {
      setChatWallpaper(null);
    }
    setReceiverName(
      [receiver.firstName, receiver.lastName].filter(Boolean).join(" ") ||
        receiver.firstName
    );
    const normalizeStatus = (s?: string): "online" | "away" | "offline" => {
      if (s === "online" || s === "away" || s === "offline") return s;
      return "offline";
    };

    if (receiver.status) {
      setReceiverStatus(normalizeStatus(receiver.status));
    }
    if (receiver.lastSeen) {
      setReceiverLastSeen(receiver.lastSeen);
    }

    // Fetch fresh real-time presence from server using targetReceiverId
    if (targetReceiverId) {
      api
        .get("/api/presence", { params: { userId: targetReceiverId } })
        .then((res) => {
          if (res.data?.success && res.data.data) {
            if (res.data.data.status) {
              setReceiverStatus(res.data.data.status);
            }
            if (res.data.data.lastSeen) {
              setReceiverLastSeen(res.data.data.lastSeen);
            }
          }
        })
        .catch(() => {});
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

    const sortedIds = [targetSenderId, targetReceiverId].sort();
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
      const sId = String(data.senderId?.id || (data.senderId as any)?._id || targetReceiverId);
      const rId = String(data.receiverId?.id || (data.receiverId as any)?._id || targetSenderId);

      // Play sound or show popup if user is in background
      if (sId === targetReceiverId) {
        if (typeof document !== "undefined" && document.hidden) {
          showIncomingMessageNotification(receiverName, data.message || "New message", "/open-chat");
        } else {
          playNotificationSound();
        }
      }

      readMessages(
        [data.id || (data as any)._id],
        sId,
        rId,
        pusher.connection.socket_id
      );
    });

    channel.bind("message-read", (messageIds: string[]) => {
      updateReadStatus(messageIds);
    });

    channel.bind("message-delivered", (messageIds: string[]) => {
      updateDeliveredStatus(messageIds);
    });

    channel.bind("message-deleted", (data: { messageId: string }) => {
      if (data?.messageId) {
        deleteMessage(data.messageId);
      }
    });

    channel.bind("message-edited", (updatedMsg: Message) => {
      if (updatedMsg) {
        updateMessage(updatedMsg);
      }
    });

    channel.bind("user-typing", (data: { userId: string }) => {
      if (String(data.userId) === targetReceiverId) {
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
        if (String(data.userId) === targetReceiverId) {
          setReceiverStatus(data.status);
          if (data.lastSeen) setReceiverLastSeen(data.lastSeen);
        }
      }
    );

    setLoading(true);
    api
      .get("/api/messages", { params: { receiverId: targetReceiverId } })
      .then((res) => {
        setLoading(false);
        if (res.data.success) {
          setMessages(res.data.data || []);
          const receiverTargetId = targetReceiverId;
          const senderTargetId = targetSenderId;
          const unreadMsgIds = (res.data.data || [])
            .filter(
              (msg: Message) =>
                !msg.isRead &&
                receiverTargetId ===
                  String(msg.senderId?.id || (msg.senderId as any)?._id)
            )
            .map((msg: Message) => msg.id || (msg as any)._id);
          if (unreadMsgIds.length > 0) {
            readMessages(
              unreadMsgIds,
              receiverTargetId,
              senderTargetId,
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

  const handleUpdateWallpaper = (val: string | null) => {
    setChatWallpaper(val);
    if (receiverId) {
      if (val) {
        localStorage.setItem(`chat_wallpaper_${receiverId}`, val);
      } else {
        localStorage.removeItem(`chat_wallpaper_${receiverId}`);
      }
    }
  };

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
    const currentReplyTo = replyingTo;
    const tempChart = {
      createdAt: new Date().toISOString(),
      id: "",
      isRead: false,
      message: trimmed,
      attachments: attachmentsToSend,
      receiverId: { _id: receiverId, id: receiverId },
      senderId: { _id: senderId, id: senderId },
      replyTo: currentReplyTo,
      _id: "",
    };

    stopTyping();
    addMessage(tempChart as unknown as Message);
    setText("");
    setPendingAttachments([]);
    setReplyingTo(null);

    try {
      const response = await api.post(
        "/api/messages",
        JSON.stringify({
          socketId,
          receiverId,
          senderId,
          message: trimmed,
          attachments: attachmentsToSend,
          replyToId: currentReplyTo ? currentReplyTo.id || currentReplyTo._id : undefined,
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

  const isEditable = (msgItem: Message, isMine: boolean): boolean => {
    if (!isMine || msgItem.isDeleted || msgItem.isRead) return false;
    if (msgItem.message?.startsWith("📞 ")) return false;
    if (!msgItem.createdAt) return false;
    const diffMs = Date.now() - new Date(msgItem.createdAt).getTime();
    return diffMs <= 3 * 60 * 1000; // within 3 minutes
  };

  const handleStartEditing = (msgItem: Message) => {
    setEditingMsg(msgItem);
    setText(msgItem.message || "");
    setReplyingTo(null);
    setSwipedMsgId(null);
  };

  const handleSaveEdit = async () => {
    if (!editingMsg) return;
    const trimmed = message.trim();
    if (!trimmed) {
      toast.error("Message cannot be empty");
      return;
    }
    const msgId = editingMsg.id || editingMsg._id;
    try {
      const res = await api.patch(`/api/messages/${msgId}`, { message: trimmed });
      if (res.data?.success) {
        updateMessage(res.data.data);
        setEditingMsg(null);
        setText("");
        toast.success("Message edited");
      } else {
        toast.error(res.data?.message || "Failed to edit message");
      }
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || "Failed to edit message";
      toast.error(errMsg);
    }
  };

  const canDeleteForEveryone = (msgItem: Message, isMine: boolean): boolean => {
    if (!isMine || msgItem.isDeleted) return false;
    // If the recipient has NOT read the message, delete for everyone is available
    if (!msgItem.isRead) return true;
    // If the recipient has read the message, but it has not exceeded 2 mins
    if (!msgItem.createdAt) return false;
    const diffMs = Date.now() - new Date(msgItem.createdAt).getTime();
    return diffMs <= 2 * 60 * 1000;
  };

  const handleDeleteMessage = async (mode: "everyone" | "for_me") => {
    if (!confirmDeleteMsg) return;
    const msgId = confirmDeleteMsg.id || confirmDeleteMsg._id;
    setConfirmDeleteMsg(null);
    setSwipedMsgId(null);
    setActiveMenuMsgId(null);
    setSwipeOffset({});

    try {
      const res = await api.delete(`/api/messages/${msgId}?mode=${mode}`);
      if (res.data?.success) {
        if (mode === "everyone") {
          deleteMessage(msgId);
          toast.success("Message deleted for everyone");
        } else {
          removeMessage(msgId);
          toast.success("Message deleted for you");
        }
      } else {
        toast.error(res.data?.message || "Failed to delete message");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete message");
    }
  };

  const handleMsgTouchStart = (e: React.TouchEvent, msgItem: Message) => {
    swipeStartX.current = e.touches[0].clientX;
    swipeStartY.current = e.touches[0].clientY;
    swipeLocked.current = false;
    swipeIsHoriz.current = false;
  };

  const handleMsgTouchMove = (e: React.TouchEvent, msgItem: Message, isMine: boolean) => {
    const dx = e.touches[0].clientX - swipeStartX.current;
    const dy = e.touches[0].clientY - swipeStartY.current;

    if (!swipeLocked.current) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      swipeIsHoriz.current = Math.abs(dx) > Math.abs(dy);
      swipeLocked.current = true;
    }

    if (!swipeIsHoriz.current) return;

    const id = msgItem.id || msgItem._id;
    // Right swipe (reply) allowed for all messages
    // Left swipe (delete) allowed only if isMine and not deleted
    if (dx > 0) {
      // Swiping right for reply (limit to ~80px)
      const clamped = Math.min(dx, 80);
      setSwipeOffset((prev) => ({ ...prev, [id]: clamped }));
    } else if (dx < 0 && isMine && !msgItem.isDeleted) {
      // Swiping left for delete (limit to -70px)
      const clamped = Math.max(dx, -70);
      setSwipeOffset((prev) => ({ ...prev, [id]: clamped }));
    }
  };

  const handleMsgTouchEnd = (e: React.TouchEvent, msgItem: Message, isMine: boolean) => {
    if (!swipeIsHoriz.current) return;
    const id = msgItem.id || msgItem._id;
    const offset = swipeOffset[id] || 0;

    if (offset > 45) {
      // Swiped right enough -> Trigger reply!
      setReplyingTo(msgItem);
    } else if (offset < -45 && isMine && !msgItem.isDeleted) {
      // Swiped left enough -> Reveal delete option
      setSwipedMsgId(id);
    } else {
      if (swipedMsgId === id) {
        setSwipedMsgId(null);
      }
    }

    // Reset drag offset
    setSwipeOffset((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  if (loading) return <Loader type="chat" />;
  if (!senderId) return null;

  return (
    <div
      className="flex flex-col flex-1 min-h-0 w-full overflow-x-hidden bg-white dark:bg-slate-900 relative"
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
      <header className="shrink-0 w-full border-b border-slate-200/80 dark:border-slate-800 px-2 sm:px-4 py-2.5 flex items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <BackButton url="/chat-list" />
          <button
            type="button"
            onClick={() => setShowContactInfo(true)}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-xl p-1 -ml-1 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            aria-label="View contact details"
          >
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-sm font-bold shadow-sm overflow-hidden ${
                receiverProfile?.profileImage ? "hover:scale-105 transition-transform" : ""
              }`}
              onClick={(e) => {
                if (receiverProfile?.profileImage) {
                  e.stopPropagation();
                  setPreviewProfileImage(receiverProfile.profileImage);
                }
              }}
              title={receiverProfile?.profileImage ? "View full profile photo" : undefined}
            >
              {receiverProfile?.profileImage ? (
                <img
                  src={receiverProfile.profileImage}
                  alt={receiverName}
                  className="w-full h-full object-cover"
                />
              ) : (
                `${receiverProfile?.firstName?.[0] || ""}${receiverProfile?.lastName?.[0] || ""}`.toUpperCase() ||
                receiverName[0]?.toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white truncate leading-tight">
                {receiverName}
              </div>
              <OnlineStatus
                status={receiverStatus}
                lastSeen={receiverLastSeen}
                size="sm"
              />
            </div>
          </button>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleStartCall("audio")}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            aria-label="Voice call"
            title="Voice call"
          >
            <Phone className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleStartCall("video")}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            aria-label="Video call"
            title="Video call"
          >
            <Video className="w-4 h-4" />
          </button>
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
            onClick={() => setShowContactInfo(true)}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            aria-label="Contact info"
            title="Contact info"
          >
            <Info className="w-4 h-4" />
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
      <div
        onClick={() => {
          setSwipedMsgId(null);
          setActiveMenuMsgId(null);
        }}
        className={`flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-6 py-3 space-y-4 relative ${
          !chatWallpaper ? "bg-slate-50/60 dark:bg-slate-950/40" : ""
        }`}
        style={
          chatWallpaper
            ? chatWallpaper.startsWith("data:") ||
              chatWallpaper.startsWith("http") ||
              chatWallpaper.startsWith("/")
              ? {
                  backgroundImage: `url(${chatWallpaper})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }
              : {
                  background: chatWallpaper,
                  backgroundSize: chatWallpaper.includes("radial-gradient(rgba")
                    ? "20px 20px"
                    : undefined,
                }
            : undefined
        }
      >
        {chatWallpaper && (
          <div className="absolute inset-0 bg-white/20 dark:bg-slate-950/40 pointer-events-none -z-0" />
        )}
        {messages?.map((msg) => (
          <div key={msg.date} className="space-y-2">
            <div className="flex justify-center my-2">
              <span className="px-3 py-1 rounded-full text-[11px] font-medium bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {msg.date}
              </span>
            </div>

            {msg.chats?.map((chatItem, idx) => {
                const {
                  senderId: msgSender,
                  createdAt,
                  message: text,
                  attachments,
                  isDelivered,
                  isRead,
                  isDeleted,
                  replyTo,
                  id,
                } = chatItem;
                const user: AuthData = useAuthStore.getState()
                  .authDataValue as AuthData;
                const isMine = msgSender?.id === user.id;
                const msgId = id || chatItem._id || String(idx);
                const currentDragX = swipeOffset[msgId] || 0;
                const isRevealed = swipedMsgId === msgId;

                // Resolved replyTo details
                const replyObj =
                  replyTo && typeof replyTo === "object"
                    ? (replyTo as Message)
                    : null;

                return (
                  <div
                    key={msgId}
                    className="relative w-full overflow-hidden select-none"
                    onTouchStart={(e) => handleMsgTouchStart(e, chatItem)}
                    onTouchMove={(e) => handleMsgTouchMove(e, chatItem, isMine)}
                    onTouchEnd={(e) => handleMsgTouchEnd(e, chatItem, isMine)}
                  >
                    {/* Swipe indicator: Reply (revealed on swiping right) */}
                    <div
                      className="absolute inset-y-0 left-2 flex items-center justify-center transition-opacity pointer-events-none"
                      style={{
                        opacity: currentDragX > 20 ? Math.min(currentDragX / 50, 1) : 0,
                      }}
                    >
                      <div className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center shadow-md">
                        <Reply className="w-4 h-4" />
                      </div>
                    </div>

                    {/* Swipe indicator / button: Edit & Delete (revealed on swiping left for own messages) */}
                    {isMine && !isDeleted && (
                      <div
                        className={`absolute inset-y-0 right-1 flex items-center justify-center gap-1 transition-all ${
                          isRevealed
                            ? isEditable(chatItem, isMine)
                              ? "w-20 opacity-100"
                              : "w-10 opacity-100"
                            : "w-0 opacity-0 pointer-events-none"
                        }`}
                      >
                        {isEditable(chatItem, isMine) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartEditing(chatItem);
                            }}
                            className="flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 p-1.5 cursor-pointer transition-transform hover:scale-110 active:scale-95"
                            aria-label="Edit message"
                            title="Edit message"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteMsg(chatItem);
                          }}
                          className="flex items-center justify-center text-red-500 hover:text-red-600 dark:text-red-400 p-1.5 cursor-pointer transition-transform hover:scale-110 active:scale-95"
                          aria-label="Delete message"
                          title="Delete message"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {/* Message Bubble Container with animated drag / slide */}
                    <div
                      className={`group flex w-full items-center gap-1 transition-transform ${
                        currentDragX !== 0
                          ? ""
                          : isRevealed
                          ? isEditable(chatItem, isMine)
                            ? "-translate-x-20 duration-200"
                            : "-translate-x-10 duration-200"
                          : "translate-x-0 duration-200"
                      } ${isMine ? "justify-end flex-row" : "justify-start flex-row"}`}
                      style={
                        currentDragX !== 0
                          ? { transform: `translateX(${currentDragX}px)` }
                          : undefined
                      }
                      onClick={() => {
                        if (isRevealed) setSwipedMsgId(null);
                      }}
                    >
                      {/* Dropdown Arrow Menu for larger screens (laptops/desktops) on incoming messages */}
                      {!isMine && !isDeleted && (
                        <div className="relative shrink-0 hidden sm:block order-last">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuMsgId((prev) => (prev === msgId ? null : msgId));
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            aria-label="Message options"
                            title="Message options"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>

                          {activeMenuMsgId === msgId && (
                            <div
                              className="absolute left-0 top-full mt-1 w-36 rounded-2xl bg-white dark:bg-slate-800 shadow-xl border border-slate-200/80 dark:border-slate-700 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuMsgId(null);
                                  setReplyingTo(chatItem);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-left cursor-pointer transition-colors"
                              >
                                <Reply className="w-3.5 h-3.5 text-indigo-500" />
                                <span>Reply</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuMsgId(null);
                                  setConfirmDeleteMsg(chatItem);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-left cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete for me</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Dropdown Arrow Menu for larger screens (laptops/desktops) on outgoing messages */}
                      {isMine && !isDeleted && (
                        <div className="relative shrink-0 hidden sm:block order-first">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuMsgId((prev) => (prev === msgId ? null : msgId));
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            aria-label="Message options"
                            title="Message options"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>

                          {activeMenuMsgId === msgId && (
                            <div
                              className="absolute right-0 top-full mt-1 w-40 rounded-2xl bg-white dark:bg-slate-800 shadow-xl border border-slate-200/80 dark:border-slate-700 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuMsgId(null);
                                  setReplyingTo(chatItem);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-left cursor-pointer transition-colors"
                              >
                                <Reply className="w-3.5 h-3.5 text-indigo-500" />
                                <span>Reply</span>
                              </button>

                              {isEditable(chatItem, isMine) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuMsgId(null);
                                    handleStartEditing(chatItem);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-left cursor-pointer transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-amber-500" />
                                  <span>Edit</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuMsgId(null);
                                  setConfirmDeleteMsg(chatItem);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-left cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete...</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <div
                        className={`max-w-[85%] sm:max-w-[70%] lg:max-w-[60%] min-w-0 flex flex-col ${
                          isMine ? "items-end" : "items-start"
                        }`}
                      >
                        {/* If this message is a reply to another message, show WhatsApp-style reply context box */}
                        {replyObj && (
                          <div
                            className={`mb-1 px-3 py-1.5 rounded-xl text-xs max-w-full flex items-center gap-2 border-l-4 border-indigo-500 shadow-2xs ${
                              isMine
                                ? "bg-indigo-700/50 text-indigo-100"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            <CornerDownRight className="w-3.5 h-3.5 shrink-0 opacity-80" />
                            <div className="min-w-0 flex-1">
                              <span className="font-semibold block text-[10px] opacity-80">
                                {replyObj.senderId?.id === user.id ? "You" : receiverName}
                              </span>
                              <span className="truncate block italic text-[11px]">
                                {replyObj.isDeleted
                                  ? "Original message was deleted"
                                  : replyObj.message?.trim() || "📎 Attachment"}
                              </span>
                            </div>
                          </div>
                        )}

                        <div
                          className={`max-w-full px-3.5 py-2.5 rounded-2xl text-sm shadow-xs break-words space-y-2 ${
                            isDeleted
                              ? "bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 italic border border-slate-200/50 dark:border-slate-700/50"
                              : isMine
                              ? "bg-indigo-600 text-white rounded-br-sm"
                              : "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/70 rounded-bl-sm"
                          }`}
                        >
                          {/* Deleted placeholder */}
                          {isDeleted ? (
                            <div className="flex items-center gap-1.5 py-0.5 text-xs text-slate-400 dark:text-slate-500">
                              <Ban className="w-3.5 h-3.5 shrink-0" />
                              <span>This message was deleted</span>
                            </div>
                          ) : (
                            <>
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

                              {text && (
                                text.startsWith("📞 ") ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCallAgainPrompt({
                                        type: text.toLowerCase().includes("video")
                                          ? "video"
                                          : "audio",
                                      })
                                    }
                                    className="flex items-center gap-2 py-1 text-left w-full cursor-pointer hover:opacity-90 transition-opacity"
                                  >
                                    <div
                                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                        text.includes("Missed") || text.includes("Declined")
                                          ? "bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400"
                                          : isMine
                                          ? "bg-indigo-500/40 text-white"
                                          : "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400"
                                      }`}
                                    >
                                      {text.toLowerCase().includes("video") ? (
                                        <Video className="w-4 h-4" />
                                      ) : (
                                        <Phone className="w-4 h-4" />
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-semibold text-xs leading-tight">
                                        {text.replace("📞 ", "")}
                                      </div>
                                      <div
                                        className={`text-[10px] leading-tight mt-0.5 ${
                                          isMine ? "text-indigo-200" : "text-slate-500 dark:text-slate-400"
                                        }`}
                                      >
                                        {isMine ? "Outgoing" : "Incoming"} · Tap to call again
                                      </div>
                                    </div>
                                  </button>
                                ) : (
                                  <p className="leading-relaxed whitespace-pre-wrap">{text}</p>
                                )
                              )}
                            </>
                          )}

                          <div
                            className={`flex items-center gap-1 text-[10px] ${
                              isMine
                                ? "justify-end text-indigo-100/90"
                                : "justify-start text-slate-400 dark:text-slate-500"
                            }`}
                          >
                            <span>{formatDateTime(createdAt!)}</span>
                            {chatItem.isEdited && (
                              <span
                                className={`text-[9px] ${
                                  isMine ? "text-indigo-200" : "text-slate-400"
                                }`}
                              >
                                (edited)
                              </span>
                            )}
                            {isMine && !text?.startsWith("📞 ") && !isDeleted && (
                              <span>
                                {id ? (
                                  id === "failed" ? (
                                    <XCircle className="w-3.5 h-3.5 text-red-300" />
                                  ) : isRead ? (
                                    <CheckCheck
                                      className="w-3.5 h-3.5 text-emerald-400"
                                      aria-label="Read"
                                    />
                                  ) : isDelivered || receiverStatus === "online" ? (
                                    <CheckCheck
                                      className="w-3.5 h-3.5 text-indigo-200"
                                      aria-label="Delivered"
                                    />
                                  ) : (
                                    <Check
                                      className="w-3.5 h-3.5 text-indigo-200"
                                      aria-label="Sent"
                                    />
                                  )
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-indigo-200" />
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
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
        <div className="shrink-0 p-3 pb-safe border-t border-slate-200 dark:border-slate-800 bg-red-50 dark:bg-red-950/40 text-center text-sm text-red-700 dark:text-red-300">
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
        <div className="shrink-0 flex flex-col border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 pb-safe">
          {/* Editing Message Banner */}
          {editingMsg && (
            <div className="px-3.5 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/70 dark:border-amber-800/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1 border-l-4 border-amber-500 pl-2.5 py-0.5">
                <Pencil className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Editing message
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {editingMsg.message}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingMsg(null);
                  setText("");
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-amber-100/60 dark:hover:bg-amber-900/40 cursor-pointer"
                aria-label="Cancel editing"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* WhatsApp-style Reply Preview Bar */}
          {replyingTo && !editingMsg && (
            <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1 border-l-4 border-indigo-500 pl-2.5 py-0.5">
                <Reply className="w-4 h-4 text-indigo-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Replying to {replyingTo.senderId?.id === senderId ? "yourself" : receiverName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {replyingTo.message?.trim() || (replyingTo.attachments?.length ? "📎 Attachment" : "Message")}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700 cursor-pointer"
                aria-label="Cancel reply"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 p-2.5">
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
            {!editingMsg && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="p-2.5 shrink-0 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Attach file"
                title="Attach image or file"
              >
                <Paperclip className="w-5 h-5" />
              </button>
            )}

            <input
              value={message}
              onChange={(e) => {
                setText(e.target.value);
                if (e.target.value.trim() && !editingMsg) handleTyping();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (editingMsg) {
                    handleSaveEdit();
                  } else {
                    sendMessage();
                  }
                }
              }}
              placeholder={editingMsg ? "Edit your message..." : "Write a message..."}
              className="flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />

            <button
              type="button"
              onClick={editingMsg ? handleSaveEdit : sendMessage}
              disabled={
                isUploading ||
                (!message.trim() && pendingAttachments.length === 0)
              }
              className="p-2.5 shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white shadow-sm shadow-indigo-500/25 transition-all cursor-pointer"
              aria-label={editingMsg ? "Save edit" : "Send message"}
              title={editingMsg ? "Save edit" : "Send message"}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Contact Details Modal / Sheet */}
      {showContactInfo && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowContactInfo(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-gradient-to-br from-indigo-600 to-violet-600 px-6 pt-6 pb-8 text-white">
              <button
                type="button"
                onClick={() => setShowContactInfo(false)}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                aria-label="Close contact details"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex flex-col items-center text-center">
                <div
                  onClick={() => {
                    if (receiverProfile?.profileImage) {
                      setPreviewProfileImage(receiverProfile.profileImage);
                    }
                  }}
                  className={`w-20 h-20 rounded-full bg-white/20 backdrop-blur-md border-2 border-white/40 flex items-center justify-center text-2xl font-bold shadow-lg mb-3 overflow-hidden select-none ${
                    receiverProfile?.profileImage
                      ? "cursor-pointer hover:scale-105 transition-transform"
                      : ""
                  }`}
                  title={receiverProfile?.profileImage ? "Click to view full photo" : undefined}
                >
                  {receiverProfile?.profileImage ? (
                    <img
                      src={receiverProfile.profileImage}
                      alt={receiverName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    `${receiverProfile?.firstName?.[0] || ""}${receiverProfile?.lastName?.[0] || ""}`.toUpperCase() ||
                    receiverName[0]?.toUpperCase()
                  )}
                </div>
                <h2 className="text-xl font-bold">{receiverName}</h2>
                <div className="mt-1 opacity-90">
                  <OnlineStatus
                    status={receiverStatus}
                    lastSeen={receiverLastSeen}
                    size="sm"
                  />
                </div>
              </div>
            </div>

            <div className="p-5 space-y-3">
              {/* Wallpaper customize option */}
              <button
                type="button"
                onClick={() => {
                  setShowContactInfo(false);
                  setShowWallpaperModal(true);
                }}
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/70 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Chat Wallpaper
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {chatWallpaper ? "Custom wallpaper active" : "Default clean wallpaper"}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  Change
                </span>
              </button>
              {receiverProfile?.phoneNumber && (
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      Phone Number
                    </div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {receiverProfile.phoneNumber}
                    </div>
                  </div>
                </div>
              )}

              {receiverProfile?.email && (
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      Email Address
                    </div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {receiverProfile.email}
                    </div>
                  </div>
                </div>
              )}

              {receiverProfile?.createdAt && (
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      Member Since
                    </div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      {new Date(receiverProfile.createdAt).toLocaleDateString(
                        undefined,
                        { year: "numeric", month: "long", day: "numeric" }
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowContactInfo(false);
                    setShowSearch(true);
                  }}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  Search Chat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowContactInfo(false);
                    if (isReceiverBlocked && receiverId) {
                      unblockUser(receiverId).then(() =>
                        toast.success(`${receiverName} unblocked`)
                      );
                    } else {
                      setShowBlockDialog(true);
                    }
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    isReceiverBlocked
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                      : "bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950"
                  }`}
                >
                  <Ban className="w-4 h-4" />
                  {isReceiverBlocked ? "Unblock" : "Block"}
                </button>
              </div>
            </div>
          </div>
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

      {/* Full-Screen Profile Picture Lightbox */}
      <ImageLightbox
        isOpen={!!previewProfileImage}
        onClose={() => setPreviewProfileImage(null)}
        imageUrl={previewProfileImage}
        title={receiverName}
        subtitle={receiverProfile?.email || receiverProfile?.phoneNumber}
      />

      {/* Per-Chat Wallpaper Picker Modal */}
      <ChatWallpaperModal
        isOpen={showWallpaperModal}
        onClose={() => setShowWallpaperModal(false)}
        currentWallpaper={chatWallpaper}
        onSelectWallpaper={handleUpdateWallpaper}
        contactName={receiverName}
      />

      {/* Call Again Confirmation Modal */}
      {callAgainPrompt && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCallAgainPrompt(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                {callAgainPrompt.type === "video" ? (
                  <Video className="w-5 h-5" />
                ) : (
                  <Phone className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Call {receiverName} again?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Start a {callAgainPrompt.type === "video" ? "video" : "voice"} call
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-4">
              <button
                type="button"
                onClick={() => setCallAgainPrompt(null)}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const callTypeToStart = callAgainPrompt.type;
                  setCallAgainPrompt(null);
                  handleStartCall(callTypeToStart);
                }}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
              >
                Call Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Message Confirmation Modal (Delete for Everyone vs Delete for Me) */}
      {confirmDeleteMsg && (() => {
        const isMine = confirmDeleteMsg.senderId?.id === senderId;
        const allowEveryone = canDeleteForEveryone(confirmDeleteMsg, isMine);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4"
            onClick={() => {
              setConfirmDeleteMsg(null);
              setSwipedMsgId(null);
              setActiveMenuMsgId(null);
            }}
          >
            <div
              className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col items-center text-center space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-500 flex items-center justify-center">
                  <Trash2 className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Delete Message?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {allowEveryone
                    ? "Choose whether to delete this message for everyone or only for yourself."
                    : "This message will be removed from your chat. Other participants can still see it."}
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                {allowEveryone && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMessage("everyone")}
                    className="w-full py-2.5 px-4 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold text-xs transition-colors cursor-pointer shadow-sm"
                  >
                    Delete for Everyone
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDeleteMessage("for_me")}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Delete for Me
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteMsg(null);
                    setSwipedMsgId(null);
                    setActiveMenuMsgId(null);
                  }}
                  className="w-full py-2 px-4 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 font-medium text-xs transition-colors cursor-pointer text-center"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
