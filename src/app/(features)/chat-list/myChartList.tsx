"use client";

import api from "@/lib/axios";
import { IChatList } from "@/types/message";
import { IUser } from "@/types/user";
import { formatDateTime2 } from "@/utils/formatters";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuthStore } from "@/stores/authStore";
import { useChatStore } from "@/stores/useChatStore";
import {
  Search,
  X,
  Send,
  MessageSquarePlus,
  ArrowRight,
  Check,
  CheckCheck,
} from "lucide-react";
import { ImageLightbox } from "@/components/ImageLightbox";

interface ChatListProps {
  chatLists: IChatList[];
  onChatOpen?: (participantId: string) => void;
}

const ChatList = ({ chatLists, onChatOpen }: ChatListProps) => {
  const router = useRouter();
  const currentUserId = useAuthStore((s) => s.authDataValue?.id);
  const storeTotalUnread = useChatStore((s) => s.totalUnreadCount);
  const listUnread = chatLists.reduce(
    (sum, chat) => sum + (chat.unreadCount || 0),
    0
  );
  const totalUnread = storeTotalUnread > 0 ? storeTotalUnread : listUnread;

  const [phone, setPhone] = useState<string>("");
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searching, setSearching] = useState<boolean>(false);
  const [user, setUser] = useState<IUser[] | null>(null);
  const [viewerImage, setViewerImage] = useState<{
    url: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const openChat = (targetUser: IUser) => {
    // Optimistically clear the unread badge for this chat before navigating
    onChatOpen?.(String(targetUser.id));
    localStorage.setItem("receiverData", JSON.stringify(targetUser));
    router.push("/open-chat");
  };

  const search = async () => {
    if (phone.trim().length < 11) return;
    setSearching(true);
    try {
      const response = await api.post(
        "/api/users/get-by-phone",
        JSON.stringify({
          phoneNumber: phone,
        })
      );

      const res = response.data;
      if (res.success) {
        setUser(res.data);
      } else {
        setUser([]);
      }
    } catch {
      setUser([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white dark:bg-slate-900">
      {/* Header */}
      <header className="shrink-0 px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Chats
            </h1>
            {totalUnread > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-xs font-bold shadow-xs">
                {totalUnread > 99 ? "99+" : totalUnread} unread
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {chatLists.length}{" "}
            {chatLists.length === 1 ? "conversation" : "conversations"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle size="sm" />
          <button
            type="button"
            onClick={() => {
              setIsSearching((prev) => !prev);
              setUser(null);
              setPhone("");
            }}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            aria-label={isSearching ? "Close search" : "Find user by phone"}
            title={isSearching ? "Close search" : "New chat by phone"}
          >
            {isSearching ? (
              <X className="w-5 h-5" />
            ) : (
              <Search className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* Search by Phone Panel */}
      {isSearching && (
        <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2.5">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && phone.length === 11) {
                  search();
                }
              }}
              placeholder="Enter 11-digit phone number..."
              type="text"
              maxLength={11}
              pattern="[0-9]*"
              inputMode="numeric"
              aria-label="Search by phone number"
              autoFocus
              className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {phone.length === 11 && (
              <button
                type="button"
                onClick={search}
                disabled={searching}
                className="absolute right-2 p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
                aria-label="Search phone number"
              >
                {searching ? (
                  <span className="block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {user && (
            <button
              type="button"
              onClick={() => {
                if (user.length > 0) {
                  openChat(user[0]);
                }
              }}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                user.length > 0
                  ? "bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950 cursor-pointer"
                  : "bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300"
              }`}
            >
              {user.length > 0 ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold">
                      {user[0].firstName[0]?.toUpperCase()}
                    </div>
                    <div className="text-left">
                      <div className="font-semibold">
                        {user[0].firstName} {user[0].lastName}
                      </div>
                      <div className="text-xs opacity-75">
                        {user[0].phoneNumber}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <span>No user found with this phone number</span>
              )}
            </button>
          )}
        </div>
      )}

      {/* Scrollable Chat List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
        {chatLists.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <MessageSquarePlus className="w-7 h-7" />
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              No conversations yet
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">
              Tap the search icon above to find a friend by phone number and
              start chatting.
            </p>
          </div>
        ) : (
          <ul>
            {chatLists.map((chat) => {
              const initials =
                `${chat.participant.firstName?.[0] || ""}${chat.participant.lastName?.[0] || ""}`.toUpperCase();
              const previewText =
                chat.lastMessage?.message?.trim() || "📎 Attachment";
              const isSentByMe =
                !!currentUserId &&
                String(chat.lastMessage?.senderId) === String(currentUserId);

              const hasUnread = (chat.unreadCount || 0) > 0;

              return (
                <li
                  key={chat.id}
                  onClick={() => openChat(chat.participant)}
                  className={`px-4 sm:px-6 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                    hasUnread ? "bg-indigo-50/40 dark:bg-indigo-950/20" : ""
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-12 h-12 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-bold text-base shadow-sm overflow-hidden ${
                        chat.participant.profileImage ? "hover:scale-105 transition-transform" : ""
                      }`}
                      onClick={(e) => {
                        if (chat.participant.profileImage) {
                          e.stopPropagation();
                          setViewerImage({
                            url: chat.participant.profileImage,
                            title: `${chat.participant.firstName} ${chat.participant.lastName}`,
                            subtitle: chat.participant.phoneNumber || chat.participant.email,
                          });
                        }
                      }}
                      title={chat.participant.profileImage ? "Click to view photo" : undefined}
                    >
                      {chat.participant.profileImage ? (
                        <img
                          src={chat.participant.profileImage}
                          alt={`${chat.participant.firstName} ${chat.participant.lastName}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        initials
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {chat.participant.firstName}{" "}
                          {chat.participant.lastName}
                        </span>
                        {chat.lastMessage?.createdAt && (
                          <span
                            className={`text-[11px] shrink-0 ${
                              hasUnread
                                ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                                : "text-slate-400 dark:text-slate-500"
                            }`}
                          >
                            {formatDateTime2(chat.lastMessage.createdAt)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <div className="flex items-center gap-1 min-w-0 flex-1">
                          {isSentByMe &&
                            (chat.lastMessage?.isRead ? (
                              <CheckCheck
                                className="w-3.5 h-3.5 text-emerald-500 shrink-0"
                                aria-label="Read"
                              />
                            ) : chat.lastMessage?.isDelivered ||
                              chat.participant.status === "online" ? (
                              <CheckCheck
                                className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                aria-label="Delivered"
                              />
                            ) : (
                              <Check
                                className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                aria-label="Sent"
                              />
                            ))}
                          <p
                            className={`text-xs truncate ${
                              hasUnread
                                ? "font-semibold text-slate-900 dark:text-slate-100"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {previewText}
                          </p>
                        </div>
                        {hasUnread && (
                          <span
                            aria-label={`${chat.unreadCount} unread messages`}
                            className="shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shadow-xs"
                          >
                            {chat.unreadCount > 99 ? "99+" : chat.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Full-Screen Profile Picture Lightbox */}
      <ImageLightbox
        isOpen={!!viewerImage}
        onClose={() => setViewerImage(null)}
        imageUrl={viewerImage?.url}
        title={viewerImage?.title}
        subtitle={viewerImage?.subtitle}
      />
    </div>
  );
};

export default ChatList;
