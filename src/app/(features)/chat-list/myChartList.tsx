"use client";

import api from "@/lib/axios";
import { IChatList } from "@/types/message";
import { IUser } from "@/types/user";
import { formatDateTime2 } from "@/utils/formatters";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuthStore } from "@/stores/authStore";
import { useChatStore } from "@/stores/useChatStore";
import {
  Search,
  X,
  MessageSquarePlus,
  Check,
  CheckCheck,
  UserPlus,
  Phone,
  User2,
  Bell,
  Contact,
  Trash2,
  ChevronDown,
} from "lucide-react";
import { ImageLightbox } from "@/components/ImageLightbox";
import { registerWebPush } from "@/hooks/useGlobalUnreadSync";
import { toast } from "@/components/ui/Toast";

interface ChatListProps {
  chatLists: IChatList[];
  onChatOpen?: (participantId: string) => void;
}

const ChatList = ({ chatLists: initialChatLists, onChatOpen }: ChatListProps) => {
  const router = useRouter();
  const currentUserId = useAuthStore((s) => s.authDataValue?.id);

  // Local copy of chat list so we can optimistically remove deleted items
  const [chatLists, setChatLists] = useState<IChatList[]>(initialChatLists);

  useEffect(() => {
    setChatLists(initialChatLists);
  }, [initialChatLists]);

  // Chat list filter
  const [filterQuery, setFilterQuery] = useState<string>("");

  // New chat modal
  const [showNewChat, setShowNewChat] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchResults, setSearchResults] = useState<IUser[]>([]);
  const [searching, setSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string>("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const [viewerImage, setViewerImage] = useState<{
    url: string;
    title: string;
    subtitle?: string;
  } | null>(null);
  const [showNotifPrompt, setShowNotifPrompt] = useState<boolean>(false);
  const [enablingNotifs, setEnablingNotifs] = useState<boolean>(false);
  const [supportsDeviceContacts, setSupportsDeviceContacts] = useState<boolean>(false);

  // ── Swipe-to-delete & Options Modal state ──────────────────────────────
  const [swipedChatId, setSwipedChatId] = useState<string | null>(null);
  const [selectedChatForOptions, setSelectedChatForOptions] = useState<IChatList | null>(null);
  const [confirmDeleteChat, setConfirmDeleteChat] = useState<IChatList | null>(null);
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);

  // Per-item swipe tracking refs
  const swipeStartX = useRef<number>(0);
  const swipeStartY = useRef<number>(0);
  const swipeLocked = useRef<boolean>(false); // true once we know direction
  const swipeIsHoriz = useRef<boolean>(false);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      "PushManager" in window &&
      Notification.permission === "default"
    ) {
      setShowNotifPrompt(true);
    }
    if (
      typeof navigator !== "undefined" &&
      "contacts" in navigator &&
      "ContactsManager" in window
    ) {
      setSupportsDeviceContacts(true);
    }
  }, []);

  const handleEnableNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setEnablingNotifs(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        const res = await registerWebPush();
        if (res.ok) {
          toast.success("Push notifications enabled!");
        } else {
          toast.info("Notifications allowed; open from Home Screen for background push.");
        }
        setShowNotifPrompt(false);
      } else if (perm === "denied") {
        toast.info("Notifications blocked. Enable them in device Settings.");
        setShowNotifPrompt(false);
      }
    } catch {
      toast.error("Could not enable notifications");
    } finally {
      setEnablingNotifs(false);
    }
  };

  const openChat = (targetUser: any) => {
    const participantId = String(targetUser?.id || targetUser?._id || "");
    const normalizedUser = {
      ...targetUser,
      id: participantId,
      _id: participantId,
    };
    onChatOpen?.(participantId);
    localStorage.setItem("receiverData", JSON.stringify(normalizedUser));
    router.push("/open-chat");
  };

  // Debounced search – loads contact list when empty, or filters by name, phone, email
  const doSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    setSearching(true);
    setSearchError("");
    try {
      const url = trimmed
        ? `/api/users/paginated?search=${encodeURIComponent(trimmed)}&limit=30&skip=0&sortBy=name`
        : `/api/users/paginated?limit=50&skip=0&sortBy=name`;
      const res = await api.get(url);
      if (res.data.success) {
        const users: IUser[] = res.data.data || [];
        setSearchResults(users);
        if (users.length === 0) {
          setSearchError(
            trimmed
              ? "No users found matching your search."
              : "No other users registered yet."
          );
        }
      } else {
        setSearchResults([]);
        setSearchError("Failed to load contacts. Please try again.");
      }
    } catch {
      setSearchResults([]);
      setSearchError("Failed to load contacts. Please try again.");
    } finally {
      setSearching(false);
    }
  }, []);

  const handlePickDeviceContacts = async () => {
    try {
      const navContacts = (navigator as any).contacts;
      if (!navContacts?.select) return;
      const selected = await navContacts.select(["name", "tel"], {
        multiple: false,
      });
      if (!selected || selected.length === 0) return;

      const picked = selected[0];
      const rawPhone = picked?.tel?.[0] || "";
      const rawName = picked?.name?.[0] || "";
      const query = rawPhone || rawName;
      if (!query) {
        toast.info("Selected contact has no phone number or name");
        return;
      }
      setSearchQuery(query);
      await doSearch(query);
    } catch {
      // User cancelled or browser denied
    }
  };

  useEffect(() => {
    if (!showNewChat) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      doSearch(searchQuery);
    }, searchQuery.trim() ? 300 : 0);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery, showNewChat, doSearch]);

  // Focus input when modal opens
  useEffect(() => {
    if (showNewChat) {
      setTimeout(() => searchInputRef.current?.focus(), 80);
    } else {
      setSearchQuery("");
      setSearchResults([]);
      setSearchError("");
    }
  }, [showNewChat]);

  // ── Swipe gesture handlers ─────────────────────────────────────────────

  const handleSwipeStart = (e: React.TouchEvent, chatId: string) => {
    swipeStartX.current = e.touches[0].clientX;
    swipeStartY.current = e.touches[0].clientY;
    swipeLocked.current = false;
    swipeIsHoriz.current = false;
    // Don't reset swipedChatId here — allow the existing reveal to stay
  };

  const handleSwipeMove = (e: React.TouchEvent, chatId: string) => {
    const dx = e.touches[0].clientX - swipeStartX.current;
    const dy = e.touches[0].clientY - swipeStartY.current;

    if (!swipeLocked.current) {
      // Determine direction on first meaningful movement
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      swipeIsHoriz.current = Math.abs(dx) > Math.abs(dy);
      swipeLocked.current = true;
    }

    if (!swipeIsHoriz.current) return; // vertical scroll — do nothing
    // Prevent page scroll while swiping horizontally
    e.preventDefault();
  };

  const handleSwipeEnd = (e: React.TouchEvent, chatId: string) => {
    if (!swipeIsHoriz.current) return;
    const dx = e.changedTouches[0].clientX - swipeStartX.current;

    if (dx < -60) {
      // Swiped left → reveal delete
      setSwipedChatId(chatId);
    } else if (dx > 40) {
      // Swiped right → close reveal
      if (swipedChatId === chatId) setSwipedChatId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteChat) return;
    const targetChat = confirmDeleteChat;
    const targetChatId = targetChat.id;
    const participantId = String(
      targetChat.participant?.id || (targetChat.participant as any)?._id || ""
    );

    setDeletingChatId(targetChatId);
    setConfirmDeleteChat(null);
    setSwipedChatId(null);

    const previousLists = chatLists;
    const filterFn = (list: IChatList[]) =>
      list.filter(
        (c) =>
          c.id !== targetChatId &&
          String(c.participant?.id || (c.participant as any)?._id || "") !==
            participantId
      );

    // Optimistically remove from both local state and global Zustand store immediately
    const updatedLists = filterFn(previousLists);
    setChatLists(updatedLists);
    const { setChatLists: setStoreChatLists, setTotalUnreadCount } =
      useChatStore.getState();
    setStoreChatLists((prev) => {
      const next = filterFn(prev);
      const total = next.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
      setTotalUnreadCount(total);
      document.title = total > 0 ? `(${total}) ConnectUs` : "ConnectUs";
      return next;
    });

    try {
      await api.delete(`/api/users/chat-list?withUserId=${participantId}`);
      toast.success("Conversation deleted");
    } catch {
      // Revert optimistic removal on failure
      setChatLists(previousLists);
      setStoreChatLists(previousLists);
      const total = previousLists.reduce(
        (sum, c) => sum + (c.unreadCount || 0),
        0
      );
      setTotalUnreadCount(total);
      document.title = total > 0 ? `(${total}) ConnectUs` : "ConnectUs";
      toast.error("Failed to delete conversation");
    } finally {
      setDeletingChatId(null);
    }
  };

  // Filtered existing chats
  const filteredChats = filterQuery.trim()
    ? chatLists.filter((chat) => {
        const name =
          `${chat.participant.firstName} ${chat.participant.lastName}`.toLowerCase();
        const phone = (chat.participant.phoneNumber || "").toLowerCase();
        const q = filterQuery.toLowerCase();
        return name.includes(q) || phone.includes(q);
      })
    : chatLists;

  return (
    <div
      className="flex flex-col flex-1 min-h-0 bg-white dark:bg-slate-900"
      onClick={() => {
        setSwipedChatId(null);
        setSelectedChatForOptions(null);
      }}
    >
      {/* Header */}
      <header className="shrink-0 px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Chats
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {chatLists.length}{" "}
            {chatLists.length === 1 ? "conversation" : "conversations"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle size="sm" />
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setShowNewChat(true); }}
            className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer shadow-sm"
            aria-label="Start new chat"
            title="New chat"
          >
            <UserPlus className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Enable Push Notifications Banner (required user gesture on iOS PWAs) */}
      {showNotifPrompt && (
        <div className="shrink-0 px-4 sm:px-6 py-2.5 bg-indigo-50 dark:bg-indigo-950/50 border-b border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                Turn on message &amp; call alerts
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                Get notified even when the app is minimized
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={enablingNotifs}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {enablingNotifs ? "Enabling..." : "Enable"}
            </button>
            <button
              type="button"
              onClick={() => setShowNotifPrompt(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Filter bar for existing chats */}
      {chatLists.length > 0 && (
        <div className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-slate-100 dark:border-slate-800/60 bg-white dark:bg-slate-900">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search conversations..."
              type="text"
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => setFilterQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Swipe hint */}
      {chatLists.length > 0 && (
        <div className="shrink-0 px-4 sm:px-6 py-1 text-[10px] text-slate-400 dark:text-slate-600 text-center select-none">
          Swipe left on a conversation to delete
        </div>
      )}

      {/* Scrollable Chat List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
        {filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <MessageSquarePlus className="w-7 h-7" />
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {filterQuery ? "No matching chats" : "No conversations yet"}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">
              {filterQuery
                ? `No chats match "${filterQuery}". Try a different name.`
                : "Tap the \"+\" button above to find a contact and start chatting."}
            </p>
          </div>
        ) : (
          <ul>
            {filteredChats.map((chat) => {
              const initials =
                `${chat.participant.firstName?.[0] || ""}${chat.participant.lastName?.[0] || ""}`.toUpperCase();
              const previewText = (chat.lastMessage as any)?.isDeleted
                ? "This message was deleted"
                : chat.lastMessage?.message?.trim() || "📎 Attachment";
              const isSentByMe =
                !!currentUserId &&
                String(chat.lastMessage?.senderId) === String(currentUserId);
              const hasUnread = (chat.unreadCount || 0) > 0;
              const isRevealed = swipedChatId === chat.id;
              const isDeleting = deletingChatId === chat.id;

              return (
                <li
                  key={chat.id}
                  className="relative overflow-hidden"
                  onTouchStart={(e) => handleSwipeStart(e, chat.id)}
                  onTouchMove={(e) => handleSwipeMove(e, chat.id)}
                  onTouchEnd={(e) => handleSwipeEnd(e, chat.id)}
                >
                  {/* Delete button revealed behind */}
                  <div
                    className={`absolute inset-y-0 right-0 flex items-center justify-center transition-all duration-200 ${
                      isRevealed ? "w-20 opacity-100" : "w-0 opacity-0"
                    } bg-red-500`}
                    aria-hidden={!isRevealed}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteChat(chat);
                      }}
                      disabled={isDeleting}
                      className="flex flex-col items-center gap-1 text-white px-3 cursor-pointer disabled:opacity-60"
                      aria-label={`Delete conversation with ${chat.participant.firstName}`}
                    >
                      <Trash2 className="w-5 h-5" />
                      <span className="text-[10px] font-semibold">Delete</span>
                    </button>
                  </div>

                  {/* Chat row — slides left when revealed */}
                  <div
                    className={`transition-transform duration-200 ${
                      isRevealed ? "-translate-x-20" : "translate-x-0"
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isRevealed) {
                        setSwipedChatId(null);
                        return;
                      }
                      openChat(chat.participant);
                    }}
                  >
                    <div
                      className={`px-4 sm:px-6 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                        hasUnread ? "bg-indigo-50/40 dark:bg-indigo-950/20" : ""
                      } ${isDeleting ? "opacity-50" : ""}`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <div
                          className={`w-12 h-12 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-bold text-base shadow-sm overflow-hidden ${
                            chat.participant.profileImage
                              ? "hover:scale-105 transition-transform"
                              : ""
                          }`}
                          onClick={(e) => {
                            if (chat.participant.profileImage) {
                              e.stopPropagation();
                              setViewerImage({
                                url: chat.participant.profileImage,
                                title: `${chat.participant.firstName} ${chat.participant.lastName}`,
                                subtitle:
                                  chat.participant.phoneNumber ||
                                  chat.participant.email,
                              });
                            }
                          }}
                          title={
                            chat.participant.profileImage
                              ? "Click to view photo"
                              : undefined
                          }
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

                        {/* Dropdown Arrow Action Button (desktop / larger screens where swipe is unavailable) */}
                        <div className="relative shrink-0 hidden sm:block">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedChatForOptions(chat);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            aria-label="Chat options"
                            title="Chat options"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* New Chat Modal */}
      {showNewChat && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewChat(false);
          }}
        >
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  New Chat
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Search by name or phone number
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewChat(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input & Device Contact Picker */}
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search contacts by name or phone..."
                  type="text"
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {supportsDeviceContacts && (
                <button
                  type="button"
                  onClick={handlePickDeviceContacts}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-xs font-semibold border border-indigo-200/70 dark:border-indigo-900 transition-colors cursor-pointer"
                >
                  <Contact className="w-4 h-4" />
                  Select from Phone Contacts
                </button>
              )}
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto">
              {/* Loading */}
              {searching && (
                <div className="flex items-center justify-center py-10 gap-2 text-sm text-slate-500">
                  <span className="w-4 h-4 border-2 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                  Loading contacts...
                </div>
              )}

              {/* Error / no results */}
              {!searching && searchError && searchResults.length === 0 && (
                <div className="flex flex-col items-center justify-center py-10 px-6 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-500 dark:text-indigo-400 flex items-center justify-center mb-1">
                    <User2 className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {searchQuery ? "No results found" : "No contacts yet"}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    {searchQuery
                      ? `No users match "${searchQuery}". Try a different name or phone number.`
                      : "Invite friends to join ConnectUs to start chatting."}
                  </p>
                </div>
              )}

              {/* Search results */}
              {!searching && searchResults.length > 0 && (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {searchResults.map((u) => {
                    const initials = `${u.firstName?.[0] || ""}${u.lastName?.[0] || ""}`.toUpperCase();
                    const isInChats = chatLists.some(
                      (c) =>
                        String(c.participant.id || (c.participant as any)._id) ===
                        String((u as any)._id || u.id)
                    );
                    return (
                      <li key={(u as any)._id || u.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setShowNewChat(false);
                            openChat(u);
                          }}
                          className="w-full flex items-center gap-3.5 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 active:bg-slate-100 transition-colors cursor-pointer text-left"
                        >
                          {/* Avatar */}
                          <div className="w-11 h-11 shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-bold text-sm overflow-hidden shadow-sm">
                            {(u as any).profileImage ? (
                              <img
                                src={(u as any).profileImage}
                                alt={u.firstName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              initials
                            )}
                          </div>
                          {/* Info */}
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                              {u.firstName} {u.lastName}
                            </div>
                            {u.phoneNumber && (
                              <div className="flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                                <Phone className="w-3 h-3 shrink-0" />
                                <span>{u.phoneNumber}</span>
                              </div>
                            )}
                          </div>
                          {/* Badge: already chatting */}
                          {isInChats && (
                            <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900">
                              In chats
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Conversation Confirmation Modal */}
      {confirmDeleteChat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setConfirmDeleteChat(null);
              setSwipedChatId(null);
            }
          }}
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-500 flex items-center justify-center">
                <Trash2 className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Delete Conversation?
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Your conversation with{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {confirmDeleteChat.participant.firstName}{" "}
                  {confirmDeleteChat.participant.lastName}
                </span>{" "}
                will be hidden from your chat list. The other person can still
                see it.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteChat(null);
                  setSwipedChatId(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chat Options Inline Modal / Action Sheet */}
      {selectedChatForOptions && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setSelectedChatForOptions(null)}
        >
          <div
            className="w-full max-w-xs bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden">
                {selectedChatForOptions.participant.profileImage ? (
                  <img
                    src={selectedChatForOptions.participant.profileImage}
                    alt={selectedChatForOptions.participant.firstName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  `${selectedChatForOptions.participant.firstName?.[0] || ""}${selectedChatForOptions.participant.lastName?.[0] || ""}`.toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {selectedChatForOptions.participant.firstName} {selectedChatForOptions.participant.lastName}
                </h4>
                <p className="text-xs text-slate-400 truncate">
                  Chat options
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedChatForOptions(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const participant = selectedChatForOptions.participant;
                  setSelectedChatForOptions(null);
                  openChat(participant);
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer text-left"
              >
                <MessageSquarePlus className="w-4 h-4 text-indigo-500" />
                <span>Open Conversation</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const targetChat = selectedChatForOptions;
                  setSelectedChatForOptions(null);
                  setConfirmDeleteChat(targetChat);
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 text-red-600 dark:text-red-400 text-xs font-semibold transition-colors cursor-pointer text-left"
              >
                <Trash2 className="w-4 h-4 text-red-500" />
                <span>Delete Conversation</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
